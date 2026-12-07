const IDB_NAME = 'sista_rombel_erp_db';
const IDB_STORE = 'kv_store';
const IDB_VERSION = 1;

function openIdb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const database = req.result;
        if (!database.objectStoreNames.contains(IDB_STORE)) {
          database.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function idbSet(key: string, value: unknown): Promise<void> {
  const database = await openIdb();
  if (database) {
    return new Promise((resolve) => {
      try {
        const tx = database.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(value, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`idb_fallback_${key}`, JSON.stringify(value));
    }
  } catch {
    // ignore storage quota errors
  }
}

export async function idbGet<T = unknown>(key: string): Promise<T | null> {
  const database = await openIdb();
  if (database) {
    return new Promise((resolve) => {
      try {
        const tx = database.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(key);
        req.onsuccess = () => resolve((req.result as T) ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(`idb_fallback_${key}`);
      return raw ? (JSON.parse(raw) as T) : null;
    }
  } catch {
    // ignore
  }
  return null;
}

export async function idbGetAllEntries(): Promise<Record<string, unknown>> {
  const database = await openIdb();
  if (!database) return {};
  return new Promise((resolve) => {
    try {
      const store = database.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE);
      const out: Record<string, unknown> = {};
      const cursorReq = store.openCursor();
      cursorReq.onsuccess = (ev) => {
        const cursor = (ev.target as IDBRequest<IDBCursorWithValue | null>).result;
        if (cursor) {
          out[String(cursor.key)] = cursor.value;
          cursor.continue();
        } else {
          resolve(out);
        }
      };
      cursorReq.onerror = () => resolve(out);
    } catch {
      resolve({});
    }
  });
}

export async function idbClear(): Promise<void> {
  const database = await openIdb();
  if (database) {
    await new Promise<void>((resolve) => {
      try {
        const tx = database.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }
  try {
    if (typeof localStorage !== 'undefined') {
      Object.keys(localStorage).forEach((k) => {
        if (k.startsWith('idb_fallback_')) localStorage.removeItem(k);
      });
    }
  } catch {
    // ignore
  }
}
