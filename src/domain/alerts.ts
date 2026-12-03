import { addDays, formatDate, formatMinutes, monthDates } from './dates';
import { entryIntervals } from './hours';
import type { AlertSettings, ISODate, ShiftEntry, ShiftType } from './types';

/**
 * Alertas informativos. Os limiares são definidos pela utilizadora; a aplicação
 * nunca afirma que existe uma violação legal.
 */
export interface PlanningAlert {
  id: string;
  kind: 'consecutive' | 'rest' | 'hours';
  title: string;
  detail: string;
  dates: ISODate[];
}

export function computeAlerts(params: {
  entries: ShiftEntry[];
  types: Map<string, ShiftType>;
  settings: AlertSettings;
  year: number;
  month: number;
  workedMinutes: number;
  referenceMinutes: number;
}): PlanningAlert[] {
  const { entries, types, settings, year, month } = params;
  if (!settings.enabled) return [];
  const alerts: PlanningAlert[] = [];
  const dates = monthDates(year, month);
  const first = dates[0];
  const last = dates[dates.length - 1];
  const work = entries
    .filter((e) => types.get(e.shiftTypeId)?.countsAsWork)
    .filter((e) => e.date >= addDays(first, -31) && e.date <= addDays(last, 1));
  const workDates = new Set(work.map((e) => e.date));

  // Dias consecutivos de trabalho (sequências que tocam o mês)
  if (settings.maxConsecutiveDays > 0) {
    const sorted = [...workDates].sort();
    let runStart: ISODate | null = null;
    let prev: ISODate | null = null;
    const flush = () => {
      if (!runStart || !prev) return;
      const len = sorted.filter((d) => d >= runStart! && d <= prev!).length;
      if (len > settings.maxConsecutiveDays && prev >= first && runStart <= last) {
        alerts.push({
          id: `consecutive-${runStart}`, kind: 'consecutive',
          title: `${len} dias seguidos de trabalho`,
          detail: `De ${formatDate(runStart)} a ${formatDate(prev)} (limite definido: ${settings.maxConsecutiveDays}).`,
          dates: sorted.filter((d) => d >= runStart! && d <= prev!),
        });
      }
    };
    for (const d of sorted) {
      if (prev && addDays(prev, 1) === d) prev = d;
      else { flush(); runStart = d; prev = d; }
    }
    flush();
  }

  // Descanso entre turnos
  if (settings.minRestHours > 0) {
    const ivs = work
      .flatMap((e) => entryIntervals(e).map((iv) => ({ ...iv, date: e.date, id: e.id })))
      .sort((a, b) => a.start - b.start);
    for (let i = 1; i < ivs.length; i++) {
      const a = ivs[i - 1];
      const b = ivs[i];
      if (a.id === b.id) continue; // períodos do mesmo turno
      const rest = b.start - a.end;
      if (rest >= 0 && rest < settings.minRestHours * 60 && b.date >= first && b.date <= last) {
        alerts.push({
          id: `rest-${a.id}-${b.id}`, kind: 'rest',
          title: `Descanso de ${formatMinutes(rest)} entre turnos`,
          detail: `Entre ${formatDate(a.date)} e ${formatDate(b.date)} (referência definida: ${settings.minRestHours}h).`,
          dates: [...new Set([a.date, b.date])],
        });
      }
    }
  }

  // Horas mensais
  if (params.referenceMinutes > 0) {
    const limit = params.referenceMinutes * (1 + settings.monthlyHoursMarginPct / 100);
    if (params.workedMinutes > limit) {
      alerts.push({
        id: 'hours', kind: 'hours',
        title: 'Horas acima da referência mensal',
        detail: `${formatMinutes(params.workedMinutes)} registadas para ${formatMinutes(params.referenceMinutes)} de referência.`,
        dates: [],
      });
    }
  }
  return alerts;
}
