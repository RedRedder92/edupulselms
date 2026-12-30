import { openDB, type IDBPDatabase } from 'idb';
import type { LmsStoreData, SyncQueueItem } from '../types/lms';
import { INITIAL_SEED_DATA } from './seedData';

const DB_NAME = 'edupulse-lms-db';
const DB_VERSION = 1;
const STORE_SNAPSHOT = 'snapshot';
const STORE_QUEUE = 'sync_queue';
const SNAPSHOT_KEY = 'lms_state_v1';

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_SNAPSHOT)) {
          db.createObjectStore(STORE_SNAPSHOT);
        }
        if (!db.objectStoreNames.contains(STORE_QUEUE)) {
          db.createObjectStore(STORE_QUEUE, { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function loadLocalStore(): Promise<LmsStoreData> {
  try {
    const db = await getDb();
    const saved = await db.get(STORE_SNAPSHOT, SNAPSHOT_KEY);
    if (saved) return saved as LmsStoreData;
    await db.put(STORE_SNAPSHOT, INITIAL_SEED_DATA, SNAPSHOT_KEY);
    return structuredClone(INITIAL_SEED_DATA);
  } catch {
    return structuredClone(INITIAL_SEED_DATA);
  }
}

export async function saveLocalStore(data: LmsStoreData): Promise<void> {
  const db = await getDb();
  await db.put(STORE_SNAPSHOT, data, SNAPSHOT_KEY);
}

export async function resetLocalStore(): Promise<LmsStoreData> {
  const fresh = structuredClone(INITIAL_SEED_DATA);
  await saveLocalStore(fresh);
  const db = await getDb();
  await db.clear(STORE_QUEUE);
  return fresh;
}

export async function enqueueSyncItem(item: SyncQueueItem): Promise<void> {
  const db = await getDb();
  await db.put(STORE_QUEUE, item);
}

export async function getSyncQueue(): Promise<SyncQueueItem[]> {
  const db = await getDb();
  return (await db.getAll(STORE_QUEUE)) as SyncQueueItem[];
}

export async function removeSyncItem(id: string): Promise<void> {
  const db = await getDb();
  await db.delete(STORE_QUEUE, id);
}
