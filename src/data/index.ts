import type { Repository } from './repository';
import { SQLiteRepository } from './sqliteRepository';

/** iOS / Android: SQLite. */
export function createRepository(): Repository {
  return new SQLiteRepository();
}
