// Before DocDrop overwrites a file on your computer, it keeps a copy of the
// original here for 7 days, so a bad save can always be undone.
import { run, all, prune } from './db.js';

const STORE = 'backups';
const MAX_ITEMS = 10;
const MAX_BYTES = 100 * 1024 * 1024;
const MAX_AGE = 7 * 24 * 60 * 60 * 1000;

// Returns true if the backup was stored.
export async function addBackup(name, blob) {
  if (!blob || !blob.size || blob.size > MAX_BYTES) return false;
  try {
    await run(STORE, 'readwrite', async (store) => {
      const items = await all(store);
      prune(store, items, { max: MAX_ITEMS - 1, maxAgeMs: MAX_AGE, dateKey: 'savedAt' });
      store.put({ id: crypto.randomUUID(), name, size: blob.size, savedAt: Date.now(), blob });
    });
    return true;
  } catch (e) {
    console.warn('DocDrop: could not keep a backup', e);
    return false;
  }
}

export async function listBackups() {
  try {
    const items = await run(STORE, 'readwrite', async (store) =>
      prune(store, await all(store), { max: MAX_ITEMS, maxAgeMs: MAX_AGE, dateKey: 'savedAt' }));
    return items.map(({ id, name, size, savedAt }) => ({ id, name, size, savedAt }));
  } catch {
    return [];
  }
}

export async function getBackup(id) {
  const items = await run(STORE, 'readonly', all);
  return items.find((it) => it.id === id) || null;
}

export async function clearBackups() {
  await run(STORE, 'readwrite', (store) => store.clear());
}
