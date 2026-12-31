import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type {
  ActivityLog,
  LmsStoreData,
  Profile,
  SyncQueueItem,
  SyncState,
  ThemePref,
  UserRole,
} from '../types/lms';
import {
  enqueueSyncItem,
  getSyncQueue,
  loadLocalStore,
  removeSyncItem,
  resetLocalStore,
  saveLocalStore,
} from '../services/offlineDb';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient';
import { uid } from '../utils/formatters';

interface LmsContextValue {
  store: LmsStoreData;
  currentUser: Profile | null;
  loading: boolean;
  syncState: SyncState;
  pendingSyncCount: number;
  isLiveSupabase: boolean;
  loginWithEmail: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  loginDemoRole: (role: UserRole) => Promise<void>;
  loginWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  updateProfile: (patch: Partial<Profile>) => Promise<void>;
  mutateStore: <K extends keyof LmsStoreData>(
    table: K,
    updater: (prev: LmsStoreData[K]) => LmsStoreData[K],
    syncRecord?: { operation: 'upsert' | 'delete'; payload: Record<string, unknown> },
    audit?: { action: string; entity_id?: string; metadata?: Record<string, unknown> }
  ) => Promise<void>;
  forceSync: () => Promise<void>;
  resetDemoData: () => Promise<void>;
}

const LmsContext = createContext<LmsContextValue | null>(null);
const SESSION_USER_KEY = 'edupulse_current_user_id';

