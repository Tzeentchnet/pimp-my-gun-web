// Persistent storage for user-imported custom parts (IndexedDB).
// Custom parts are stored as data URLs so they survive reloads and work offline.

import type { CustomPartRecord } from "./types";

const DB_NAME = "pmg-web";
const DB_VERSION = 1;
const STORE = "customParts";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const req = fn(t.objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
        t.oncomplete = () => db.close();
      }),
  );
}

export async function getAllCustomParts(): Promise<CustomPartRecord[]> {
  try {
    return (await tx<CustomPartRecord[]>("readonly", (s) => s.getAll())) ?? [];
  } catch {
    return [];
  }
}

export async function putCustomPart(rec: CustomPartRecord): Promise<void> {
  await tx("readwrite", (s) => s.put(rec));
}

export async function deleteCustomPart(id: string): Promise<void> {
  await tx("readwrite", (s) => s.delete(id));
}
