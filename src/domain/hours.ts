import { addDays, daysInMonth, diffDays, hhmmToMinutes, isoWeekday, monthDates } from './dates';
import { HolidayCalendar } from './holidays';
import type { ContractSettings, DayCategory, ISODate, ShiftEntry, ShiftPeriod, ShiftType } from './types';

/**
 * Motor de cálculo de horas — puro, sem dependências de UI ou de armazenamento.
 *
 * Convenções:
 * - Um turno pertence ao dia em que começa (data da entrada). Um turno de
 *   noite 22:00–08:00 do dia 31 conta para o mês do dia 31.
 * - Um período cujo fim é <= ao início termina no dia seguinte.
 * - Num turno com vários períodos, cada período começa na primeira ocorrência
 *   da sua hora de início a partir do início do período anterior. Sobreposições
 *   são cortadas, para que nenhum minuto conte duas vezes.
 * - As pausas são descontadas das horas. Na repartição por janelas horárias
 *   (fins de semana, noite, feriados) a pausa é distribuída proporcionalmente
 *   pelos minutos do período, porque a hora exata da pausa não é registada.
 */

export const EPOCH: ISODate = '2000-01-01';

export interface AbsInterval {
  /** minutos absolutos desde EPOCH */
  start: number;
  end: number;
  /** fração líquida (descontada a pausa) de cada minuto, 0..1 */
  weight: number;
  breakMinutes: number;
}

export function periodGrossMinutes(p: ShiftPeriod): number {
  const s = hhmmToMinutes(p.start);
  const e = hhmmToMinutes(p.end);
  const d = e - s;
  return d > 0 ? d : d + 1440;
}

export function periodNetMinutes(p: ShiftPeriod): number {
  return Math.max(0, periodGrossMinutes(p) - Math.max(0, p.breakMinutes || 0));
}

/** Converte os períodos de uma entrada em intervalos absolutos sem sobreposição. */
export function entryIntervals(entry: Pick<ShiftEntry, 'date' | 'periods'>): AbsInterval[] {
  const dayBase = diffDays(entry.date, EPOCH) * 1440;
  const out: AbsInterval[] = [];
  let prevStart = -Infinity;
  let prevEnd = -Infinity;
  for (const p of entry.periods) {
    let start = dayBase + hhmmToMinutes(p.start);
    while (start < prevStart) start += 1440;
    let end = start + periodGrossMinutes(p);
    const gross = end - start;
    if (start < prevEnd) start = prevEnd; // cortar sobreposição
    if (end <= start) continue;
    const effGross = end - start;
    const brk = Math.min(Math.max(0, p.breakMinutes || 0), effGross);
    // pausa proporcional caso o período tenha sido cortado
    const scaledBreak = gross === effGross ? brk : Math.round((brk * effGross) / gross);
    out.push({ start, end, weight: (effGross - scaledBreak) / effGross, breakMinutes: scaledBreak });
    prevStart = start;
    prevEnd = end;
  }
  return out;
}

export function entryNetMinutes(entry: Pick<ShiftEntry, 'date' | 'periods'>): number {
  return entryIntervals(entry).reduce((s, i) => s + (i.end - i.start - i.breakMinutes), 0);
}

export function absToDate(abs: number): { date: ISODate; minuteOfDay: number } {
  const day = Math.floor(abs / 1440);
  return { date: addDays(EPOCH, day), minuteOfDay: abs - day * 1440 };
}

/**
 * Divide os intervalos por dia de calendário.
 * Devolve, para cada dia tocado, os minutos líquidos (com pausa proporcional).
 */
export function netMinutesByCalendarDay(entry: Pick<ShiftEntry, 'date' | 'periods'>): Map<ISODate, number> {
  const map = new Map<ISODate, number>();
  for (const iv of entryIntervals(entry)) {
    let cur = iv.start;
    while (cur < iv.end) {
      const dayEnd = (Math.floor(cur / 1440) + 1) * 1440;
      const segEnd = Math.min(dayEnd, iv.end);
      const { date } = absToDate(cur);
      map.set(date, (map.get(date) ?? 0) + (segEnd - cur) * iv.weight);
      cur = segEnd;
    }
  }
  return map;
}

// ---------------------------------------------------------------------------

export interface MonthHours {
  year: number;
  month: number;
  workedMinutes: number;
  /** Minutos pagos (trabalho + ausências pagas com horário). */
  paidMinutes: number;
  workedDays: number;
  /** Número de entradas por tipo de turno (um turno com vários períodos conta 1). */
  countsByType: Record<string, number>;
  /** Dias distintos por categoria. */
  categoryDays: Record<DayCategory, number>;
  /** Dias sem qualquer registo (não são folgas). */
  unknownDays: number;
  nightShifts: number;
  weekendMinutes: number;
  saturdayMinutes: number;
  sundayMinutes: number;
  holidayMinutes: number;
  referenceMinutes: number;
  /** Horas acima da referência (sem contar os turnos de horas extra). */
  overtimeMinutes: number;
  /** Horas de turnos marcados como horas extra (pagas à parte). */
  extraMinutes: number;
  /** Datas com registos */
  entriesCount: number;
}

const emptyCategories = (): Record<DayCategory, number> => ({
  work: 0, off: 0, vacation: 0, sick: 0, training: 0, hourBank: 0, other: 0,
});

