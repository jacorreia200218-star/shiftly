import type { Settings, ShiftType, SupplementRule } from './types';

/**
 * Valores iniciais de DEMONSTRAÇÃO. Todos são editáveis e não pretendem
 * corresponder a nenhum horário ou contrato real.
 */

const now = () => new Date().toISOString();

export function defaultShiftTypes(): ShiftType[] {
  const base = { archived: false, updatedAt: now() };
  return [
    { id: 'st_m', name: 'Manhã', abbreviation: 'M', color: '#F5C542', category: 'work', defaultPeriods: [{ start: '08:00', end: '16:00', breakMinutes: 0 }], countsAsWork: true, isPaid: true, isNight: false, order: 0, ...base },
    { id: 'st_t', name: 'Tarde', abbreviation: 'T', color: '#5AA9E6', category: 'work', defaultPeriods: [{ start: '16:00', end: '00:00', breakMinutes: 0 }], countsAsWork: true, isPaid: true, isNight: false, order: 1, ...base },
    { id: 'st_mt', name: 'Manhã + Tarde', abbreviation: 'M+T', color: '#A78BFA', category: 'work', defaultPeriods: [{ start: '08:00', end: '00:00', breakMinutes: 0 }], countsAsWork: true, isPaid: true, isNight: false, order: 2, ...base },
    { id: 'st_n', name: 'Noite', abbreviation: 'N', color: '#3B4A8C', category: 'work', defaultPeriods: [{ start: '00:00', end: '08:00', breakMinutes: 0 }], countsAsWork: true, isPaid: true, isNight: true, order: 3, ...base },
    { id: 'st_tn', name: 'Tarde + Noite', abbreviation: 'T+N', color: '#818CF8', category: 'work', defaultPeriods: [{ start: '16:00', end: '00:00', breakMinutes: 0 }, { start: '00:00', end: '08:00', breakMinutes: 0 }], countsAsWork: true, isPaid: true, isNight: true, order: 4, ...base },
    { id: 'st_nm', name: 'Noite + Manhã', abbreviation: 'N+M', color: '#4FB6B0', category: 'work', defaultPeriods: [{ start: '00:00', end: '08:00', breakMinutes: 0 }, { start: '08:00', end: '16:00', breakMinutes: 0 }], countsAsWork: true, isPaid: true, isNight: true, order: 5, ...base },
    { id: 'st_f', name: 'Folga', abbreviation: 'F', color: '#6CC58C', category: 'off', defaultPeriods: [], countsAsWork: false, isPaid: false, isNight: false, order: 6, ...base },
    { id: 'st_fer', name: 'Férias', abbreviation: 'FER', color: '#F29BB8', category: 'vacation', defaultPeriods: [], countsAsWork: false, isPaid: true, isNight: false, order: 7, ...base },
    { id: 'st_bh', name: 'Banco de horas', abbreviation: 'BH', color: '#9AA5B1', category: 'hourBank', defaultPeriods: [], countsAsWork: false, isPaid: false, isNight: false, order: 8, ...base },
    { id: 'st_out', name: 'Outro', abbreviation: 'OUT', color: '#B0B3B8', category: 'other', defaultPeriods: [], countsAsWork: false, isPaid: false, isNight: false, order: 9, ...base },
  ];
}

/**
 * Suplementos predefinidos: criados DESATIVADOS e com valor 0, apenas como
 * estrutura. A utilizadora define os valores e as janelas aplicáveis.
 */
export function defaultSupplements(): SupplementRule[] {
  const base = {
    enabled: false, calculationType: 'percentage' as const, value: 0, application: 'perHour' as const,
    holidayFilter: 'any' as const, startTime: null, endTime: null, cumulative: true,
    roundingMode: 'none' as const, roundingMinutes: 0, shiftTypeIds: [], updatedAt: now(),
  };
  return [
    { ...base, id: 'sup_night', name: 'Trabalho noturno', kind: 'night', applicableDays: [], startTime: '22:00', endTime: '07:00', order: 0 },
    { ...base, id: 'sup_sat', name: 'Trabalho ao sábado', kind: 'saturday', applicableDays: [6], order: 1 },
    { ...base, id: 'sup_sun', name: 'Trabalho ao domingo', kind: 'sunday', applicableDays: [7], order: 2 },
    { ...base, id: 'sup_hol', name: 'Trabalho em feriado', kind: 'holiday', applicableDays: [], holidayFilter: 'only', order: 3 },
    { ...base, id: 'sup_ot', name: 'Horas extraordinárias', kind: 'overtime', applicableDays: [], order: 4 },
  ];
}

export function defaultSettings(): Settings {
  return {
    profile: { name: '', institution: '', profession: 'Enfermeira' },
    salary: { paymentModel: 'monthly', baseSalaryCents: 0, hourlyRateMode: 'derived', hourlyRateCents: 0 },
    meal: { enabled: false, dailyCents: 0, payOnVacation: false, payOnTraining: true, payOnPartial: true, partialThresholdMinutes: 0 },
    adjustments: [],
    contract: { weeklyHours: 35, referenceMode: 'businessDays', fixedMonthlyHours: 0, usualWorkDays: [1, 2, 3, 4, 5], overtimeEnabled: false },
    holidays: { nationalEnabled: true, includeCarnival: false, custom: [] },
    alerts: { enabled: true, maxConsecutiveDays: 6, minRestHours: 11, monthlyHoursMarginPct: 0 },
    notifications: { enabled: false, fillReminder: true, fillReminderDay: 25, monthSummary: true, nextShift: true, nextShiftTime: '20:00' },
    appearance: { theme: 'system', autoAdvance: true },
    onboardingDone: false,
  };
}

/** Une definições guardadas com os valores por omissão (para migrações suaves). */
export function mergeSettings(saved: Partial<Settings> | null | undefined): Settings {
  const d = defaultSettings();
  if (!saved) return d;
  return {
    profile: { ...d.profile, ...saved.profile },
    salary: { ...d.salary, ...saved.salary },
    meal: { ...d.meal, ...saved.meal },
    adjustments: (saved.adjustments ?? d.adjustments).map((a) => ({ ...a, excludeMeal: a.excludeMeal ?? false })),
    contract: { ...d.contract, ...saved.contract },
    holidays: { ...d.holidays, ...saved.holidays },
    alerts: { ...d.alerts, ...saved.alerts },
    notifications: { ...d.notifications, ...saved.notifications },
    appearance: { ...d.appearance, ...saved.appearance },
    onboardingDone: saved.onboardingDone ?? d.onboardingDone,
  };
}

/** Paleta suave sugerida para escolha de cores. */
export const COLOR_PALETTE = [
  '#F5C542', '#F2A65A', '#EF7D7D', '#F29BB8', '#C084FC', '#A78BFA',
  '#818CF8', '#5AA9E6', '#3B4A8C', '#4FB6B0', '#6CC58C', '#A3C76D',
  '#9AA5B1', '#B0B3B8', '#8D7B68', '#4B5563',
];

export function newId(prefix = 'id'): string {
  const rnd = () => Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}${rnd()}${rnd()}`;
}
