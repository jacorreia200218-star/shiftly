import { KVRepository, MemoryStorage, type KVStorage } from './repository';

/** Web (pré-visualização): localStorage. A app iOS usa SQLite. */
export function createRepository() {
  const storage: KVStorage = typeof localStorage !== 'undefined' ? localStorage : new MemoryStorage();
  return new KVRepository(storage);
}
