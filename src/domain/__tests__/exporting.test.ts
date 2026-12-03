import { defaultSettings, defaultShiftTypes, defaultSupplements } from '../defaults';
import { entriesToCSV, makeBackup, monthReportHTML, parseBackup } from '../exporting';
import { computeMonthSummary, typeMap } from '../summary';
import type { AppData } from '../types';

const data = (): AppData => ({
  shiftTypes: defaultShiftTypes(),
  supplements: defaultSupplements(),
  settings: { ...defaultSettings(), salary: { ...defaultSettings().salary, baseSalaryCents: 150000 } },
  entries: [
    { id: 'a', date: '2026-12-02', shiftTypeId: 'st_m', periods: [{ start: '08:00', end: '16:30', breakMinutes: 30 }], notes: 'Troca; "urgente"', isDemo: false, createdAt: '', updatedAt: '' },
    { id: 'b', date: '2026-12-01', shiftTypeId: 'st_n', periods: [{ start: '22:00', end: '08:00', breakMinutes: 0 }], notes: '', isDemo: false, createdAt: '', updatedAt: '' },
  ],
});

describe('backup', () => {
  test('backup → importação devolve os mesmos dados', () => {
    const d = data();
    const restored = parseBackup(JSON.stringify(makeBackup(d)));
    expect(restored.entries).toEqual(d.entries);
    expect(restored.shiftTypes).toEqual(d.shiftTypes);
    expect(restored.settings.salary.baseSalaryCents).toBe(150000);
  });

  test('rejeita ficheiros inválidos com mensagens claras', () => {
    expect(() => parseBackup('não é json')).toThrow('JSON válido');
    expect(() => parseBackup('{"a":1}')).toThrow('não é um backup do Shiftly');
    const bad = makeBackup(data());
    bad.data.entries[0].shiftTypeId = 'inexistente';
    expect(() => parseBackup(JSON.stringify(bad))).toThrow('tipo inexistente');
    const future = { ...makeBackup(data()), version: 99 };
    expect(() => parseBackup(JSON.stringify(future))).toThrow('versão mais recente');
  });
});

describe('CSV', () => {
  test('ordenado por data, separador ;, vírgula decimal e aspas escapadas', () => {
    const d = data();
    const csv = entriesToCSV(d.entries, typeMap(d.shiftTypes));
    const lines = csv.replace('﻿', '').trim().split('\r\n');
    expect(lines[0]).toBe('Data;Dia;Sigla;Turno;Início;Fim;Pausa (min);Horas;Conta como trabalho;Observações');
    expect(lines[1]).toBe('01/12/2026;Ter;N;Noite;22:00;08:00;0;10;Sim;');
    expect(lines[2]).toBe('02/12/2026;Qua;M;Manhã;08:00;16:30;30;8;Sim;"Troca; ""urgente"""');
  });

  test('filtra por intervalo de datas', () => {
    const d = data();
    const csv = entriesToCSV(d.entries, typeMap(d.shiftTypes), { from: '2026-12-02', to: '2026-12-31' });
    expect(csv.trim().split('\r\n')).toHaveLength(2);
  });
});

describe('PDF', () => {
  test('o relatório mensal contém totais e o detalhe do cálculo', () => {
    const d = data();
    const html = monthReportHTML(d, computeMonthSummary(d, 2026, 12), typeMap(d.shiftTypes));
    expect(html).toContain('Dezembro 2026');
    expect(html).toContain('18h'); // 10h + 8h
    expect(html).toContain('1 500,00 €');
    expect(html).toContain('Sem informação');
    expect(html).toContain('Valor líquido não calculado');
  });
});
