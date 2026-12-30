import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Building2,
  CalendarDays,
  CheckSquare,
  ClipboardList,
  Download,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Megaphone,
  RefreshCw,
  ShieldAlert,
  UserCircle,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useLms } from '../context/LmsContext';
import { SCHOOL_CONFIG } from '../services/supabaseClient';

export type NavTab =
  | 'dashboard'
  | 'org'
  | 'materials'
  | 'assignments'
  | 'quizzes'
  | 'attendance'
  | 'gradebook'
  | 'community'
  | 'audit'
  | 'profile';

interface AppShellProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ activeTab, onSelectTab, children }) => {
  const { currentUser, store, syncState, pendingSyncCount, forceSync, logout, isLiveSupabase } = useLms();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<Event | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (!currentUser) return null;

  const activeYear = store.academic_years.find((ay) => ay.is_active);
  const roleLabel =
    currentUser.role === 'admin' ? 'Admin / Kepsek' : currentUser.role === 'teacher' ? 'Guru' : 'Siswa';

  const navItems: { id: NavTab; label: string; icon: React.ReactNode; roles: string[] }[] = [
    { id: 'dashboard', label: 'Beranda', icon: <LayoutDashboard className="w-4 h-4" />, roles: ['admin', 'teacher', 'student'] },
    { id: 'org', label: 'Organisasi & Kelas', icon: <Building2 className="w-4 h-4" />, roles: ['admin', 'teacher', 'student'] },
    { id: 'materials', label: 'Materi Ajar', icon: <BookOpen className="w-4 h-4" />, roles: ['admin', 'teacher', 'student'] },
    { id: 'assignments', label: 'Tugas & Rubrik', icon: <ClipboardList className="w-4 h-4" />, roles: ['admin', 'teacher', 'student'] },
    { id: 'quizzes', label: 'Ulangan & Bank Soal', icon: <CheckSquare className="w-4 h-4" />, roles: ['admin', 'teacher', 'student'] },
    { id: 'attendance', label: 'Absensi & Jurnal', icon: <FileText className="w-4 h-4" />, roles: ['admin', 'teacher', 'student'] },
    { id: 'gradebook', label: 'Buku Nilai & Rapor', icon: <Award className="w-4 h-4" />, roles: ['admin', 'teacher', 'student'] },
    { id: 'community', label: 'Pengumuman & Kalender', icon: <Megaphone className="w-4 h-4" />, roles: ['admin', 'teacher', 'student'] },
    { id: 'audit', label: 'Audit Log', icon: <ShieldAlert className="w-4 h-4" />, roles: ['admin'] },
    { id: 'profile', label: 'Profil & Preferensi', icon: <UserCircle className="w-4 h-4" />, roles: ['admin', 'teacher', 'student'] },
  ];

  const visibleNav = navItems.filter((item) => item.roles.includes(currentUser.role));

  const syncBadge =
    syncState === 'offline' ? (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
        <WifiOff className="w-3.5 h-3.5" /> Offline - Menyimpan Lokal ({pendingSyncCount})
      </span>
    ) : syncState === 'syncing' ? (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-sky-100 text-sky-800">
        <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Menyinkronkan...
      </span>
    ) : (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
        <Wifi className="w-3.5 h-3.5" /> Online - Tersinkron
      </span>
    );

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/40 z-30 md:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed md:sticky top-0 left-0 z-40 h-screen w-64 bg-teal-900 text-white flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className="p-4 border-b border-teal-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-700 flex items-center justify-center">
              <GraduationCap className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <div className="font-bold text-sm leading-tight">EduPulse LMS</div>
              <div className="text-[11px] text-teal-200 truncate max-w-[140px]">{SCHOOL_CONFIG.name}</div>
            </div>
          </div>
          <button className="md:hidden p-1 text-teal-200" onClick={() => setSidebarOpen(false)}>
            <X className="w-5 h-5" />
          </button>
        </div>

        {activeYear && (
          <div className="mx-3 mt-3 px-3 py-2 rounded-lg bg-teal-800/70 text-xs flex items-center gap-2">
            <CalendarDays className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>
              TA {activeYear.name} • {activeYear.semester}
            </span>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {visibleNav.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  active ? 'bg-teal-600 text-white shadow-sm' : 'text-teal-100 hover:bg-teal-800/60'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-teal-800 space-y-2">
          {installPrompt && (
            <button
              onClick={() => {
                (installPrompt as unknown as { prompt: () => void }).prompt();
                setInstallPrompt(null);
              }}
              className="w-full flex items-center justify-center gap-2 bg-amber-400 text-slate-900 font-semibold py-2 rounded-xl text-xs hover:bg-amber-300 transition"
            >
              <Download className="w-3.5 h-3.5" /> Pasang Aplikasi (PWA)
            </button>
          )}
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <div className="w-8 h-8 rounded-full bg-teal-700 flex items-center justify-center text-xs font-bold uppercase">
              {currentUser.full_name.slice(0, 2)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold truncate">{currentUser.full_name}</div>
              <div className="text-[11px] text-teal-300">{roleLabel}</div>
            </div>
            <button
              onClick={logout}
              title="Keluar"
              className="p-1.5 rounded-lg hover:bg-teal-800 text-teal-200 hover:text-white"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-20 surface-card bg-white/95 backdrop-blur border-b border-slate-200 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="md:hidden p-2 rounded-lg border border-slate-200 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-base font-bold leading-tight">
                {visibleNav.find((n) => n.id === activeTab)?.label || 'Dashboard'}
              </h1>
              <p className="text-[11px] text-slate-500">
                {isLiveSupabase ? 'Supabase Cloud + IndexedDB Cache' : 'Mode Demo Offline-First (IndexedDB)'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {syncBadge}
            {pendingSyncCount > 0 && isLiveSupabase && (
              <button
                onClick={forceSync}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs"
                title="Sinkronkan sekarang"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
