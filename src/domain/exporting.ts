import { formatDate, formatHoursDecimal, formatMinutes, formatMonthYear, isoWeekday, monthDates, WEEKDAYS_SHORT_PT } from './dates';
import { defaultSettings } from './defaults';
import { entryNetMinutes, groupByDate } from './hours';
import { formatMoney } from './money';
import type { MonthlySummary } from './summary';
import type { AppData, ShiftEntry, ShiftType } from './types';

export const BACKUP_FORMAT = 'shiftly-backup';
export const BACKUP_VERSION = 1;

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  data: AppData;
}

export function makeBackup(data: AppData, now = new Date()): BackupFile {
  return {
    format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: now.toISOString(),
    data: { shiftTypes: data.shiftTypes, entries: data.entries, supplements: data.supplements, settings: data.settings },
  };
}

/** Valida um ficheiro de backup. Lança Error com mensagem em português se inválido. */
export function parseBackup(text: string): AppData {
  let json: unknown;
  try { json = JSON.parse(text); } catch { throw new Error('O ficheiro não é um JSON válido.'); }
  const b = json as Partial<BackupFile>;
  if (!b || b.format !== BACKUP_FORMAT || !b.data) throw new Error('Este ficheiro não é um backup do Shiftly.');
  if ((b.version ?? 0) > BACKUP_VERSION) throw new Error('Backup criado por uma versão mais recente da aplicação.');
  const d = b.data;
  if (!Array.isArray(d.shiftTypes) || !Array.isArray(d.entries) || !Array.isArray(d.supplements) || typeof d.settings !== 'object') {
    throw new Error('O backup está incompleto ou corrompido.');
  }
  const typeIds = new Set(d.shiftTypes.map((t) => t.id));
  for (const e of d.entries) {
    if (typeof e.id !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(e.date) || !Array.isArray(e.periods)) {
      throw new Error('O backup contém turnos inválidos.');
    }
    if (!typeIds.has(e.shiftTypeId)) throw new Error('O backup contém turnos com um tipo inexistente.');
  }
  return {
    shiftTypes: d.shiftTypes.map((t) => ({ ...t, isNight: t.isNight ?? false, archived: t.archived ?? false })),
    entries: d.entries.map((e) => ({ ...e, notes: e.notes ?? '', isDemo: e.isDemo ?? false })),
    supplements: d.supplements,
    settings: { ...defaultSettings(), ...d.settings },
  };
}

