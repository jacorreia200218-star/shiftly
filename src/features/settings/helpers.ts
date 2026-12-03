import { formatMoney, formatPercent, moneyToInput, parseMoney, parsePercent, percentToInput } from '@/domain/money';
import type { Settings, SupplementRule } from '@/domain/types';
import { actions } from '@/state';

export const update = (fn: (s: Settings) => Settings) => actions().updateSettings(fn);

export const moneyField = { format: moneyToInput, parse: parseMoney };
export const percentField = { format: percentToInput, parse: parsePercent };

export function parseDecimal(s: string): number | null {
  const v = s.replace(/\s/g, '').replace(',', '.');
  if (v === '') return 0;
  if (!/^\d+(\.\d{0,2})?$/.test(v)) return null;
  return Number(v);
}
export const decimalField = {
  format: (v: number) => (v ? String(v).replace('.', ',') : ''),
  parse: parseDecimal,
};
export const intField = {
  format: (v: number) => (v ? String(v) : ''),
  parse: (s: string) => (s.trim() === '' ? 0 : /^\d+$/.test(s.trim()) ? Number(s.trim()) : null),
};

export function describeRule(r: SupplementRule): string {
  const v = r.calculationType === 'percentage' ? formatPercent(r.value) : formatMoney(r.value);
  if (r.calculationType === 'rate') return `${v}/hora${r.kind === 'overtime' ? ' extra' : ''}${r.startTime && r.endTime && r.kind !== 'overtime' ? ` · ${r.startTime}–${r.endTime}` : ''}`;
  const unit = r.kind === 'overtime' ? ' por hora extra' : r.application === 'perHour' ? (r.calculationType === 'percentage' ? ' do valor/hora' : '/hora') : ' por turno';
  const win = r.startTime && r.endTime && r.kind !== 'overtime' ? ` · ${r.startTime}–${r.endTime}` : '';
  return `${v}${unit}${win}`;
}

