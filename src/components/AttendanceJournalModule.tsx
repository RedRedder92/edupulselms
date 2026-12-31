import React, { useMemo, useState } from 'react';
import { CalendarClock, Download, Pencil, Printer, Save, Trash2 } from 'lucide-react';
import { useLms } from '../context/LmsContext';
import type { AttendanceRecord, AttendanceStatus, TeachingJournal } from '../types/lms';
import { DAY_NAMES, downloadCsv, uid } from '../utils/formatters';
import { SCHOOL_CONFIG } from '../services/supabaseClient';

export const AttendanceJournalModule: React.FC = () => {
  const { store, currentUser, mutateStore } = useLms();
  const todayStr = new Date().toISOString().slice(0, 10);
  const nowDow = new Date().getDay() === 0 ? 7 : new Date().getDay();
  const nowHm = new Date().toTimeString().slice(0, 5);

  // Auto-suggest active schedule
  const suggestedSchedule = useMemo(() => {
    return (
      store.schedules.find(
        (s) => s.day_of_week === nowDow && s.start_time <= nowHm && s.end_time >= nowHm
      ) ||
      store.schedules.find((s) => s.day_of_week === nowDow) ||
      store.schedules[0]
    );
  }, [store.schedules, nowDow, nowHm]);

  const [selectedCsId, setSelectedCsId] = useState(suggestedSchedule?.class_subject_id || store.class_subjects[0]?.id || '');
  const [sessionDate, setSessionDate] = useState(todayStr);
  const [periodNumber, setPeriodNumber] = useState(suggestedSchedule?.period_number || 1);
  const [topic, setTopic] = useState('');
  const [summary, setSummary] = useState('');
  const [obstacles, setObstacles] = useState('');
  const [followUp, setFollowUp] = useState('');
  const [teacherPresent, setTeacherPresent] = useState(true);
  const [editingJournalId, setEditingJournalId] = useState<string | null>(null);
  const [msg, setMsg] = useState('');

  if (!currentUser) return null;
  const canEdit = currentUser.role === 'teacher' || currentUser.role === 'admin';

  const selectedCs = store.class_subjects.find((c) => c.id === selectedCsId);
  const enrolledStudentIds = store.class_enrollments
    .filter((e) => e.class_id === selectedCs?.class_id)
    .map((e) => e.student_id);
  const classStudents = store.profiles.filter((p) => enrolledStudentIds.includes(p.id));

  const notify = (t: string) => {
    setMsg(t);
    setTimeout(() => setMsg(''), 3000);
  };

  const getStudentStatus = (studentId: string): AttendanceStatus => {
    const rec = store.attendance.find(
      (a) => a.class_subject_id === selectedCsId && a.student_id === studentId && a.session_date === sessionDate
    );
    return rec?.status || 'Hadir';
  };

  const handleSetAttendance = async (studentId: string, status: AttendanceStatus, note?: string) => {
    const existing = store.attendance.find(
      (a) => a.class_subject_id === selectedCsId && a.student_id === studentId && a.session_date === sessionDate
    );
    const rec: AttendanceRecord = {
      id: existing?.id || uid('attd'),
      class_subject_id: selectedCsId,
      student_id: studentId,
      session_date: sessionDate,
      status,
      note: note ?? existing?.note,
      recorded_by: currentUser.id,
    };
    await mutateStore(
      'attendance',
      (prev) => (existing ? prev.map((a) => (a.id === rec.id ? rec : a)) : [...prev, rec]),
      { operation: 'upsert', payload: rec as unknown as Record<string, unknown> }
    );
  };

  const handleSaveJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || !summary.trim()) return;
    const existing = editingJournalId ? store.teaching_journals.find((j) => j.id === editingJournalId) : undefined;
    const item: TeachingJournal = {
      id: existing?.id || uid('jrn'),
      class_subject_id: selectedCsId,
      teacher_id: existing?.teacher_id || currentUser.id,
      session_date: sessionDate,
      period_number: Number(periodNumber) || 1,
      topic: topic.trim(),
      activity_summary: summary.trim(),
      obstacles: obstacles.trim(),
      follow_up: followUp.trim(),
      teacher_present: teacherPresent,
      created_at: existing?.created_at || new Date().toISOString(),
    };
    await mutateStore(
      'teaching_journals',
      (prev) => (existing ? prev.map((j) => (j.id === item.id ? item : j)) : [item, ...prev]),
      { operation: 'upsert', payload: item as unknown as Record<string, unknown> },
      { action: existing ? 'UPDATE_JOURNAL' : 'CREATE_JOURNAL', entity_id: item.id, metadata: { topic: item.topic } }
    );
    setTopic('');
    setSummary('');
    setObstacles('');
    setFollowUp('');
    setEditingJournalId(null);
    notify(existing ? 'Jurnal mengajar berhasil diperbarui.' : 'Jurnal mengajar berhasil disimpan.');
  };

  const startEditJournal = (j: TeachingJournal) => {
    setEditingJournalId(j.id);
    setSelectedCsId(j.class_subject_id);
    setSessionDate(j.session_date);
    setPeriodNumber(j.period_number);
    setTopic(j.topic);
    setSummary(j.activity_summary);
    setObstacles(j.obstacles || '');
    setFollowUp(j.follow_up || '');
    setTeacherPresent(j.teacher_present);
  };

  const handleDeleteJournal = async (j: TeachingJournal) => {
    if (!window.confirm(`Hapus jurnal mengajar "${j.topic}" (${j.session_date})?`)) return;
    await mutateStore(
      'teaching_journals',
      (prev) => prev.filter((item) => item.id !== j.id),
      { operation: 'delete', payload: { id: j.id } },
      { action: 'DELETE_JOURNAL', entity_id: j.id, metadata: { topic: j.topic } }
    );
    if (editingJournalId === j.id) setEditingJournalId(null);
    notify('Jurnal mengajar berhasil dihapus.');
  };

  const handleExportCsv = () => {
    const rows = store.teaching_journals.map((j) => {
      const cs = store.class_subjects.find((c) => c.id === j.class_subject_id);
      const cls = store.classes.find((c) => c.id === cs?.class_id);
      const sub = store.subjects.find((s) => s.id === cs?.subject_id);
      return [j.session_date, j.period_number, cls?.name || '-', sub?.name || '-', j.topic, j.activity_summary, j.obstacles || '-'];
    });
    downloadCsv('jurnal_mengajar.csv', ['Tanggal', 'Jam Ke', 'Kelas', 'Mapel', 'Topik', 'Ringkasan', 'Kendala'], rows);
  };

  return (
    <div className="space-y-6">
      {/* Print Letterhead */}
      <div className="hidden print-only border-b-2 border-black pb-3 mb-4 text-center">
        <h2 className="text-lg font-bold uppercase">{SCHOOL_CONFIG.name}</h2>
        <p className="text-xs">{SCHOOL_CONFIG.address}</p>
        <p className="text-sm font-semibold mt-1">LAPORAN ABSENSI & JURNAL MENGAJAR GURU</p>
      </div>

      {msg && <div className="no-print p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-sm font-medium">{msg}</div>}

      {/* Auto-suggested schedule & selector */}
      <div className="no-print surface-card bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-teal-700">
            <CalendarClock className="w-4 h-4" />
            <span>
              Saran Jadwal Hari Ini ({DAY_NAMES[nowDow]}):{' '}
              {suggestedSchedule ? `Jam ke-${suggestedSchedule.period_number} (${suggestedSchedule.start_time})` : 'Tidak ada jadwal aktif'}
            </span>
          </div>
          <div className="flex gap-2">
            <button onClick={handleExportCsv} className="inline-flex items-center gap-1 border px-3 py-1.5 rounded-xl text-xs font-semibold hover:bg-slate-50">
              <Download className="w-3.5 h-3.5" /> Ekspor CSV
            </button>
            <button onClick={() => window.print()} className="inline-flex items-center gap-1 bg-slate-800 text-white px-3 py-1.5 rounded-xl text-xs font-semibold">
              <Printer className="w-3.5 h-3.5" /> Cetak PDF
            </button>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <select value={selectedCsId} onChange={(e) => setSelectedCsId(e.target.value)} className="px-3 py-2 border rounded-xl text-xs">
            {store.class_subjects.map((cs) => {
              const cls = store.classes.find((c) => c.id === cs.class_id);
              const sub = store.subjects.find((s) => s.id === cs.subject_id);
              return <option key={cs.id} value={cs.id}>{cls?.name} — {sub?.name}</option>;
            })}
          </select>
          <input type="date" value={sessionDate} onChange={(e) => setSessionDate(e.target.value)} className="px-3 py-2 border rounded-xl text-xs" />
          <input type="number" min={1} max={12} value={periodNumber} onChange={(e) => setPeriodNumber(Number(e.target.value))} placeholder="Jam Pelajaran ke-" className="px-3 py-2 border rounded-xl text-xs" />
        </div>
      </div>

      {/* Attendance Table */}
      <div className="surface-card bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
        <h3 className="font-bold text-sm">Absensi Kehadiran Siswa ({sessionDate})</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b text-left text-slate-500">
                <th className="py-2">NIS</th>
                <th className="py-2">Nama Siswa</th>
                <th className="py-2">Status Kehadiran</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {classStudents
                .filter((stu) => currentUser.role !== 'student' || stu.id === currentUser.id)
                .map((stu) => {
                  const status = getStudentStatus(stu.id);
                  return (
                    <tr key={stu.id}>
                      <td className="py-2 font-mono text-slate-500">{stu.nip_nis || '-'}</td>
                      <td className="py-2 font-semibold">{stu.full_name}</td>
                      <td className="py-2">
                        {canEdit ? (
                          <div className="flex flex-wrap gap-1.5">
                            {(['Hadir', 'Sakit', 'Izin', 'Alpa'] as AttendanceStatus[]).map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => handleSetAttendance(stu.id, st)}
                                className={`px-2.5 py-1 rounded-lg font-semibold border ${
                                  status === st
                                    ? st === 'Hadir'
                                      ? 'bg-emerald-600 text-white border-emerald-600'
                                      : st === 'Alpa'
                                      ? 'bg-rose-600 text-white border-rose-600'
                                      : 'bg-amber-500 text-white border-amber-500'
                                    : 'bg-white border-slate-200 text-slate-600'
                                }`}
                              >
                                {st}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <span className="font-semibold">{status}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Teaching Journal */}
      {canEdit && (
        <form onSubmit={handleSaveJournal} className="no-print surface-card bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm">{editingJournalId ? 'Edit Jurnal Mengajar Guru' : 'Input Jurnal Mengajar Guru'}</h3>
            {editingJournalId && (
              <button
                type="button"
                onClick={() => {
                  setEditingJournalId(null);
                  setTopic('');
                  setSummary('');
                  setObstacles('');
                  setFollowUp('');
                }}
                className="text-xs text-slate-500 hover:underline"
              >
                Batal Edit
              </button>
            )}
          </div>
          <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Materi / Topik yang diajarkan" className="w-full px-3 py-2 border rounded-xl text-xs" required />
          <textarea rows={2} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Ringkasan kegiatan pembelajaran" className="w-full p-2.5 border rounded-xl text-xs" required />
          <div className="grid sm:grid-cols-2 gap-3">
            <input value={obstacles} onChange={(e) => setObstacles(e.target.value)} placeholder="Catatan kendala kelas/siswa (opsional)" className="px-3 py-2 border rounded-xl text-xs" />
            <input value={followUp} onChange={(e) => setFollowUp(e.target.value)} placeholder="Rencana tindak lanjut (opsional)" className="px-3 py-2 border rounded-xl text-xs" />
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={teacherPresent} onChange={(e) => setTeacherPresent(e.target.checked)} />
            <span>Guru hadir & mengajar sesuai jadwal</span>
          </label>
          <button type="submit" className="inline-flex items-center gap-1.5 bg-teal-600 text-white px-4 py-2 rounded-xl text-xs font-semibold">
            <Save className="w-3.5 h-3.5" /> {editingJournalId ? 'Simpan Perubahan Jurnal' : 'Simpan Jurnal Mengajar'}
          </button>
        </form>
      )}

      {/* Journal History */}
      <div className="surface-card bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
        <h3 className="font-bold text-sm">Riwayat Jurnal Mengajar</h3>
        <div className="space-y-2">
          {store.teaching_journals.map((j) => {
            const cs = store.class_subjects.find((c) => c.id === j.class_subject_id);
            const cls = store.classes.find((c) => c.id === cs?.class_id);
            const sub = store.subjects.find((s) => s.id === cs?.subject_id);
            return (
              <div key={j.id} className="surface-muted p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                  <span>{cls?.name} • {sub?.name} — {j.topic}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500 font-normal">{j.session_date} (Jam ke-{j.period_number})</span>
                    {canEdit && (
                      <>
                        <button
                          type="button"
                          onClick={() => startEditJournal(j)}
                          className="no-print p-1 text-slate-600 hover:bg-slate-200 rounded"
                          title="Edit Jurnal"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteJournal(j)}
                          className="no-print p-1 text-rose-500 hover:bg-rose-100 rounded"
                          title="Hapus Jurnal"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <p className="text-slate-700">{j.activity_summary}</p>
                {j.obstacles && <p className="text-amber-700">Kendala: {j.obstacles}</p>}
                {j.follow_up && <p className="text-teal-700">Tindak lanjut: {j.follow_up}</p>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
