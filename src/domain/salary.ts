import { formatMinutes, hhmmToMinutes, isoWeekday } from './dates';
import { HolidayCalendar } from './holidays';
import { absToDate, entriesInMonth, entryIntervals, entryNetMinutes, type MonthHours } from './hours';
import {
  amountForMinutes, amountForMinutesPct, applyBps, formatMoney, formatPercent, roundHalfUp,
} from './money';
import type {
  Cents, ISODate, Settings, ShiftEntry, ShiftType, SupplementKind, SupplementRule,
} from './types';

/**
 * Motor de cálculo salarial — puro e independente da interface.
 * Todas as regras e valores vêm das definições da utilizadora; nada é assumido.
 *
 * Regras de cálculo:
 * - Suplementos "por hora": para cada minuto trabalhado verifica-se que regras se
 *   aplicam (dia da semana, feriado, janela horária, tipo de turno). Regras
 *   acumuláveis aplicam-se todas; das não acumuláveis aplica-se apenas a de maior
 *   valor horário nesse minuto. Assim nenhum minuto é pago duas vezes pela mesma regra
 *   e regras exclusivas não se somam.
 * - Suplementos "por turno": aplicam-se uma vez por turno, se alguma parte do
 *   turno cumprir as condições.
 * - Arredondamento: aplicado aos minutos elegíveis de cada turno.
 * - Os valores monetários são calculados em cêntimos com arredondamento explícito.
 */

export interface Line {
  id: string;
  label: string;
  amountCents: Cents;
  explanation: string;
  kind?: SupplementKind;
  minutes?: number;
  shifts?: number;
}

export interface SalaryBreakdown {
  model: 'monthly' | 'hourly';
  hourlyRateCents: Cents;
  hourlyRateExplanation: string;
  base: Line;
  supplements: Line[];
  supplementsTotalCents: Cents;
  overtime: Line | null;
  meal: Line & { days: number };
  allowances: Line[];
  deductions: Line[];
  grossCents: Cents;
  netCents: Cents | null;
  warnings: string[];
}

export function effectiveHourlyRate(settings: Settings): { cents: Cents; explanation: string } {
  const { salary, contract } = settings;
  if (salary.paymentModel === 'hourly' || salary.hourlyRateMode === 'manual') {
    return { cents: salary.hourlyRateCents, explanation: 'Valor/hora definido nas definições' };
  }
  if (!contract.weeklyHours || !salary.baseSalaryCents) {
    return { cents: 0, explanation: 'Defina o salário base e as horas semanais para obter o valor/hora' };
  }
  const cents = roundHalfUp((salary.baseSalaryCents * 12) / (52 * contract.weeklyHours));
  return {
    cents,
    explanation: `(${formatMoney(salary.baseSalaryCents)} × 12) ÷ (52 × ${String(contract.weeklyHours).replace('.', ',')}h)`,
  };
}

function inWindow(rule: SupplementRule, minuteOfDay: number): boolean {
  if (!rule.startTime || !rule.endTime) return true;
  const s = hhmmToMinutes(rule.startTime);
  const e = hhmmToMinutes(rule.endTime);
  if (s === e) return true;
  return s < e ? minuteOfDay >= s && minuteOfDay < e : minuteOfDay >= s || minuteOfDay < e;
}

export function ruleMatchesMinute(rule: SupplementRule, date: ISODate, minuteOfDay: number, holidays: HolidayCalendar): boolean {
  const isHol = holidays.isHoliday(date);
  if (rule.holidayFilter === 'only' && !isHol) return false;
  if (rule.holidayFilter === 'exclude' && isHol) return false;
  if (rule.applicableDays.length > 0 && !rule.applicableDays.includes(isoWeekday(date))) return false;
  return inWindow(rule, minuteOfDay);
}

function ruleAppliesToType(rule: SupplementRule, type: ShiftType): boolean {
  return rule.shiftTypeIds.length === 0 || rule.shiftTypeIds.includes(type.id);
}

