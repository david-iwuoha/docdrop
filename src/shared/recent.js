// Recently opened files, kept only on this computer (IndexedDB inside the extension).
// Entries older than 30 days are removed, and the list can be switched off.
import { run, all, prune } from './db.js';

const STORE = 'recent';
const MAX_ITEMS = 8;
const MAX_BYTES = 30 * 1024 * 1024;
const MAX_AGE = 30 * 24 * 60 * 60 * 1000;

export async function recentEnabled() {
  try {
    const { rememberRecent } = await chrome.storage.local.get('rememberRecent');
    return rememberRecent !== false;
  } catch {
    return true;
  }
}

export async function setRecentEnabled(on) {
  await chrome.storage.local.set({ rememberRecent: !!on });
  if (!on) await clearRecent();
}

export async function addRecent(name, blob) {
  if (!blob || blob.size > MAX_BYTES || !(await recentEnabled())) return;
  try {
    await run(STORE, 'readwrite', async (store) => {
      const items = (await all(store)).filter((it) => {
        const same = it.name === name && it.size === blob.size;
        if (same) store.delete(it.id);
        return !same;
      });
      prune(store, items, { max: MAX_ITEMS - 1, maxAgeMs: MAX_AGE, dateKey: 'openedAt' });
      store.put({ id: crypto.randomUUID(), name, size: blob.size, openedAt: Date.now(), blob });
    });
  } catch (e) {
    console.warn('DocDrop: could not save recent file', e);
  }
}

export async function listRecent() {
  try {
    const items = await run(STORE, 'readwrite', async (store) =>
      prune(store, await all(store), { max: MAX_ITEMS, maxAgeMs: MAX_AGE, dateKey: 'openedAt' }));
    return items.map(({ id, name, size, openedAt }) => ({ id, name, size, openedAt }));
  } catch {
    return [];
  }
}

export async function getRecent(id) {
  const items = await run(STORE, 'readonly', all);
  return items.find((it) => it.id === id) || null;
}

export async function touchRecent(id) {
  try {
    await run(STORE, 'readwrite', async (store) => {
      const it = (await all(store)).find((x) => x.id === id);
      if (it) store.put({ ...it, openedAt: Date.now() });
    });
  } catch { /* not important */ }
}

export async function clearRecent() {
  await run(STORE, 'readwrite', (store) => store.clear());
}
