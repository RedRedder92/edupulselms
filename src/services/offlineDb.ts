import { openDB, type IDBPDatabase } from 'idb';
import type { LmsStoreData, SyncQueueItem } from '../types/lms';
import { INITIAL_SEED_DATA } from './seedData';
import { isSupabaseConfigured } from './supabaseClient';

const DB_NAME = 'edupulse-lms-db';
const DB_VERSION = 1;
const STORE_SNAPSHOT = 'snapshot';
const STORE_QUEUE = 'sync_queue';
const SNAPSHOT_KEY = isSupabaseConfigured ? 'lms_state_live_v1' : 'lms_state_demo_v1';

export const EMPTY_STORE: LmsStoreData = {
  profiles: [],
  academic_years: [],
  classes: [],
  subjects: [],
  class_subjects: [],
  class_enrollments: [],
  materials: [],
  assignments: [],
  submissions: [],
  question_bank: [],
  quizzes: [],
  quiz_attempts: [],
  schedules: [],
  attendance: [],
  teaching_journals: [],
  announcements: [],
  calendar_events: [],
  discussions: [],
  activity_logs: [],
};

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
  const fallback = isSupabaseConfigured ? EMPTY_STORE : INITIAL_SEED_DATA;
  try {
    const db = await getDb();
    const saved = await db.get(STORE_SNAPSHOT, SNAPSHOT_KEY);
    if (saved) return { ...structuredClone(fallback), ...(saved as Partial<LmsStoreData>) } as LmsStoreData;
    await db.put(STORE_SNAPSHOT, fallback, SNAPSHOT_KEY);
    return structuredClone(fallback);
  } catch {
    return structuredClone(fallback);
  }
}

export async function saveLocalStore(data: LmsStoreData): Promise<void> {
  const db = await getDb();
  await db.put(STORE_SNAPSHOT, data, SNAPSHOT_KEY);
}

export async function resetLocalStore(): Promise<LmsStoreData> {
  const fresh = structuredClone(isSupabaseConfigured ? EMPTY_STORE : INITIAL_SEED_DATA);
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
