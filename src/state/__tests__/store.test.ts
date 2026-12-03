import { KVRepository, MemoryStorage } from '@/data/repository';
import { computeMonthSummary } from '@/domain/summary';

import { createAppStore } from '../store';

async function fresh(storage = new MemoryStorage()) {
  const store = createAppStore(new KVRepository(storage));
  await store.getState().init();
  return { store, storage };
}

describe('estado e persistência', () => {
  test('primeira abertura cria tipos e definições por omissão', async () => {
    const { store } = await fresh();
    const s = store.getState();
    expect(s.ready).toBe(true);
    expect(s.shiftTypes.map((t) => t.abbreviation)).toEqual(['M', 'T', 'M+T', 'N', 'T+N', 'N+M', 'F', 'FER', 'BH', 'OUT']);
    expect(s.entries).toHaveLength(0);
  });

  test('os dados persistem após reiniciar a aplicação', async () => {
    const { store, storage } = await fresh();
    await store.getState().setDayShift('2026-12-03', 'st_m');
    await store.getState().updateSettings((x) => ({ ...x, salary: { ...x.salary, baseSalaryCents: 123400 } }));
    const { store: reopened } = await fresh(storage);
    expect(reopened.getState().entries.map((e) => [e.date, e.shiftTypeId])).toEqual([['2026-12-03', 'st_m']]);
    expect(reopened.getState().settings.salary.baseSalaryCents).toBe(123400);
  });

  test('definir turno num dia substitui o anterior (sem duplicar)', async () => {
    const { store } = await fresh();
    await store.getState().setDayShift('2026-12-03', 'st_m');
    await store.getState().setDayShift('2026-12-03', 'st_t');
    const e = store.getState().entries;
    expect(e).toHaveLength(1);
    expect(e[0].shiftTypeId).toBe('st_t');
  });

  test('o resumo é atualizado imediatamente após criar, alterar e eliminar', async () => {
    const { store } = await fresh();
    const sum = () => computeMonthSummary(store.getState(), 2026, 12).hours.workedMinutes;
    await store.getState().setDayShift('2026-12-03', 'st_m');
    expect(sum()).toBe(480);
    const id = store.getState().entries[0].id;
    await store.getState().saveEntry({ id, date: '2026-12-03', shiftTypeId: 'st_m', periods: [{ start: '08:00', end: '14:00', breakMinutes: 0 }], notes: 'saída antecipada' });
    expect(sum()).toBe(360);
    await store.getState().deleteEntry(id);
    expect(sum()).toBe(0);
  });

  test('desfazer repõe o estado anterior (criação, edição, eliminação)', async () => {
    const { store } = await fresh();
    await store.getState().setDayShift('2026-12-03', 'st_m');
    await store.getState().setDayShift('2026-12-03', 'st_n');
    await store.getState().undo();
    expect(store.getState().entries.map((e) => e.shiftTypeId)).toEqual(['st_m']);
    const id = store.getState().entries[0].id;
    await store.getState().deleteEntry(id);
    expect(store.getState().entries).toHaveLength(0);
    await store.getState().undo();
    expect(store.getState().entries.map((e) => e.id)).toEqual([id]);
    await store.getState().undo();
    expect(store.getState().entries).toHaveLength(0);
  });

  test('aplicar a vários dias, duplicar semana e copiar mês', async () => {
    const { store } = await fresh();
    await store.getState().setShiftForDates(['2026-11-30', '2026-12-01', '2026-12-02'], 'st_m'); // seg, ter, qua
    expect(store.getState().entries).toHaveLength(3);
    const n = await store.getState().duplicateWeek('2026-12-02');
    expect(n).toBe(3);
    expect(store.getState().entries.filter((e) => e.date >= '2026-12-07').map((e) => e.date).sort()).toEqual(['2026-12-07', '2026-12-08', '2026-12-09']);
    // copiar dezembro para janeiro, só dias vazios
    await store.getState().setDayShift('2027-01-01', 'st_f');
    const copied = await store.getState().copyMonth({ y: 2026, m: 12 }, { y: 2027, m: 1 }, 'fillEmpty');
    expect(copied).toBe(4); // 1, 2, 7, 8, 9 → 1 já ocupado
    expect(store.getState().entries.find((e) => e.date === '2027-01-01')?.shiftTypeId).toBe('st_f');
  });

  test('a mudança de mês não perde dados', async () => {
    const { store } = await fresh();
    await store.getState().setDayShift('2026-11-15', 'st_m');
    await store.getState().setDayShift('2026-12-15', 'st_t');
    const s = store.getState();
    expect(computeMonthSummary(s, 2026, 11).hours.workedMinutes).toBe(480);
    expect(computeMonthSummary(s, 2026, 12).hours.workedMinutes).toBe(480);
  });

  test('eliminar tipo em uso arquiva-o em vez de apagar histórico', async () => {
    const { store } = await fresh();
    await store.getState().setDayShift('2026-12-03', 'st_bh');
    await store.getState().deleteShiftType('st_bh');
    expect(store.getState().shiftTypes.find((t) => t.id === 'st_bh')?.archived).toBe(true);
    await store.getState().deleteShiftType('st_out');
    expect(store.getState().shiftTypes.find((t) => t.id === 'st_out')).toBeUndefined();
  });

  test('dados de exemplo podem ser removidos sem afetar dados reais', async () => {
    const { store } = await fresh();
    await store.getState().setDayShift('2026-12-03', 'st_m');
    const added = await store.getState().loadDemoMonth(2026, 12);
    expect(added).toBe(30);
    expect(await store.getState().clearDemo()).toBe(30);
    expect(store.getState().entries).toHaveLength(1);
  });
});
