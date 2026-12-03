import { addDays, toISO } from './dates';
import type { HolidaySettings, ISODate } from './types';

/** Domingo de Páscoa (algoritmo anónimo gregoriano). */
export function easterSunday(year: number): ISODate {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return toISO(year, month, day);
}

/** Feriados nacionais obrigatórios em Portugal (Código do Trabalho, art. 234.º). */
export function nationalHolidays(year: number): Map<ISODate, string> {
  const easter = easterSunday(year);
  const list: [ISODate, string][] = [
    [toISO(year, 1, 1), 'Ano Novo'],
    [addDays(easter, -2), 'Sexta-feira Santa'],
    [easter, 'Páscoa'],
    [toISO(year, 4, 25), 'Dia da Liberdade'],
    [toISO(year, 5, 1), 'Dia do Trabalhador'],
    [addDays(easter, 60), 'Corpo de Deus'],
    [toISO(year, 6, 10), 'Dia de Portugal'],
    [toISO(year, 8, 15), 'Assunção de Nossa Senhora'],
    [toISO(year, 10, 5), 'Implantação da República'],
    [toISO(year, 11, 1), 'Dia de Todos os Santos'],
    [toISO(year, 12, 1), 'Restauração da Independência'],
    [toISO(year, 12, 8), 'Imaculada Conceição'],
    [toISO(year, 12, 25), 'Natal'],
  ];
  return new Map(list);
}

export function carnival(year: number): ISODate {
  return addDays(easterSunday(year), -47);
}

/** Calendário de feriados configurado pela utilizadora. */
export class HolidayCalendar {
  private cache = new Map<number, Map<ISODate, string>>();
  constructor(private settings: HolidaySettings) {}

  private forYear(year: number): Map<ISODate, string> {
    let map = this.cache.get(year);
    if (map) return map;
    map = new Map();
    if (this.settings.nationalEnabled) {
      for (const [d, n] of nationalHolidays(year)) map.set(d, n);
    }
    if (this.settings.includeCarnival) map.set(carnival(year), 'Carnaval');
    for (const c of this.settings.custom) {
      if (c.recurring) map.set(`${year}-${c.date.slice(-5)}`, c.name);
      else if (c.date.startsWith(String(year))) map.set(c.date, c.name);
    }
    this.cache.set(year, map);
    return map;
  }

  isHoliday(date: ISODate): boolean {
    return this.forYear(Number(date.slice(0, 4))).has(date);
  }

  name(date: ISODate): string | undefined {
    return this.forYear(Number(date.slice(0, 4))).get(date);
  }
}
