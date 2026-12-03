/**
 * Modelo de dados do Shiftly.
 *
 * Regras gerais:
 * - Datas: string ISO "YYYY-MM-DD" (sem fusos horários — um dia de calendário).
 * - Horas: string "HH:MM" (24h). Um período cuja hora de fim é <= à de início
 *   termina no dia seguinte (atravessa a meia-noite).
 * - Dinheiro: inteiros em cêntimos (nunca floats).
 * - Percentagens: inteiros em centésimas de ponto percentual (25% = 2500).
 * - Todos os registos têm id + updatedAt (+ deletedAt para entradas), de modo a
 *   permitir, no futuro, sincronização entre dispositivos (Supabase / iCloud).
 */

export type ISODate = string; // YYYY-MM-DD
export type HHMM = string; // HH:MM
export type Cents = number; // inteiro
export type Bps = number; // percentagem * 100 (inteiro)

/** Categoria do dia — distingue folga confirmada de férias, baixa, etc. */
export type DayCategory =
  | 'work' // trabalho
  | 'off' // folga confirmada
  | 'vacation' // férias
  | 'sick' // baixa
  | 'training' // formação
  | 'hourBank' // banco de horas
  | 'other';

export interface ShiftPeriod {
  start: HHMM;
  end: HHMM;
  breakMinutes: number;
}

export interface ShiftType {
  id: string;
  name: string;
  abbreviation: string;
  color: string; // hex
  category: DayCategory;
  /** Períodos predefinidos (vazio = sem horário, ex.: folga). */
  defaultPeriods: ShiftPeriod[];
  /** Conta para o total de horas trabalhadas. */
  countsAsWork: boolean;
  /** Horas pagas (relevante no modelo por horas: ex. férias pagas). */
  isPaid: boolean;
  /** Conta como turno noturno nos resumos. */
  isNight: boolean;
  /** Horas extra: as horas deste turno são pagas à parte pela regra de horas extra. */
  isOvertime?: boolean;
  order: number;
  archived: boolean;
  updatedAt: string;
}

export interface ShiftEntry {
  id: string;
  date: ISODate;
  shiftTypeId: string;
  periods: ShiftPeriod[];
  notes: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export type PaymentModel = 'monthly' | 'hourly';
export type HourlyRateMode = 'derived' | 'manual';

export interface SalarySettings {
  paymentModel: PaymentModel;
  /** Modelo A: salário base mensal bruto. */
  baseSalaryCents: Cents;
  /** Valor/hora. No modelo A pode ser derivado do salário base. */
  hourlyRateMode: HourlyRateMode;
  hourlyRateCents: Cents;
}

export type SupplementKind = 'night' | 'saturday' | 'sunday' | 'holiday' | 'overtime' | 'other';
/** percentage: % do valor/hora; fixed: € a somar (por hora ou por turno); rate: preço/hora próprio para estas horas. */
export type CalculationType = 'percentage' | 'fixed' | 'rate';
export type Application = 'perHour' | 'perShift';
export type RoundingMode = 'none' | 'down' | 'nearest' | 'up';
export type HolidayFilter = 'any' | 'only' | 'exclude';

export interface SupplementRule {
  id: string;
  name: string;
  kind: SupplementKind;
  enabled: boolean;
  calculationType: CalculationType;
  /** percentage → Bps (sobre o valor/hora); fixed → Cents (por hora ou por turno). */
  value: number;
  application: Application;
  /** Dias da semana (1 = segunda … 7 = domingo). Vazio = todos. */
  applicableDays: number[];
  holidayFilter: HolidayFilter;
  /** Janela horária (ex.: 22:00–07:00). null = todo o dia. */
  startTime: HHMM | null;
  endTime: HHMM | null;
  /** Se false, não acumula: em cada minuto aplica-se apenas o maior suplemento não acumulável. */
  cumulative: boolean;
  /** Arredondamento dos minutos elegíveis, por turno. */
  roundingMode: RoundingMode;
  roundingMinutes: number;
  /** Se definido, aplica-se apenas a estes tipos de turno. */
  shiftTypeIds: string[];
  order: number;
  updatedAt: string;
}

export interface MealAllowanceSettings {
  enabled: boolean;
  dailyCents: Cents;
  payOnVacation: boolean;
  payOnTraining: boolean;
  payOnPartial: boolean;
  /** Abaixo deste número de minutos o dia é considerado "parcial". */
  partialThresholdMinutes: number;
}

export interface Adjustment {
  id: string;
  name: string;
  type: 'allowance' | 'deduction';
  calculation: 'fixed' | 'percentOfGross';
  value: number; // Cents ou Bps
  /** Para descontos em percentagem: excluir o subsídio de alimentação da base. */
  excludeMeal: boolean;
  enabled: boolean;
}

export type ReferenceHoursMode = 'businessDays' | 'weekly52' | 'fixed';

export interface ContractSettings {
  weeklyHours: number; // pode ter decimais (ex.: 37,5)
  referenceMode: ReferenceHoursMode;
  fixedMonthlyHours: number;
  /** Dias de trabalho habituais (1..7). */
  usualWorkDays: number[];
  /** Calcular horas extraordinárias acima das horas de referência mensais. */
  overtimeEnabled: boolean;
}

export interface HolidaySettings {
  nationalEnabled: boolean;
  includeCarnival: boolean;
  custom: { date: string; name: string; recurring: boolean }[]; // recurring: date = MM-DD
}

export interface AlertSettings {
  maxConsecutiveDays: number; // 0 = desativado
  minRestHours: number; // 0 = desativado
  monthlyHoursMarginPct: number; // alerta se horas > referência * (1+margem)
  enabled: boolean;
}

export interface NotificationSettings {
  enabled: boolean;
  fillReminder: boolean;
  fillReminderDay: number; // dia do mês
  monthSummary: boolean;
  nextShift: boolean;
  nextShiftTime: HHMM; // hora do aviso no dia anterior
}

export interface ProfileSettings {
  name: string;
  institution: string;
  profession: string;
}

export interface AppearanceSettings {
  theme: 'system' | 'light' | 'dark';
  autoAdvance: boolean;
}

export interface Settings {
  profile: ProfileSettings;
  salary: SalarySettings;
  meal: MealAllowanceSettings;
  adjustments: Adjustment[];
  contract: ContractSettings;
  holidays: HolidaySettings;
  alerts: AlertSettings;
  notifications: NotificationSettings;
  appearance: AppearanceSettings;
  onboardingDone: boolean;
}

export interface AppData {
  shiftTypes: ShiftType[];
  entries: ShiftEntry[];
  supplements: SupplementRule[];
  settings: Settings;
}