export function roundMinutes(minutes: number, rule: Pick<SupplementRule, 'roundingMode' | 'roundingMinutes'>): number {
  const step = rule.roundingMinutes;
  if (rule.roundingMode === 'none' || !step || step <= 0) return Math.round(minutes);
  const q = minutes / step;
  const r = rule.roundingMode === 'down' ? Math.floor(q + 1e-9) : rule.roundingMode === 'up' ? Math.ceil(q - 1e-9) : Math.round(q);
  return r * step;
}

function perHourValue(rule: SupplementRule, hourly: Cents): number {
  if (rule.calculationType === 'rate') return Math.max(0, rule.value - hourly);
  return rule.calculationType === 'percentage' ? (hourly * rule.value) / 10000 : rule.value;
}

/**
 * Valor por hora "preço próprio": como as horas normais já são pagas (no salário
 * base ou pelo valor/hora), paga-se a diferença entre o preço indicado e o valor/hora.
 */
function ratePremium(rule: SupplementRule, hourly: Cents): Cents {
  return Math.max(0, rule.value - hourly);
}

/** Minutos elegíveis por regra "por hora" para uma entrada (antes de arredondamento). */
export function entryRuleMinutes(
  entry: ShiftEntry,
  type: ShiftType,
  rules: SupplementRule[],
  hourly: Cents,
  holidays: HolidayCalendar,
): Map<string, number> {
  const result = new Map<string, number>();
  const applicable = rules.filter((r) => r.enabled && r.kind !== 'overtime' && r.application === 'perHour' && ruleAppliesToType(r, type));
  if (applicable.length === 0) return result;
  for (const iv of entryIntervals(entry)) {
    for (let abs = iv.start; abs < iv.end; abs++) {
      const { date, minuteOfDay } = absToDate(abs);
      let best: SupplementRule | null = null;
      for (const r of applicable) {
        if (!ruleMatchesMinute(r, date, minuteOfDay, holidays)) continue;
        if (r.cumulative) {
          result.set(r.id, (result.get(r.id) ?? 0) + iv.weight);
        } else if (!best || perHourValue(r, hourly) > perHourValue(best, hourly)) {
          best = r;
        }
      }
      if (best) result.set(best.id, (result.get(best.id) ?? 0) + iv.weight);
    }
  }
  return result;
}

function entryMatchesShiftRule(entry: ShiftEntry, rule: SupplementRule, holidays: HolidayCalendar): boolean {
  for (const iv of entryIntervals(entry)) {
    for (let abs = iv.start; abs < iv.end; abs++) {
      const { date, minuteOfDay } = absToDate(abs);
      if (ruleMatchesMinute(rule, date, minuteOfDay, holidays)) return true;
    }
  }
  return false;
}