export const LmsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [store, setStore] = useState<LmsStoreData | null>(null);
  const storeRef = useRef<LmsStoreData | null>(null);
  const [currentUser, setCurrentUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);

  const refreshQueueCount = useCallback(async () => {
    const q = await getSyncQueue();
    setPendingSyncCount(q.length);
  }, []);

  const pullFromSupabase = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase || !navigator.onLine) return;
    const base = storeRef.current;
    if (!base) return;
    const tables: (keyof LmsStoreData)[] = [
      'profiles',
      'academic_years',
      'classes',
      'subjects',
      'class_subjects',
      'class_enrollments',
      'materials',
      'assignments',
      'submissions',
      'question_bank',
      'quizzes',
      'quiz_attempts',
      'schedules',
      'attendance',
      'teaching_journals',
      'announcements',
      'calendar_events',
      'discussions',
      'activity_logs',
    ];
    setIsSyncing(true);
    try {
      const results = await Promise.all(tables.map((t) => supabase!.from(t).select('*')));
      const nextStore: LmsStoreData = { ...base };
      tables.forEach((t, idx) => {
        const res = results[idx];
        if (!res.error && Array.isArray(res.data)) {
          (nextStore as unknown as Record<string, unknown[]>)[t] = res.data;
        }
      });
      storeRef.current = nextStore;
      setStore(nextStore);
      await saveLocalStore(nextStore);
    } finally {
      setIsSyncing(false);
    }
  }, []);

  const flushSyncQueue = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase || !navigator.onLine) return;
    const queue = await getSyncQueue();
    if (queue.length > 0) {
      setIsSyncing(true);
      try {
        for (const item of queue) {
          if (item.operation === 'upsert') {
            const { error } = await supabase.from(item.table).upsert(item.payload);
            if (!error) await removeSyncItem(item.id);
          } else {
            const id = item.payload.id as string;
            const { error } = await supabase.from(item.table).delete().eq('id', id);
            if (!error) await removeSyncItem(item.id);
          }
        }
      } finally {
        setIsSyncing(false);
        await refreshQueueCount();
      }
    }
    await pullFromSupabase();
  }, [refreshQueueCount, pullFromSupabase]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void flushSyncQueue();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [flushSyncQueue]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const local = await loadLocalStore();
      if (!mounted) return;
      storeRef.current = local;
      setStore(local);
      await refreshQueueCount();

      if (isSupabaseConfigured && supabase) {
        const { data: sessionData } = await supabase.auth.getSession();
        const uidAuth = sessionData.session?.user?.id;
        if (uidAuth) {
          const { data: prof } = await supabase.from('profiles').select('*').eq('id', uidAuth).maybeSingle();
          if (prof && prof.is_active) {
            setCurrentUser(prof as Profile);
            await pullFromSupabase();
          }
        }
      } else {
        const savedUserId = localStorage.getItem(SESSION_USER_KEY);
        if (savedUserId) {
          const found = local.profiles.find((p) => p.id === savedUserId && p.is_active);
          if (found) setCurrentUser(found);
        }
      }
      if (mounted) setLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [refreshQueueCount, pullFromSupabase]);

  // Apply theme preference to documentElement
  useEffect(() => {
    const pref: ThemePref = currentUser?.theme_pref || 'light';
    document.documentElement.classList.toggle('dark-theme', pref === 'dark');
    document.documentElement.classList.toggle('compact-ui', pref === 'compact');
  }, [currentUser?.theme_pref]);

  const mutateStore = useCallback<LmsContextValue['mutateStore']>(
    async (table, updater, syncRecord, audit) => {
      const currentStore = storeRef.current;
      if (!currentStore) return;
      const updatedTable = updater(currentStore[table]);
      const nextLogs = [...currentStore.activity_logs];

      if (audit) {
        const logEntry: ActivityLog = {
          id: uid('log'),
          actor_id: currentUser?.id,
          actor_name: currentUser?.full_name || 'Sistem',
          action: audit.action,
          entity_type: table,
          entity_id: audit.entity_id,
          metadata: audit.metadata || {},
          created_at: new Date().toISOString(),
        };
        nextLogs.unshift(logEntry);
      }

      const nextStore: LmsStoreData = {
        ...currentStore,
        [table]: updatedTable,
        activity_logs: nextLogs.slice(0, 300),
      };

      storeRef.current = nextStore;
      setStore(nextStore);
      await saveLocalStore(nextStore);

      // Keep currentUser synced if profiles updated
      if (table === 'profiles' && currentUser) {
        const freshMe = (updatedTable as Profile[]).find((p) => p.id === currentUser.id);
        if (freshMe) setCurrentUser(freshMe);
      }

      if (syncRecord && isSupabaseConfigured) {
        const item: SyncQueueItem = {
          id: uid('sync'),
          table,
          operation: syncRecord.operation,
          payload: syncRecord.payload,
          created_at: new Date().toISOString(),
        };
        if (navigator.onLine && supabase) {
          setIsSyncing(true);
          try {
            const res =
              syncRecord.operation === 'upsert'
                ? await supabase.from(table).upsert(syncRecord.payload)
                : await supabase.from(table).delete().eq('id', syncRecord.payload.id as string);
            if (res.error) {
              await enqueueSyncItem(item);
            }
          } catch {
            await enqueueSyncItem(item);
          } finally {
            setIsSyncing(false);
          }
        } else {
          await enqueueSyncItem(item);
        }
        await refreshQueueCount();
      }
    },
    [currentUser, refreshQueueCount]
  );

  const loginWithEmail = async (email: string, password: string) => {
    if (!store) return { ok: false, error: 'Penyimpanan belum siap.' };
    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error || !data.user) {
          const rawMsg = error?.message || 'Login gagal.';
          if (rawMsg.toLowerCase().includes('failed to fetch')) {
            return {
              ok: false,
              error:
                'Gagal terhubung ke server Supabase (Failed to fetch). Periksa: (1) Proyek Supabase tidak sedang Paused, (2) VITE_SUPABASE_URL benar (https://xxx.supabase.co), (3) Internet/DNS/AdBlocker tidak memblokir supabase.co.',
            };
          }
          return { ok: false, error: rawMsg };
        }
        const { data: prof, error: profError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', data.user.id)
          .maybeSingle();
        if (profError) {
          await supabase.auth.signOut();
          return { ok: false, error: `Gagal memuat profil dari Supabase: ${profError.message}` };
        }
        if (!prof) {
          await supabase.auth.signOut();
          return {
            ok: false,
            error: `Profil belum ada di tabel public.profiles untuk UID ${data.user.id}. Jalankan INSERT ke public.profiles di SQL Editor Supabase.`,
          };
        }
        if (!prof.is_active) {
          await supabase.auth.signOut();
          return { ok: false, error: 'Akun Anda sedang dinonaktifkan oleh Admin.' };
        }
        setCurrentUser(prof as Profile);
        await pullFromSupabase();
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal menghubungi Supabase.';
        return {
          ok: false,
          error: `${msg} — Pastikan URL Supabase di .env.local benar (https://xxx.supabase.co) dan proyek Supabase aktif (tidak Paused).`,
        };
      }
    }

    const found = store.profiles.find((p) => p.email.toLowerCase() === email.trim().toLowerCase());
    if (!found) return { ok: false, error: 'Email tidak terdaftar.' };
    if (!found.is_active) return { ok: false, error: 'Akun Anda sedang dinonaktifkan oleh Admin.' };
    if ((found.password_demo || '123456') !== password) {
      return { ok: false, error: 'Kata sandi salah.' };
    }
    localStorage.setItem(SESSION_USER_KEY, found.id);
    setCurrentUser(found);
    await mutateStore('activity_logs', (logs) => [
      {
        id: uid('log'),
        actor_id: found.id,
        actor_name: found.full_name,
        action: 'LOGIN',
        entity_type: 'profiles',
        entity_id: found.id,
        created_at: new Date().toISOString(),
      },
      ...logs,
    ]);
    return { ok: true };
  };

  const loginDemoRole = async (role: UserRole) => {
    if (!store) return;
    const found = store.profiles.find((p) => p.role === role && p.is_active);
    if (!found) return;
    localStorage.setItem(SESSION_USER_KEY, found.id);
    setCurrentUser(found);
    await mutateStore('activity_logs', (logs) => [
      {
        id: uid('log'),
        actor_id: found.id,
        actor_name: found.full_name,
        action: 'DEMO_LOGIN',
        entity_type: 'profiles',
        entity_id: found.id,
        metadata: { role },
        created_at: new Date().toISOString(),
      },
      ...logs,
    ]);
  };

  const loginWithGoogle = async () => {
    if (!isSupabaseConfigured || !supabase) {
      return {
        ok: false,
        error: 'Google OAuth2 memerlukan konfigurasi Supabase Live (.env.local). Gunakan Login Demo atau Email lokal.',
      };
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  };

  const logout = async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem(SESSION_USER_KEY);
    setCurrentUser(null);
  };

  const updateProfile = async (patch: Partial<Profile>) => {
    if (!currentUser) return;
    const updated = { ...currentUser, ...patch };
    await mutateStore(
      'profiles',
      (list) => list.map((p) => (p.id === currentUser.id ? updated : p)),
      { operation: 'upsert', payload: updated as unknown as Record<string, unknown> },
      { action: 'UPDATE_PROFILE', entity_id: currentUser.id }
    );
    setCurrentUser(updated);
  };

  const resetDemoData = async () => {
    const fresh = await resetLocalStore();
    storeRef.current = fresh;
    setStore(fresh);
    setPendingSyncCount(0);
    if (currentUser) {
      const sameUser = fresh.profiles.find((p) => p.id === currentUser.id) || fresh.profiles[0];
      setCurrentUser(sameUser);
    }
  };

  const syncState: SyncState = !isOnline ? 'offline' : isSyncing ? 'syncing' : 'online';

  if (loading || !store) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-4 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium">Memuat EduPulse LMS (Offline-First)...</p>
        </div>
      </div>
    );
  }

  return (
    <LmsContext.Provider
      value={{
        store,
        currentUser,
        loading,
        syncState,
        pendingSyncCount,
        isLiveSupabase: isSupabaseConfigured,
        loginWithEmail,
        loginDemoRole,
        loginWithGoogle,
        logout,
        updateProfile,
        mutateStore,
        forceSync: flushSyncQueue,
        resetDemoData,
      }}
    >
      {children}
    </LmsContext.Provider>
  );
};

export function useLms() {
  const ctx = useContext(LmsContext);
  if (!ctx) throw new Error('useLms must be used inside LmsProvider');
  return ctx;
}
