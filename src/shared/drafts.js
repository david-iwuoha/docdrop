// Autosaved copies of unsaved work, so a crash or a closed tab loses nothing.
// One draft per open file, kept on this computer for 7 days.
import { run, all, prune } from './db.js';

const STORE = 'drafts';
const MAX_ITEMS = 5;
const MAX_BYTES = 100 * 1024 * 1024;
const MAX_AGE = 7 * 24 * 60 * 60 * 1000;

export async function saveDraft({ id, name, blob }) {
  if (!blob || !blob.size || blob.size > MAX_BYTES) return false;
  try {
    await run(STORE, 'readwrite', async (store) => {
      const others = (await all(store)).filter((d) => d.id !== id);
      prune(store, others, { max: MAX_ITEMS - 1, maxAgeMs: MAX_AGE, dateKey: 'savedAt' });
      store.put({ id, name, size: blob.size, savedAt: Date.now(), blob });
    });
    return true;
  } catch (e) {
    console.warn('DocDrop: could not autosave', e);
    return false;
  }
}

export async function listDrafts() {
  try {
    const items = await run(STORE, 'readwrite', async (store) =>
      prune(store, await all(store), { max: MAX_ITEMS, maxAgeMs: MAX_AGE, dateKey: 'savedAt' }));
    return items.map(({ id, name, size, savedAt }) => ({ id, name, size, savedAt }));
  } catch {
    return [];
  }
}

export async function getDraft(id) {
  const items = await run(STORE, 'readonly', all);
  return items.find((d) => d.id === id) || null;
}

export async function deleteDraft(id) {
  if (!id) return;
  try { await run(STORE, 'readwrite', (store) => store.delete(id)); } catch { /* not important */ }
}

export async function clearDrafts() {
  await run(STORE, 'readwrite', (store) => store.clear());
}
