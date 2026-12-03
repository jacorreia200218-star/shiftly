import { createStore, type StoreApi } from 'zustand/vanilla';

import type { Repository } from '@/data/repository';
import { addDays, daysInMonth, monthDates, parseISO, toISO, weekStart } from '@/domain/dates';
import { defaultSettings, defaultShiftTypes, defaultSupplements, mergeSettings, newId } from '@/domain/defaults';
import type { AppData, ISODate, Settings, ShiftEntry, ShiftPeriod, ShiftType, SupplementRule } from '@/domain/types';

interface UndoRecord {
  label: string;
  /** versões anteriores de entradas removidas ou alteradas */
  previous: ShiftEntry[];
  /** ids criados ou alterados por esta ação */
  touched: string[];
}

export interface AppState extends AppData {
  ready: boolean;
  error: string | null;
  lastUsedTypeId: string | null;
  undoStack: UndoRecord[];

  init(): Promise<void>;

  // Turnos
  setDayShift(date: ISODate, typeId: string): Promise<void>;
  setShiftForDates(dates: ISODate[], typeId: string): Promise<void>;
  saveEntry(entry: Omit<ShiftEntry, 'createdAt' | 'updatedAt' | 'isDemo' | 'id'> & { id?: string }): Promise<void>;
  deleteEntry(id: string): Promise<void>;
  clearDays(dates: ISODate[]): Promise<void>;
  copyDayTo(source: ISODate, targets: ISODate[]): Promise<void>;
  duplicateWeek(anyDateInWeek: ISODate): Promise<number>;
  copyMonth(from: { y: number; m: number }, to: { y: number; m: number }, mode: 'fillEmpty' | 'replace'): Promise<number>;
  undo(): Promise<string | null>;

  // Tipos de turno
  saveShiftType(t: ShiftType): Promise<void>;
  deleteShiftType(id: string): Promise<void>;
  reorderShiftTypes(ids: string[]): Promise<void>;

  // Suplementos
  saveSupplement(r: SupplementRule): Promise<void>;
  deleteSupplement(id: string): Promise<void>;

  // Definições
  updateSettings(patch: (s: Settings) => Settings): Promise<void>;

  // Dados
  loadDemoMonth(y: number, m: number): Promise<number>;
  clearDemo(): Promise<number>;
  replaceAll(data: AppData): Promise<void>;
  resetAll(): Promise<void>;
}

export type AppStore = StoreApi<AppState>;

const nowISO = () => new Date().toISOString();
const MAX_UNDO = 30;

