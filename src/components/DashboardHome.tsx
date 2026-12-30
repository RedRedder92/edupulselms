import React from 'react';
import { Award, BookOpen, Calendar, CheckCircle2, ClipboardList, Clock, Megaphone, Users } from 'lucide-react';
import { useLms } from '../context/LmsContext';
import { DAY_NAMES, formatDateTime } from '../utils/formatters';
import type { NavTab } from './AppShell';

export const DashboardHome: React.FC<{ onNavigate: (tab: NavTab) => void }> = ({ onNavigate }) => {
  const { store, currentUser } = useLms();
  if (!currentUser) return null;

  const todayDow = new Date().getDay() === 0 ? 7 : new Date().getDay();
  const pinnedAnnouncements = store.announcements.filter((a) => a.is_pinned).slice(0, 2);

  // Scope class_subjects by role
  const myClassIds =
    currentUser.role === 'student'
      ? store.class_enrollments.filter((e) => e.student_id === currentUser.id).map((e) => e.class_id)
      : store.classes.map((c) => c.id);

  const myClassSubjects = store.class_subjects.filter((cs) => {
    if (currentUser.role === 'admin') return true;
    if (currentUser.role === 'teacher') return cs.teacher_id === currentUser.id;
    return myClassIds.includes(cs.class_id);
  });
  const myCsIds = new Set(myClassSubjects.map((cs) => cs.id));

  const upcomingAssignments = store.assignments.filter((a) => myCsIds.has(a.class_subject_id));
  const activeQuizzes = store.quizzes.filter((q) => myCsIds.has(q.class_subject_id));
  const todaySchedules = store.schedules.filter((s) => myCsIds.has(s.class_subject_id) && s.day_of_week === todayDow);

  const pendingToGrade = store.submissions.filter(
    (s) =>
      (s.status === 'submitted' || s.status === 'late') &&
      upcomingAssignments.some((a) => a.id === s.assignment_id)
  ).length;

  return (
    <div className="space-y-6">
      {/* Greeting Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-teal-700 to-teal-600 text-white p-6 shadow-sm">
        <h2 className="text-xl font-bold">Selamat datang, {currentUser.full_name}</h2>
        <p className="text-teal-100 text-sm mt-1">
          {currentUser.role === 'admin'
            ? 'Pantau operasional akademik, kelola kelas, pengguna, dan laporan sekolah.'
            : currentUser.role === 'teacher'
            ? `Anda mengampu ${myClassSubjects.length} mata pelajaran. Ada ${pendingToGrade} pengumpulan tugas menunggu penilaian.`
            : `Anda terdaftar di ${myClassIds.length} kelas dengan ${upcomingAssignments.length} tugas & ${activeQuizzes.length} ulangan tersedia.`}
        </p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          onClick={() => onNavigate('materials')}
          className="surface-card bg-white p-4 rounded-2xl border border-slate-200 text-left hover:border-teal-400 transition"
        >
          <div className="flex items-center justify-between text-teal-600 mb-2">
            <BookOpen className="w-5 h-5" />
            <span className="text-xs font-semibold">Materi</span>
          </div>
          <div className="text-2xl font-bold">{store.materials.filter((m) => myCsIds.has(m.class_subject_id)).length}</div>
          <div className="text-xs text-slate-500">Materi ajar tersedia</div>
        </button>

        <button
          onClick={() => onNavigate('assignments')}
          className="surface-card bg-white p-4 rounded-2xl border border-slate-200 text-left hover:border-teal-400 transition"
        >
          <div className="flex items-center justify-between text-amber-600 mb-2">
            <ClipboardList className="w-5 h-5" />
            <span className="text-xs font-semibold">Tugas</span>
          </div>
          <div className="text-2xl font-bold">{upcomingAssignments.length}</div>
          <div className="text-xs text-slate-500">
            {currentUser.role === 'teacher' ? `${pendingToGrade} perlu dinilai` : 'Tugas aktif'}
          </div>
        </button>

        <button
          onClick={() => onNavigate('quizzes')}
          className="surface-card bg-white p-4 rounded-2xl border border-slate-200 text-left hover:border-teal-400 transition"
        >
          <div className="flex items-center justify-between text-indigo-600 mb-2">
            <CheckCircle2 className="w-5 h-5" />
            <span className="text-xs font-semibold">Ulangan</span>
          </div>
          <div className="text-2xl font-bold">{activeQuizzes.length}</div>
          <div className="text-xs text-slate-500">Kuis & Ulangan online</div>
        </button>

        <button
          onClick={() => onNavigate(currentUser.role === 'admin' ? 'org' : 'gradebook')}
          className="surface-card bg-white p-4 rounded-2xl border border-slate-200 text-left hover:border-teal-400 transition"
        >
          <div className="flex items-center justify-between text-emerald-600 mb-2">
            {currentUser.role === 'admin' ? <Users className="w-5 h-5" /> : <Award className="w-5 h-5" />}
            <span className="text-xs font-semibold">{currentUser.role === 'admin' ? 'Pengguna' : 'Nilai'}</span>
          </div>
          <div className="text-2xl font-bold">
            {currentUser.role === 'admin' ? store.profiles.length : myClassSubjects.length}
          </div>
          <div className="text-xs text-slate-500">
            {currentUser.role === 'admin' ? 'Akun terdaftar' : 'Mapel diampu/diikuti'}
          </div>
        </button>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Today's Schedule */}
        <div className="surface-card bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-sm flex items-center gap-2">
              <Clock className="w-4 h-4 text-teal-600" />
              Jadwal Hari Ini ({DAY_NAMES[todayDow]})
            </h3>
            <button onClick={() => onNavigate('attendance')} className="text-xs text-teal-600 font-semibold hover:underline">
              Buka Absensi & Jurnal
            </button>
          </div>
          {todaySchedules.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">Tidak ada jadwal pelajaran terjadwal hari ini.</p>
          ) : (
            <div className="space-y-2.5">
              {todaySchedules.map((sch) => {
                const cs = store.class_subjects.find((c) => c.id === sch.class_subject_id);
                const cls = store.classes.find((c) => c.id === cs?.class_id);
                const sub = store.subjects.find((s) => s.id === cs?.subject_id);
                return (
                  <div key={sch.id} className="surface-muted flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div>
                      <div className="font-semibold text-sm">{sub?.name} — {cls?.name}</div>
                      <div className="text-xs text-slate-500">Jam ke-{sch.period_number} • Ruang {sch.room || '-'}</div>
                    </div>
                    <span className="text-xs font-mono font-semibold text-teal-700 bg-teal-50 px-2.5 py-1 rounded-lg">
                      {sch.start_time} - {sch.end_time}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Pinned Announcements & Deadlines */}
        <div className="surface-card bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-sm flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-amber-500" />
              Pengumuman Penting & Agenda
            </h3>
            <button onClick={() => onNavigate('community')} className="text-xs text-teal-600 font-semibold hover:underline">
              Lihat Semua
            </button>
          </div>
          <div className="space-y-3">
            {pinnedAnnouncements.map((ann) => (
              <div key={ann.id} className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/70">
                <div className="font-semibold text-sm text-amber-950">{ann.title}</div>
                <p className="text-xs text-amber-900/80 mt-1 line-clamp-2">{ann.body}</p>
                <div className="text-[11px] text-amber-700 mt-1">{formatDateTime(ann.created_at)}</div>
              </div>
            ))}
            {upcomingAssignments.slice(0, 2).map((asg) => (
              <div key={asg.id} className="surface-muted flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="flex items-center gap-2.5">
                  <Calendar className="w-4 h-4 text-rose-500 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold">{asg.title}</div>
                    <div className="text-[11px] text-slate-500">Tenggat: {formatDateTime(asg.due_at)}</div>
                  </div>
                </div>
                <button
                  onClick={() => onNavigate('assignments')}
                  className="text-xs text-teal-600 font-semibold hover:underline"
                >
                  Buka
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