export function entriesInMonth(entries: ShiftEntry[], y: number, m: number): ShiftEntry[] {
  const prefix = `${y}-${String(m).padStart(2, '0')}-`;
  return entries.filter((e) => e.date.startsWith(prefix));
}

/** Categorias de ausência justificada que reduzem as horas de referência. */
function isAbsence(t: ShiftType): boolean {
  if (t.countsAsWork) return false;
  return t.category === 'vacation' || t.category === 'sick' || t.category === 'training';
}

/** Horas de referência mensais segundo o contrato. */
export function referenceMinutes(
  contract: ContractSettings,
  y: number,
  m: number,
  holidays: HolidayCalendar,
  absenceDates: Set<ISODate> = new Set(),
): number {
  const weeklyMin = Math.round(contract.weeklyHours * 60);
  if (contract.referenceMode === 'fixed') return Math.round(contract.fixedMonthlyHours * 60);
  if (contract.referenceMode === 'weekly52') return Math.round((weeklyMin * 52) / 12);
  const workDays = contract.usualWorkDays.length || 5;
  const perDay = weeklyMin / workDays;
  let days = 0;
  for (const d of monthDates(y, m)) {
    if (!contract.usualWorkDays.includes(isoWeekday(d))) continue;
    if (holidays.isHoliday(d)) continue;
    if (absenceDates.has(d)) continue;
    days++;
  }
  return Math.round(days * perDay);
}

export function computeMonthHours(params: {
  entries: ShiftEntry[];
  types: Map<string, ShiftType>;
  year: number;
  month: number;
  contract: ContractSettings;
  holidays: HolidayCalendar;
}): MonthHours {
  const { types, year, month, contract, holidays } = params;
  const entries = entriesInMonth(params.entries, year, month);
  const res: MonthHours = {
    year, month,
    workedMinutes: 0, paidMinutes: 0, workedDays: 0,
    countsByType: {}, categoryDays: emptyCategories(), unknownDays: 0,
    nightShifts: 0, weekendMinutes: 0, saturdayMinutes: 0, sundayMinutes: 0, holidayMinutes: 0,
    referenceMinutes: 0, overtimeMinutes: 0, extraMinutes: 0, entriesCount: entries.length,
  };
  const workedDates = new Set<ISODate>();
  const catDates: Record<DayCategory, Set<ISODate>> = {
    work: new Set(), off: new Set(), vacation: new Set(), sick: new Set(),
    training: new Set(), hourBank: new Set(), other: new Set(),
  };
  const absenceDates = new Set<ISODate>();
  const datesWithEntries = new Set<ISODate>();

  for (const e of entries) {
    const t = types.get(e.shiftTypeId);
    if (!t) continue;
    datesWithEntries.add(e.date);
    res.countsByType[t.id] = (res.countsByType[t.id] ?? 0) + 1;
    catDates[t.category].add(e.date);
    if (isAbsence(t)) absenceDates.add(e.date);
    const net = entryNetMinutes(e);
    if (t.countsAsWork) {
      res.workedMinutes += net;
      if (t.isOvertime) res.extraMinutes += net;
      if (net > 0 || e.periods.length === 0) workedDates.add(e.date);
      if (t.isNight) res.nightShifts++;
      for (const [d, mins] of netMinutesByCalendarDay(e)) {
        const wd = isoWeekday(d);
        if (wd === 6) res.saturdayMinutes += mins;
        if (wd === 7) res.sundayMinutes += mins;
        if (holidays.isHoliday(d)) res.holidayMinutes += mins;
      }
    }
    if (t.isPaid || t.countsAsWork) res.paidMinutes += net;
  }
  res.workedMinutes = Math.round(res.workedMinutes);
  res.extraMinutes = Math.round(res.extraMinutes);
  res.saturdayMinutes = Math.round(res.saturdayMinutes);
  res.sundayMinutes = Math.round(res.sundayMinutes);
  res.weekendMinutes = res.saturdayMinutes + res.sundayMinutes;
  res.holidayMinutes = Math.round(res.holidayMinutes);
  res.workedDays = workedDates.size;
  for (const k of Object.keys(catDates) as DayCategory[]) res.categoryDays[k] = catDates[k].size;
  res.unknownDays = daysInMonth(year, month) - datesWithEntries.size;
  res.referenceMinutes = referenceMinutes(contract, year, month, holidays, absenceDates);
  res.overtimeMinutes = contract.overtimeEnabled ? Math.max(0, res.workedMinutes - res.extraMinutes - res.referenceMinutes) : 0;
  return res;
}

// ---------------------------------------------------------------------------
// Estado de cada dia (para o calendário)

export type DayStatus = 'unknown' | DayCategory;

export function dayStatus(dayEntries: ShiftEntry[], types: Map<string, ShiftType>): DayStatus {
  if (dayEntries.length === 0) return 'unknown';
  const cats = dayEntries.map((e) => types.get(e.shiftTypeId)?.category ?? 'other');
  if (cats.includes('work')) return 'work';
  return cats[0];
}

export function groupByDate(entries: ShiftEntry[]): Map<ISODate, ShiftEntry[]> {
  const map = new Map<ISODate, ShiftEntry[]>();
  for (const e of entries) {
    const list = map.get(e.date);
    if (list) list.push(e);
    else map.set(e.date, [e]);
  }
  for (const list of map.values()) {
    list.sort((a, b) => (a.periods[0]?.start ?? '99').localeCompare(b.periods[0]?.start ?? '99'));
  }
  return map;
}