export function computeSalary(params: {
  entries: ShiftEntry[];
  types: Map<string, ShiftType>;
  rules: SupplementRule[];
  settings: Settings;
  hours: MonthHours;
  holidays: HolidayCalendar;
}): SalaryBreakdown {
  const { types, rules, settings, hours, holidays } = params;
  const entries = entriesInMonth(params.entries, hours.year, hours.month);
  const warnings: string[] = [];
  const { cents: hourly, explanation: hourlyExpl } = effectiveHourlyRate(settings);
  const model = settings.salary.paymentModel;

  // --- Base
  let base: Line;
  if (model === 'monthly') {
    base = {
      id: 'base', label: 'Salário base',
      amountCents: settings.salary.baseSalaryCents,
      explanation: settings.salary.baseSalaryCents ? 'Salário base mensal bruto definido' : 'Salário base não definido',
    };
    if (!settings.salary.baseSalaryCents) warnings.push('O salário base ainda não foi definido.');
  } else {
    base = {
      id: 'base', label: 'Remuneração das horas',
      amountCents: amountForMinutes(hours.paidMinutes, hourly),
      minutes: hours.paidMinutes,
      explanation: `${formatMinutes(hours.paidMinutes)} × ${formatMoney(hourly)}/h`,
    };
    if (!hourly) warnings.push('O valor/hora ainda não foi definido.');
  }

  // --- Suplementos
  const enabledRules = rules.filter((r) => r.enabled && r.kind !== 'overtime');
  const minutesByRule = new Map<string, number>();
  const shiftsByRule = new Map<string, { count: number; amount: Cents }>();
  for (const e of entries) {
    const t = types.get(e.shiftTypeId);
    if (!t || !t.countsAsWork) continue;
    const perEntry = entryRuleMinutes(e, t, enabledRules, hourly, holidays);
    for (const [id, m] of perEntry) {
      const r = enabledRules.find((x) => x.id === id)!;
      minutesByRule.set(id, (minutesByRule.get(id) ?? 0) + roundMinutes(m, r));
    }
    for (const r of enabledRules) {
      if (r.application !== 'perShift' || !ruleAppliesToType(r, t)) continue;
      if (!entryMatchesShiftRule(e, r, holidays)) continue;
      const cur = shiftsByRule.get(r.id) ?? { count: 0, amount: 0 };
      cur.count++;
      cur.amount += r.calculationType !== 'percentage' ? r.value : applyBps(amountForMinutes(entryNetMinutes(e), hourly), r.value);
      shiftsByRule.set(r.id, cur);
    }
  }
  const supplements: Line[] = [];
  for (const r of [...enabledRules].sort((a, b) => a.order - b.order)) {
    if (r.application === 'perHour') {
      const mins = minutesByRule.get(r.id) ?? 0;
      if (mins <= 0) continue;
      const amount = r.calculationType === 'percentage' ? amountForMinutesPct(mins, hourly, r.value)
        : amountForMinutes(mins, r.calculationType === 'rate' ? ratePremium(r, hourly) : r.value);
      const expl = r.calculationType === 'percentage'
        ? `${formatMinutes(mins)} × ${formatPercent(r.value)} × ${formatMoney(hourly)}/h`
        : r.calculationType === 'rate'
          ? `${formatMinutes(mins)} a ${formatMoney(r.value)}/h (${formatMoney(ratePremium(r, hourly))}/h acima do valor/hora normal)`
          : `${formatMinutes(mins)} × ${formatMoney(r.value)}/h`;
      supplements.push({ id: r.id, label: r.name, kind: r.kind, minutes: mins, amountCents: amount, explanation: expl });
    } else {
      const s = shiftsByRule.get(r.id);
      if (!s || s.count === 0) continue;
      const expl = r.calculationType === 'fixed'
        ? `${s.count} turno${s.count > 1 ? 's' : ''} × ${formatMoney(r.value)}`
        : `${s.count} turno${s.count > 1 ? 's' : ''} × ${formatPercent(r.value)} do valor do turno`;
      supplements.push({ id: r.id, label: r.name, kind: r.kind, shifts: s.count, amountCents: s.amount, explanation: expl });
    }
  }
  if ((hours.workedMinutes > 0) && !hourly && enabledRules.some((r) => r.calculationType !== 'fixed')) {
    warnings.push('Há suplementos em percentagem, mas o valor/hora é 0 €.');
  }
  const supplementsTotal = supplements.reduce((s, l) => s + l.amountCents, 0);

  // --- Horas extraordinárias
  let overtime: Line | null = null;
  const otMinutes = hours.overtimeMinutes + hours.extraMinutes;
  const otSource = [
    hours.extraMinutes > 0 ? `${formatMinutes(hours.extraMinutes)} em turnos de horas extra` : '',
    hours.overtimeMinutes > 0 ? `${formatMinutes(hours.overtimeMinutes)} acima da referência` : '',
  ].filter(Boolean).join(' + ');
  if (otMinutes > 0) {
    const otRules = rules.filter((r) => r.enabled && r.kind === 'overtime');
    if (otRules.length === 0) {
      overtime = {
        id: 'overtime', label: 'Horas extraordinárias', amountCents: 0, minutes: otMinutes,
        explanation: `${otSource} — sem valor configurado (Definições › Suplementos › Horas extraordinárias)`,
      };
      warnings.push('Tem horas extra, mas o valor das horas extra ainda não está ativo.');
    } else {
      let amount = 0;
      const parts: string[] = [];
      for (const r of otRules) {
        const mins = roundMinutes(otMinutes, r);
        if (r.calculationType === 'rate') {
          // No modelo mensal as horas extra não estão no salário base: paga-se o preço inteiro.
          const perHour = model === 'monthly' ? r.value : ratePremium(r, hourly);
          amount += amountForMinutes(mins, perHour);
          parts.push(`${formatMinutes(mins)} × ${formatMoney(perHour)}/h`);
        } else if (r.calculationType === 'percentage') {
          amount += amountForMinutesPct(mins, hourly, r.value);
          parts.push(`${formatMinutes(mins)} × ${formatPercent(r.value)} × ${formatMoney(hourly)}/h`);
        } else {
          amount += amountForMinutes(mins, r.value);
          parts.push(`${formatMinutes(mins)} × ${formatMoney(r.value)}/h`);
        }
      }
      overtime = { id: 'overtime', label: 'Horas extraordinárias', amountCents: amount, minutes: otMinutes, explanation: `${otSource}: ${parts.join(' + ')}` };
    }
  }

  // --- Subsídio de alimentação
  const meal = computeMeal(entries, types, settings);

  // --- Abonos
  const preAdjustGross = base.amountCents + supplementsTotal + (overtime?.amountCents ?? 0) + meal.amountCents;
  const allowances: Line[] = settings.adjustments
    .filter((a) => a.enabled && a.type === 'allowance')
    .map((a) => {
      const amount = a.calculation === 'fixed' ? a.value : applyBps(preAdjustGross, a.value);
      return {
        id: a.id, label: a.name, amountCents: amount,
        explanation: a.calculation === 'fixed' ? 'Valor fixo mensal' : `${formatPercent(a.value)} × ${formatMoney(preAdjustGross)}`,
      };
    });
  const gross = preAdjustGross + allowances.reduce((s, l) => s + l.amountCents, 0);

  // --- Descontos
  const deductionDefs = settings.adjustments.filter((a) => a.enabled && a.type === 'deduction');
  const deductions: Line[] = deductionDefs.map((a) => {
    const baseAmount = a.excludeMeal ? gross - meal.amountCents : gross;
    const amount = a.calculation === 'fixed' ? a.value : applyBps(baseAmount, a.value);
    return {
      id: a.id, label: a.name, amountCents: amount,
      explanation: a.calculation === 'fixed' ? 'Valor fixo mensal' : `${formatPercent(a.value)} × ${formatMoney(baseAmount)}${a.excludeMeal ? ' (sem sub. alimentação)' : ''}`,
    };
  });
  const net = deductionDefs.length > 0 ? gross - deductions.reduce((s, l) => s + l.amountCents, 0) : null;

  return {
    model, hourlyRateCents: hourly, hourlyRateExplanation: hourlyExpl,
    base, supplements, supplementsTotalCents: supplementsTotal, overtime, meal,
    allowances, deductions, grossCents: gross, netCents: net, warnings,
  };
}

