// Offline IndexedDB Watch Parts Library with automatic in-memory fallback.

const DB_NAME = 'LecholZmanWatchParts';
const STORE_NAME = 'parts';
const DB_VERSION = 1;

const memoryStore = new Map();
let dbPromise = null;
let forceMemoryFallback = false;

const generateId = () => {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
};

const isIndexedDbAvailable = () => {
  if (forceMemoryFallback) return false;
  try {
    return typeof globalThis !== 'undefined' && Boolean(globalThis.indexedDB);
  } catch {
    return false;
  }
};

const openDb = () => {
  if (!isIndexedDbAvailable()) {
    forceMemoryFallback = true;
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const request = globalThis.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('category', 'category', { unique: false });
        }
      };

      request.onsuccess = (event) => {
        const db = event.target.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        forceMemoryFallback = true;
        dbPromise = null;
        resolve(null);
      };

      request.onblocked = () => {
        forceMemoryFallback = true;
        dbPromise = null;
        resolve(null);
      };
    } catch {
      forceMemoryFallback = true;
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
};

const filterAndSortRecords = (records, category) => {
  let list = Array.isArray(records) ? records.slice() : [];

  if (typeof category === 'string') {
    list = list.filter((r) => r && r.category === category);
  } else if (Array.isArray(category)) {
    list = list.filter((r) => r && category.includes(r.category));
  }

  return list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
};

/**
 * Save a watch part record to IndexedDB (or in-memory fallback).
 * Returns the saved record.
 */
export const saveWatchPart = async ({ id, name, category, dataUrl, meta = null, createdAt } = {}) => {
  const record = {
    id: id || generateId(),
    name,
    category,
    dataUrl,
    ...(meta !== null && meta !== undefined ? { meta } : {}),
    createdAt: createdAt || Date.now()
  };

  const db = await openDb();
  if (!db) {
    memoryStore.set(record.id, record);
    return record;
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(record);

      req.onsuccess = () => resolve(record);
      req.onerror = () => {
        memoryStore.set(record.id, record);
        resolve(record);
      };
      tx.onerror = () => {
        memoryStore.set(record.id, record);
        resolve(record);
      };
    } catch {
      forceMemoryFallback = true;
      memoryStore.set(record.id, record);
      resolve(record);
    }
  });
};

/**
 * List watch part records sorted newest-first.
 * `category` may be a string (exact match), an array of strings, or omitted/null (all).
 */
export const listWatchParts = async (category = null) => {
  const db = await openDb();
  if (!db) {
    return filterAndSortRecords(Array.from(memoryStore.values()), category);
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);

      let req;
      if (typeof category === 'string' && store.indexNames.contains('category')) {
        req = store.index('category').getAll(category);
      } else {
        req = store.getAll();
      }

      req.onsuccess = () => {
        resolve(filterAndSortRecords(req.result || [], category));
      };
      req.onerror = () => {
        resolve(filterAndSortRecords(Array.from(memoryStore.values()), category));
      };
      tx.onerror = () => {
        resolve(filterAndSortRecords(Array.from(memoryStore.values()), category));
      };
    } catch {
      forceMemoryFallback = true;
      resolve(filterAndSortRecords(Array.from(memoryStore.values()), category));
    }
  });
};

/**
 * Delete a watch part record by id. Resolves cleanly even if missing or on fallback.
 */
export const deleteWatchPart = async (id) => {
  if (!id) return;

  memoryStore.delete(id);

  const db = await openDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);

      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      forceMemoryFallback = true;
      resolve();
    }
  });
};
