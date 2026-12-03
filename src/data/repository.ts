import type { AppData, Settings, ShiftEntry, ShiftType, SupplementRule } from '@/domain/types';

/**
 * Contrato de persistência. A interface não conhece SQLite: no futuro, uma
 * implementação de sincronização (Supabase / iCloud) pode envolver esta.
 * Entradas eliminadas ficam como "tombstones" (deleted_at) para permitir sync.
 */
export interface Repository {
  load(): Promise<AppData | null>;
  upsertEntries(entries: ShiftEntry[]): Promise<void>;
  deleteEntries(ids: string[]): Promise<void>;
  upsertShiftTypes(types: ShiftType[]): Promise<void>;
  deleteShiftType(id: string): Promise<void>;
  upsertSupplements(rules: SupplementRule[]): Promise<void>;
  deleteSupplement(id: string): Promise<void>;
  saveSettings(settings: Settings): Promise<void>;
  replaceAll(data: AppData): Promise<void>;
}

/** Armazenamento chave-valor simples (localStorage na web, memória nos testes). */
export interface KVStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export class MemoryStorage implements KVStorage {
  private map = new Map<string, string>();
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) { this.map.set(k, v); }
}

/** Implementação documental (um JSON por coleção). Usada na web e nos testes. */
export class KVRepository implements Repository {
  constructor(private storage: KVStorage, private prefix = 'shiftly') {}

  private read<T>(key: string): T | null {
    const raw = this.storage.getItem(`${this.prefix}:${key}`);
    return raw ? (JSON.parse(raw) as T) : null;
  }
  private write(key: string, v: unknown) {
    this.storage.setItem(`${this.prefix}:${key}`, JSON.stringify(v));
  }
  private upsert<T extends { id: string }>(key: string, items: T[]) {
    const cur = this.read<T[]>(key) ?? [];
    const map = new Map(cur.map((x) => [x.id, x]));
    for (const it of items) map.set(it.id, it);
    this.write(key, [...map.values()]);
  }
  private remove(key: string, ids: string[]) {
    const set = new Set(ids);
    this.write(key, (this.read<{ id: string }[]>(key) ?? []).filter((x) => !set.has(x.id)));
  }

  async load(): Promise<AppData | null> {
    const settings = this.read<Settings>('settings');
    if (!settings) return null;
    return {
      settings,
      shiftTypes: this.read<ShiftType[]>('shiftTypes') ?? [],
      entries: this.read<ShiftEntry[]>('entries') ?? [],
      supplements: this.read<SupplementRule[]>('supplements') ?? [],
    };
  }
  async upsertEntries(entries: ShiftEntry[]) { this.upsert('entries', entries); }
  async deleteEntries(ids: string[]) { this.remove('entries', ids); }
  async upsertShiftTypes(types: ShiftType[]) { this.upsert('shiftTypes', types); }
  async deleteShiftType(id: string) { this.remove('shiftTypes', [id]); }
  async upsertSupplements(rules: SupplementRule[]) { this.upsert('supplements', rules); }
  async deleteSupplement(id: string) { this.remove('supplements', [id]); }
  async saveSettings(settings: Settings) { this.write('settings', settings); }
  async replaceAll(data: AppData) {
    this.write('settings', data.settings);
    this.write('shiftTypes', data.shiftTypes);
    this.write('entries', data.entries);
    this.write('supplements', data.supplements);
  }
}
