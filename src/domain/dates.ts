import type { HHMM, ISODate } from './types';

/** Utilitários de datas sem fusos horários (aritmética em UTC). */

export const MONTHS_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];
export const MONTHS_SHORT_PT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const WEEKDAYS_SHORT_PT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
export const WEEKDAYS_PT = ['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado', 'Domingo'];

const pad = (n: number) => String(n).padStart(2, '0');

export function toISO(y: number, m: number, d: number): ISODate {
  // m: 1..12
  return `${y}-${pad(m)}-${pad(d)}`;
}

export function parseISO(date: ISODate): { y: number; m: number; d: number } {
  const [y, m, d] = date.split('-').map(Number);
  return { y, m, d };
}

function toUTC(date: ISODate): number {
  const { y, m, d } = parseISO(date);
  return Date.UTC(y, m - 1, d);
}

function fromUTC(ms: number): ISODate {
  const dt = new Date(ms);
  return toISO(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function addDays(date: ISODate, days: number): ISODate {
  return fromUTC(toUTC(date) + days * 86400000);
}

export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((toUTC(a) - toUTC(b)) / 86400000);
}

/** Dia da semana ISO: 1 = segunda … 7 = domingo. */
export function isoWeekday(date: ISODate): number {
  const wd = new Date(toUTC(date)).getUTCDay(); // 0 = domingo
  return wd === 0 ? 7 : wd;
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function monthKey(y: number, m: number): string {
  return `${y}-${pad(m)}`;
}

export function shiftMonth(y: number, m: number, delta: number): { y: number; m: number } {
  const idx = y * 12 + (m - 1) + delta;
  return { y: Math.floor(idx / 12), m: (idx % 12) + 1 };
}

export function monthDates(y: number, m: number): ISODate[] {
  const n = daysInMonth(y, m);
  return Array.from({ length: n }, (_, i) => toISO(y, m, i + 1));
}

/** Grelha do mês com semanas a começar à segunda (null = célula vazia). */
export function monthGrid(y: number, m: number): (ISODate | null)[][] {
  const dates = monthDates(y, m);
  const lead = isoWeekday(dates[0]) - 1;
  const cells: (ISODate | null)[] = [...Array(lead).fill(null), ...dates];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (ISODate | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Segunda-feira da semana da data. */
export function weekStart(date: ISODate): ISODate {
  return addDays(date, -(isoWeekday(date) - 1));
}

export function todayISO(now = new Date()): ISODate {
  return toISO(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/** DD/MM/YYYY */
export function formatDate(date: ISODate): string {
  const { y, m, d } = parseISO(date);
  return `${pad(d)}/${pad(m)}/${y}`;
}

/** "Quarta-feira, 03/12/2026" */
export function formatLongDate(date: ISODate): string {
  return `${WEEKDAYS_PT[isoWeekday(date) - 1]}, ${formatDate(date)}`;
}

export function formatMonthYear(y: number, m: number): string {
  return `${MONTHS_PT[m - 1]} ${y}`;
}

// ---------- Horas ----------

export function isValidHHMM(t: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
}

export function hhmmToMinutes(t: HHMM): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToHHMM(min: number): HHMM {
  const v = ((min % 1440) + 1440) % 1440;
  return `${pad(Math.floor(v / 60))}:${pad(v % 60)}`;
}

/** "7h30" / "8h" / "0h" */
export function formatMinutes(min: number): string {
  const sign = min < 0 ? '-' : '';
  const abs = Math.abs(Math.round(min));
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return m === 0 ? `${sign}${h}h` : `${sign}${h}h${pad(m)}`;
}

/** Horas decimais com vírgula: "7,5" */
export function formatHoursDecimal(min: number, digits = 1): string {
  return (min / 60).toFixed(digits).replace('.', ',').replace(/,0+$/, '');
}
