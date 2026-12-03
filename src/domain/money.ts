import type { Bps, Cents } from './types';

/**
 * Dinheiro em cêntimos inteiros. Todas as operações arredondam explicitamente
 * (meio para cima, simétrico) para evitar erros de vírgula flutuante.
 */

export function roundHalfUp(x: number): number {
  // Compensar representações como 1.005 → 1.00499999
  const r = Math.round(Math.abs(x) + 1e-9);
  return x < 0 ? -r : r;
}

/** Converte "1 234,56" / "1234.56" / "1234" em cêntimos. Devolve null se inválido. */
export function parseMoney(input: string): Cents | null {
  const s = input.replace(/\s|€/g, '').replace(/ /g, '');
  if (s === '') return 0;
  // aceitar vírgula ou ponto como decimal (o último separador é o decimal)
  const normalized = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s;
  if (!/^-?\d+(\.\d{0,2})?$/.test(normalized)) return null;
  const [int, dec = ''] = normalized.replace('-', '').split('.');
  const cents = Number(int) * 100 + Number((dec + '00').slice(0, 2));
  return normalized.startsWith('-') ? -cents : cents;
}

function groupThousands(int: string): string {
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/** 123456 → "1 234,56 €" */
export function formatMoney(cents: Cents, withSymbol = true): string {
  const neg = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const int = Math.floor(abs / 100).toString();
  const dec = (abs % 100).toString().padStart(2, '0');
  const s = `${neg ? '-' : ''}${groupThousands(int)},${dec}`;
  return withSymbol ? `${s} €` : s;
}

/** Valor para campos de edição: 123456 → "1234,56" */
export function moneyToInput(cents: Cents): string {
  if (!cents) return '';
  return formatMoney(cents, false).replace(/ /g, '');
}

/** 2500 → "25 %"; 1250 → "12,5 %" */
export function formatPercent(bps: Bps): string {
  const v = (bps / 100).toFixed(2).replace(/\.?0+$/, '').replace('.', ',');
  return `${v} %`;
}

export function parsePercent(input: string): Bps | null {
  const s = input.replace(/\s|%/g, '').replace(',', '.');
  if (s === '') return 0;
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

export function percentToInput(bps: Bps): string {
  if (!bps) return '';
  return (bps / 100).toFixed(2).replace(/\.?0+$/, '').replace('.', ',');
}

/** Valor por minutos a uma taxa horária: minutes * rate / 60. */
export function amountForMinutes(minutes: number, hourlyCents: Cents): Cents {
  return roundHalfUp((minutes * hourlyCents) / 60);
}

/** Aplica percentagem (bps) a um valor em cêntimos. */
export function applyBps(cents: Cents, bps: Bps): Cents {
  return roundHalfUp((cents * bps) / 10000);
}

/** Valor por minutos a uma percentagem do valor/hora. */
export function amountForMinutesPct(minutes: number, hourlyCents: Cents, bps: Bps): Cents {
  return roundHalfUp((minutes * hourlyCents * bps) / (60 * 10000));
}