export function createAppStore(repo: Repository): AppStore {
  return createStore<AppState>()((set, get) => {
    const fail = (e: unknown) => {
      console.warn('[shiftly] erro de persistência', e);
      set({ error: 'Não foi possível guardar os dados. Tente novamente.' });
    };

    /** Aplica alterações às entradas, regista desfazer e persiste. */
    async function changeEntries(label: string, upsert: ShiftEntry[], remove: string[], record = true) {
      const current = get().entries;
      const affectedIds = new Set([...remove, ...upsert.map((e) => e.id)]);
      const previous = current.filter((e) => affectedIds.has(e.id));
      const removeSet = new Set(remove);
      const upsertMap = new Map(upsert.map((e) => [e.id, e]));
      const next = current
        .filter((e) => !removeSet.has(e.id) && !upsertMap.has(e.id))
        .concat(upsert);
      const undoStack = record
        ? [...get().undoStack, { label, previous, touched: upsert.map((e) => e.id) }].slice(-MAX_UNDO)
        : get().undoStack;
      set({ entries: next, undoStack, error: null });
      try {
        if (remove.length) await repo.deleteEntries(remove);
        if (upsert.length) await repo.upsertEntries(upsert);
      } catch (e) {
        fail(e);
      }
    }

    function makeEntry(date: ISODate, type: ShiftType, periods?: ShiftPeriod[], notes = ''): ShiftEntry {
      const ts = nowISO();
      return {
        id: newId('se'), date, shiftTypeId: type.id,
        periods: (periods ?? type.defaultPeriods).map((p) => ({ ...p })),
        notes, isDemo: false, createdAt: ts, updatedAt: ts,
      };
    }

    function typeById(id: string) {
      return get().shiftTypes.find((t) => t.id === id);
    }

    return {
      shiftTypes: [],
      entries: [],
      supplements: [],
      settings: defaultSettings(),
      ready: false,
      error: null,
      lastUsedTypeId: null,
      undoStack: [],

      async init() {
        try {
          const data = await repo.load();
          if (data) {
            set({
              ...data,
              settings: mergeSettings(data.settings),
              shiftTypes: [...data.shiftTypes].sort((a, b) => a.order - b.order),
              supplements: [...data.supplements].sort((a, b) => a.order - b.order),
              ready: true,
            });
          } else {
            const fresh: AppData = {
              shiftTypes: defaultShiftTypes(), supplements: defaultSupplements(), entries: [], settings: defaultSettings(),
            };
            await repo.replaceAll(fresh);
            set({ ...fresh, ready: true });
          }
        } catch (e) {
          console.warn('[shiftly] erro ao carregar', e);
          set({ ready: true, error: 'Não foi possível abrir a base de dados.' });
        }
      },

      async setDayShift(date, typeId) {
        await get().setShiftForDates([date], typeId);
      },

      async setShiftForDates(dates, typeId) {
        const type = typeById(typeId);
        if (!type || dates.length === 0) return;
        const set_ = new Set(dates);
        const remove = get().entries.filter((e) => set_.has(e.date)).map((e) => e.id);
        const upsert = dates.map((d) => makeEntry(d, type));
        await changeEntries(dates.length > 1 ? `Aplicar ${type.abbreviation} a ${dates.length} dias` : `Turno ${type.abbreviation}`, upsert, remove);
        set({ lastUsedTypeId: typeId });
      },

      async saveEntry(input) {
        const existing = input.id ? get().entries.find((e) => e.id === input.id) : undefined;
        const ts = nowISO();
        const entry: ShiftEntry = existing
          ? { ...existing, ...input, id: existing.id, updatedAt: ts }
          : { ...input, id: newId('se'), isDemo: false, createdAt: ts, updatedAt: ts };
        await changeEntries(existing ? 'Editar turno' : 'Adicionar turno', [entry], []);
        set({ lastUsedTypeId: entry.shiftTypeId });
      },

      async deleteEntry(id) {
        await changeEntries('Eliminar turno', [], [id]);
      },

      async clearDays(dates) {
        const s = new Set(dates);
        const ids = get().entries.filter((e) => s.has(e.date)).map((e) => e.id);
        if (ids.length) await changeEntries('Limpar dias', [], ids);
      },

      async copyDayTo(source, targets) {
        const src = get().entries.filter((e) => e.date === source);
        const tset = new Set(targets.filter((t) => t !== source));
        if (tset.size === 0) return;
        const remove = get().entries.filter((e) => tset.has(e.date)).map((e) => e.id);
        const ts = nowISO();
        const upsert = [...tset].flatMap((d) => src.map((e) => ({
          ...e, id: newId('se'), date: d, periods: e.periods.map((p) => ({ ...p })), isDemo: false, createdAt: ts, updatedAt: ts,
        })));
        await changeEntries(`Copiar dia para ${tset.size} dia${tset.size > 1 ? 's' : ''}`, upsert, remove);
      },

      async duplicateWeek(anyDate) {
        const start = weekStart(anyDate);
        const ts = nowISO();
        const upsert: ShiftEntry[] = [];
        const remove: string[] = [];
        for (let i = 0; i < 7; i++) {
          const src = addDays(start, i);
          const dst = addDays(start, i + 7);
          const srcEntries = get().entries.filter((e) => e.date === src);
          if (srcEntries.length === 0) continue;
          remove.push(...get().entries.filter((e) => e.date === dst).map((e) => e.id));
          upsert.push(...srcEntries.map((e) => ({ ...e, id: newId('se'), date: dst, periods: e.periods.map((p) => ({ ...p })), isDemo: false, createdAt: ts, updatedAt: ts })));
        }
        if (upsert.length) await changeEntries('Duplicar semana', upsert, remove);
        return upsert.length;
      },

      async copyMonth(from, to, mode) {
        const ts = nowISO();
        const upsert: ShiftEntry[] = [];
        const remove: string[] = [];
        const nTo = daysInMonth(to.y, to.m);
        for (const src of monthDates(from.y, from.m)) {
          const { d } = parseISO(src);
          if (d > nTo) continue;
          const dst = toISO(to.y, to.m, d);
          const srcEntries = get().entries.filter((e) => e.date === src);
          if (srcEntries.length === 0) continue;
          const dstEntries = get().entries.filter((e) => e.date === dst);
          if (dstEntries.length > 0) {
            if (mode === 'fillEmpty') continue;
            remove.push(...dstEntries.map((e) => e.id));
          }
          upsert.push(...srcEntries.map((e) => ({ ...e, id: newId('se'), date: dst, periods: e.periods.map((p) => ({ ...p })), isDemo: false, createdAt: ts, updatedAt: ts })));
        }
        if (upsert.length) await changeEntries('Copiar escala do mês', upsert, remove);
        return upsert.length;
      },

      async undo() {
        const stack = get().undoStack;
        const rec = stack[stack.length - 1];
        if (!rec) return null;
        set({ undoStack: stack.slice(0, -1) });
        await changeEntries('', rec.previous, rec.touched.filter((id) => !rec.previous.some((p) => p.id === id)), false);
        return rec.label;
      },

      async saveShiftType(t) {
        const updated = { ...t, updatedAt: nowISO() };
        const list = get().shiftTypes;
        const exists = list.some((x) => x.id === t.id);
        set({ shiftTypes: exists ? list.map((x) => (x.id === t.id ? updated : x)) : [...list, updated] });
        try { await repo.upsertShiftTypes([updated]); } catch (e) { fail(e); }
      },

      async deleteShiftType(id) {
        // Se existirem turnos com este tipo, arquiva em vez de eliminar (não perder histórico).
        const used = get().entries.some((e) => e.shiftTypeId === id);
        if (used) {
          const t = typeById(id);
          if (t) await get().saveShiftType({ ...t, archived: true });
          return;
        }
        set({ shiftTypes: get().shiftTypes.filter((t) => t.id !== id) });
        try { await repo.deleteShiftType(id); } catch (e) { fail(e); }
      },

      async reorderShiftTypes(ids) {
        const ts = nowISO();
        const list = get().shiftTypes.map((t) => ({ ...t, order: ids.indexOf(t.id) === -1 ? 999 : ids.indexOf(t.id), updatedAt: ts }));
        list.sort((a, b) => a.order - b.order);
        set({ shiftTypes: list });
        try { await repo.upsertShiftTypes(list); } catch (e) { fail(e); }
      },

      async saveSupplement(r) {
        const updated = { ...r, updatedAt: nowISO() };
        const list = get().supplements;
        const exists = list.some((x) => x.id === r.id);
        set({ supplements: exists ? list.map((x) => (x.id === r.id ? updated : x)) : [...list, updated] });
        try { await repo.upsertSupplements([updated]); } catch (e) { fail(e); }
      },

      async deleteSupplement(id) {
        set({ supplements: get().supplements.filter((r) => r.id !== id) });
        try { await repo.deleteSupplement(id); } catch (e) { fail(e); }
      },

      async updateSettings(patch) {
        const next = patch(get().settings);
        set({ settings: next });
        try { await repo.saveSettings(next); } catch (e) { fail(e); }
      },

      async loadDemoMonth(y, m) {
        // Escala de exemplo, marcada como demonstração e removível.
        const pattern = ['st_m', 'st_m', 'st_t', 'st_t', 'st_n', 'st_f', 'st_f', 'st_mt', 'st_m', 'st_t', 'st_f'];
        const ts = nowISO();
        const occupied = new Set(get().entries.map((e) => e.date));
        const upsert: ShiftEntry[] = [];
        monthDates(y, m).forEach((date, i) => {
          if (occupied.has(date)) return;
          const t = typeById(pattern[i % pattern.length]);
          if (!t) return;
          upsert.push({ ...makeEntry(date, t), isDemo: true, createdAt: ts, updatedAt: ts, notes: '' });
        });
        if (upsert.length) await changeEntries('Dados de exemplo', upsert, []);
        return upsert.length;
      },

      async clearDemo() {
        const ids = get().entries.filter((e) => e.isDemo).map((e) => e.id);
        if (ids.length) await changeEntries('Remover exemplo', [], ids);
        return ids.length;
      },

      async replaceAll(data) {
        const clean: AppData = {
          ...data,
          settings: mergeSettings(data.settings),
          shiftTypes: [...data.shiftTypes].sort((a, b) => a.order - b.order),
          supplements: [...data.supplements].sort((a, b) => a.order - b.order),
        };
        await repo.replaceAll(clean);
        set({ ...clean, undoStack: [], error: null });
      },

      async resetAll() {
        await get().replaceAll({
          shiftTypes: defaultShiftTypes(), supplements: defaultSupplements(), entries: [], settings: defaultSettings(),
        });
      },
    };
  });
}