function csvCell(v: string): string {
  return /[;"\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/** CSV (separador ';' e vírgula decimal, compatível com Excel em português). */
export function entriesToCSV(entries: ShiftEntry[], types: Map<string, ShiftType>, range?: { from: string; to: string }): string {
  const header = ['Data', 'Dia', 'Sigla', 'Turno', 'Início', 'Fim', 'Pausa (min)', 'Horas', 'Conta como trabalho', 'Observações'];
  const rows = [...entries]
    .filter((e) => !range || (e.date >= range.from && e.date <= range.to))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.periods[0]?.start ?? '').localeCompare(b.periods[0]?.start ?? ''))
    .map((e) => {
      const t = types.get(e.shiftTypeId);
      const mins = entryNetMinutes(e);
      return [
        formatDate(e.date), WEEKDAYS_SHORT_PT[isoWeekday(e.date) - 1], t?.abbreviation ?? '', t?.name ?? '',
        e.periods.map((p) => p.start).join(' / '), e.periods.map((p) => p.end).join(' / '),
        String(e.periods.reduce((s, p) => s + p.breakMinutes, 0)),
        formatHoursDecimal(mins, 2) || '0', t?.countsAsWork ? 'Sim' : 'Não', e.notes,
      ].map(csvCell).join(';');
    });
  return '﻿' + [header.join(';'), ...rows].join('\r\n') + '\r\n';
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** HTML do resumo mensal, para gerar o PDF. */
export function monthReportHTML(data: AppData, s: MonthlySummary, types: Map<string, ShiftType>): string {
  const byDate = groupByDate(data.entries);
  const { profile } = data.settings;
  const sal = s.salary;
  const h = s.hours;
  const rows = monthDates(s.year, s.month).map((d) => {
    const list = byDate.get(d) ?? [];
    const wd = WEEKDAYS_SHORT_PT[isoWeekday(d) - 1];
    if (!list.length) return `<tr class="muted"><td>${formatDate(d)}</td><td>${wd}</td><td colspan="3">Sem informação</td></tr>`;
    return list.map((e) => {
      const t = types.get(e.shiftTypeId);
      const times = e.periods.map((p) => `${p.start}–${p.end}`).join(', ');
      return `<tr><td>${formatDate(d)}</td><td>${wd}</td><td><span class="badge" style="background:${t?.color ?? '#999'}">${esc(t?.abbreviation ?? '?')}</span> ${esc(t?.name ?? '')}</td><td>${times || '—'}</td><td class="num">${formatMinutes(entryNetMinutes(e))}</td></tr>`;
    }).join('');
  }).join('');
  const line = (label: string, amount: number, expl: string, neg = false) =>
    `<tr><td>${esc(label)}<div class="expl">${esc(expl)}</div></td><td class="num">${neg ? '−' : ''}${formatMoney(amount)}</td></tr>`;
  const counts = Object.entries(h.countsByType).map(([id, n]) => `${n} ${esc(types.get(id)?.name.toLowerCase() ?? '')}`).join(' · ');

  return `<!DOCTYPE html><html lang="pt-PT"><head><meta charset="utf-8"><style>
    body{font-family:-apple-system,'SF Pro Text',Helvetica,Arial,sans-serif;color:#1c1c1e;padding:28px;font-size:12px}
    h1{font-size:24px;margin:0} h2{font-size:15px;margin:22px 0 8px}
    .sub{color:#6b6b70;margin-top:4px} .grid{display:flex;gap:10px;margin-top:16px}
    .card{flex:1;background:#f2f2f7;border-radius:12px;padding:10px 12px} .card b{display:block;font-size:17px;margin-top:2px}
    table{width:100%;border-collapse:collapse} td,th{padding:5px 6px;border-bottom:1px solid #e5e5ea;text-align:left;vertical-align:top}
    .num{text-align:right;white-space:nowrap} .muted td{color:#a1a1a6} .expl{color:#8e8e93;font-size:10px}
    .badge{display:inline-block;min-width:18px;padding:1px 5px;border-radius:6px;color:#fff;font-weight:700;font-size:10px;text-align:center}
    .total td{font-weight:700;font-size:14px} .note{color:#8e8e93;font-size:10px;margin-top:10px}
  </style></head><body>
    <h1>Shiftly · ${formatMonthYear(s.year, s.month)}</h1>
    <div class="sub">${esc([profile.name, profile.profession, profile.institution].filter(Boolean).join(' · '))}</div>
    <div class="grid">
      <div class="card">Horas trabalhadas<b>${formatMinutes(h.workedMinutes)}${h.referenceMinutes ? ` / ${formatMinutes(h.referenceMinutes)}` : ''}</b></div>
      <div class="card">Dias trabalhados<b>${h.workedDays}</b></div>
      <div class="card">Folgas<b>${h.categoryDays.off}</b></div>
      <div class="card">Rendimento bruto estimado<b>${formatMoney(sal.grossCents)}</b></div>
    </div>
    <div class="sub" style="margin-top:10px">${counts}</div>
    <h2>Estimativa de rendimentos</h2>
    <table>
      ${line(sal.base.label, sal.base.amountCents, sal.base.explanation)}
      ${sal.supplements.map((l) => line(l.label, l.amountCents, l.explanation)).join('')}
      ${sal.overtime ? line(sal.overtime.label, sal.overtime.amountCents, sal.overtime.explanation) : ''}
      ${line(sal.meal.label, sal.meal.amountCents, sal.meal.explanation)}
      ${sal.allowances.map((l) => line(l.label, l.amountCents, l.explanation)).join('')}
      <tr class="total"><td>Total bruto estimado</td><td class="num">${formatMoney(sal.grossCents)}</td></tr>
      ${sal.deductions.map((l) => line(l.label, l.amountCents, l.explanation, true)).join('')}
      ${sal.netCents !== null ? `<tr class="total"><td>Líquido estimado</td><td class="num">${formatMoney(sal.netCents)}</td></tr>` : ''}
    </table>
    <div class="note">Estimativa calculada com base nas regras configuradas pela utilizadora. ${sal.netCents === null ? 'Valor líquido não calculado (sem descontos configurados).' : ''}</div>
    <h2>Turnos</h2>
    <table><tr><th>Data</th><th>Dia</th><th>Turno</th><th>Horário</th><th class="num">Horas</th></tr>${rows}</table>
    <div class="note">Gerado em ${formatDate(new Date().toISOString().slice(0, 10))} pelo Shiftly.</div>
  </body></html>`;
}
