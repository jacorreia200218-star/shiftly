import { computeAlerts, type PlanningAlert } from './alerts';
import { HolidayCalendar } from './holidays';
import { computeMonthHours, type MonthHours } from './hours';
import { computeSalary, type SalaryBreakdown } from './salary';
import type { AppData, ShiftType } from './types';

/**
 * Resumo mensal: nunca é guardado — é sempre recalculado a partir dos dados
 * originais, para que alterações às regras nunca deixem valores desatualizados.
 */
export interface MonthlySummary {
  year: number;
  month: number;
  hours: MonthHours;
  salary: SalaryBreakdown;
  alerts: PlanningAlert[];
}

export function typeMap(types: ShiftType[]): Map<string, ShiftType> {
  return new Map(types.map((t) => [t.id, t]));
}

export function computeMonthSummary(data: AppData, year: number, month: number, ctx?: { types?: Map<string, ShiftType>; holidays?: HolidayCalendar }): MonthlySummary {
  const types = ctx?.types ?? typeMap(data.shiftTypes);
  const holidays = ctx?.holidays ?? new HolidayCalendar(data.settings.holidays);
  const hours = computeMonthHours({ entries: data.entries, types, year, month, contract: data.settings.contract, holidays });
  const salary = computeSalary({ entries: data.entries, types, rules: data.supplements, settings: data.settings, hours, holidays });
  const alerts = computeAlerts({
    entries: data.entries, types, settings: data.settings.alerts, year, month,
    workedMinutes: hours.workedMinutes, referenceMinutes: hours.referenceMinutes,
  });
  return { year, month, hours, salary, alerts };
}
