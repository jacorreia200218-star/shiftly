import * as SQLite from 'expo-sqlite';

import type { AppData, Settings, ShiftEntry, ShiftType, SupplementRule } from '@/domain/types';

import type { Repository } from './repository';

const DB_NAME = 'shiftly.db';
const SCHEMA_VERSION = 1;

/**
 * Persistência local em SQLite.
 * - shift_entries: uma linha por turno; períodos em JSON; eliminação lógica (deleted_at).
 * - shift_types / supplement_rules: definição em JSON + colunas de ordenação.
 * - kv: definições (uma linha por chave).
 * Migrações controladas por PRAGMA user_version.
 */
export class SQLiteRepository implements Repository {
  private db: SQLite.SQLiteDatabase | null = null;

  private async conn(): Promise<SQLite.SQLiteDatabase> {
    if (this.db) return this.db;
    const db = await SQLite.openDatabaseAsync(DB_NAME);
    await db.execAsync('PRAGMA journal_mode = WAL;');
    await this.migrate(db);
    this.db = db;
    return db;
  }

  private async migrate(db: SQLite.SQLiteDatabase) {
    const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    let version = row?.user_version ?? 0;
    if (version < 1) {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS shift_types (
          id TEXT PRIMARY KEY NOT NULL,
          sort INTEGER NOT NULL DEFAULT 0,
          data TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS shift_entries (
          id TEXT PRIMARY KEY NOT NULL,
          date TEXT NOT NULL,
          shift_type_id TEXT NOT NULL,
          periods TEXT NOT NULL,
          notes TEXT NOT NULL DEFAULT '',
          is_demo INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          deleted_at TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_entries_date ON shift_entries(date);
        CREATE TABLE IF NOT EXISTS supplement_rules (
          id TEXT PRIMARY KEY NOT NULL,
          sort INTEGER NOT NULL DEFAULT 0,
          data TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS kv (
          key TEXT PRIMARY KEY NOT NULL,
          value TEXT NOT NULL
        );
      `);
      version = 1;
    }
    await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  }

  async load(): Promise<AppData | null> {
    const db = await this.conn();
    const settingsRow = await db.getFirstAsync<{ value: string }>('SELECT value FROM kv WHERE key = ?', 'settings');
    if (!settingsRow) return null;
    const types = await db.getAllAsync<{ data: string }>('SELECT data FROM shift_types ORDER BY sort');
    const rules = await db.getAllAsync<{ data: string }>('SELECT data FROM supplement_rules ORDER BY sort');
    const rows = await db.getAllAsync<{
      id: string; date: string; shift_type_id: string; periods: string; notes: string;
      is_demo: number; created_at: string; updated_at: string;
    }>('SELECT * FROM shift_entries WHERE deleted_at IS NULL ORDER BY date');
    return {
      settings: JSON.parse(settingsRow.value) as Settings,
      shiftTypes: types.map((r) => JSON.parse(r.data) as ShiftType),
      supplements: rules.map((r) => JSON.parse(r.data) as SupplementRule),
      entries: rows.map((r) => ({
        id: r.id, date: r.date, shiftTypeId: r.shift_type_id, periods: JSON.parse(r.periods),
        notes: r.notes, isDemo: !!r.is_demo, createdAt: r.created_at, updatedAt: r.updated_at,
      })),
    };
  }

  private async writeEntries(db: SQLite.SQLiteDatabase, entries: ShiftEntry[]) {
    for (const e of entries) {
      await db.runAsync(
        `INSERT INTO shift_entries (id, date, shift_type_id, periods, notes, is_demo, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)
         ON CONFLICT(id) DO UPDATE SET date = excluded.date, shift_type_id = excluded.shift_type_id,
           periods = excluded.periods, notes = excluded.notes, is_demo = excluded.is_demo,
           updated_at = excluded.updated_at, deleted_at = NULL`,
        e.id, e.date, e.shiftTypeId, JSON.stringify(e.periods), e.notes, e.isDemo ? 1 : 0, e.createdAt, e.updatedAt,
      );
    }
  }

  async upsertEntries(entries: ShiftEntry[]) {
    if (!entries.length) return;
    const db = await this.conn();
    await db.withTransactionAsync(() => this.writeEntries(db, entries));
  }

  async deleteEntries(ids: string[]) {
    if (!ids.length) return;
    const db = await this.conn();
    const now = new Date().toISOString();
    await db.withTransactionAsync(async () => {
      for (const id of ids) {
        await db.runAsync('UPDATE shift_entries SET deleted_at = ?, updated_at = ? WHERE id = ?', now, now, id);
      }
    });
  }

  private async writeDocs(db: SQLite.SQLiteDatabase, table: 'shift_types' | 'supplement_rules', items: (ShiftType | SupplementRule)[]) {
    for (const it of items) {
      await db.runAsync(
        `INSERT INTO ${table} (id, sort, data, updated_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET sort = excluded.sort, data = excluded.data, updated_at = excluded.updated_at`,
        it.id, it.order, JSON.stringify(it), it.updatedAt,
      );
    }
  }

  async upsertShiftTypes(types: ShiftType[]) {
    const db = await this.conn();
    await db.withTransactionAsync(() => this.writeDocs(db, 'shift_types', types));
  }
  async deleteShiftType(id: string) {
    const db = await this.conn();
    await db.runAsync('DELETE FROM shift_types WHERE id = ?', id);
  }
  async upsertSupplements(rules: SupplementRule[]) {
    const db = await this.conn();
    await db.withTransactionAsync(() => this.writeDocs(db, 'supplement_rules', rules));
  }
  async deleteSupplement(id: string) {
    const db = await this.conn();
    await db.runAsync('DELETE FROM supplement_rules WHERE id = ?', id);
  }
  async saveSettings(settings: Settings) {
    const db = await this.conn();
    await db.runAsync(
      'INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      'settings', JSON.stringify(settings),
    );
  }

  async replaceAll(data: AppData) {
    const db = await this.conn();
    await db.withTransactionAsync(async () => {
      await db.execAsync('DELETE FROM shift_types; DELETE FROM shift_entries; DELETE FROM supplement_rules;');
      await this.writeDocs(db, 'shift_types', data.shiftTypes);
      await this.writeDocs(db, 'supplement_rules', data.supplements);
      await this.writeEntries(db, data.entries);
      await db.runAsync(
        'INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
        'settings', JSON.stringify(data.settings),
      );
    });
  }
}
