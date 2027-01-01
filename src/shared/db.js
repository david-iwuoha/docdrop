// One small IndexedDB database inside the extension, kept only on this computer.
// Version 2 added "backups"; version 3 adds "drafts" (autosaved unsaved work).
const DB_NAME = 'docdrop';
const VERSION = 3;
const STORES = ['recent', 'backups', 'drafts'];

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      for (const name of STORES) {
        if (!req.result.objectStoreNames.contains(name)) req.result.createObjectStore(name, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// Runs fn(store) in one transaction and resolves with what fn returned.
export function run(storeName, mode, fn) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        let result;
        Promise.resolve(fn(store)).then((r) => (result = r));
        tx.oncomplete = () => { db.close(); resolve(result); };
        tx.onerror = () => { db.close(); reject(tx.error); };
        tx.onabort = () => { db.close(); reject(tx.error || new Error('Storage was interrupted.')); };
      })
  );
}

export function all(store) {
  return new Promise((resolve, reject) => {
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

// Keeps the newest `max` items that are younger than `maxAgeMs`; deletes the rest.
export function prune(store, items, { max, maxAgeMs, now = Date.now(), dateKey }) {
  const keep = [];
  for (const it of [...items].sort((a, b) => b[dateKey] - a[dateKey])) {
    if (now - it[dateKey] > maxAgeMs || keep.length >= max) store.delete(it.id);
    else keep.push(it);
  }
  return keep;
}