export function mealEligibleDates(entries: ShiftEntry[], types: Map<string, ShiftType>, settings: Settings): ISODate[] {
  const cfg = settings.meal;
  const byDate = new Map<ISODate, ShiftEntry[]>();
  for (const e of entries) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);
  const out: ISODate[] = [];
  for (const [date, list] of byDate) {
    const ts = list.map((e) => types.get(e.shiftTypeId)).filter((t): t is ShiftType => !!t);
    let eligible = false;
    if (ts.some((t) => t.category === 'training')) eligible = cfg.payOnTraining;
    else if (ts.some((t) => t.countsAsWork)) {
      const net = list.filter((e) => types.get(e.shiftTypeId)?.countsAsWork).reduce((s, e) => s + entryNetMinutes(e), 0);
      eligible = net >= cfg.partialThresholdMinutes || cfg.payOnPartial;
    } else if (ts.some((t) => t.category === 'vacation')) eligible = cfg.payOnVacation;
    if (eligible) out.push(date);
  }
  return out.sort();
}

function computeMeal(entries: ShiftEntry[], types: Map<string, ShiftType>, settings: Settings): Line & { days: number } {
  if (!settings.meal.enabled) {
    return { id: 'meal', label: 'Subsídio de alimentação', amountCents: 0, days: 0, explanation: 'Desativado' };
  }
  const days = mealEligibleDates(entries, types, settings).length;
  return {
    id: 'meal', label: 'Subsídio de alimentação', days,
    amountCents: days * settings.meal.dailyCents,
    explanation: `${days} dia${days === 1 ? '' : 's'} × ${formatMoney(settings.meal.dailyCents)}`,
  };
}
