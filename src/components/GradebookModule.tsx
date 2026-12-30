import React, { useState } from 'react';
import { AlertCircle, BarChart3, Download, Printer } from 'lucide-react';
import { useLms } from '../context/LmsContext';
import { downloadCsv } from '../utils/formatters';
import { SCHOOL_CONFIG } from '../services/supabaseClient';

export const GradebookModule: React.FC = () => {
  const { store, currentUser } = useLms();
  const [selectedCsId, setSelectedCsId] = useState(store.class_subjects[0]?.id || '');

  if (!currentUser) return null;

  const cs = store.class_subjects.find((c) => c.id === selectedCsId) || store.class_subjects[0];
  const cls = store.classes.find((c) => c.id === cs?.class_id);
  const sub = store.subjects.find((s) => s.id === cs?.subject_id);
  const kkm = sub?.kkm || 75;

  const enrolledIds = store.class_enrollments.filter((e) => e.class_id === cs?.class_id).map((e) => e.student_id);
  const students = store.profiles.filter(
    (p) => enrolledIds.includes(p.id) && (currentUser.role !== 'student' || p.id === currentUser.id)
  );

  const csAssignments = store.assignments.filter((a) => a.class_subject_id === cs?.id);
  const csQuizzes = store.quizzes.filter((q) => q.class_subject_id === cs?.id);

  const rows = students.map((stu) => {
    // Assignment average
    const stuSubs = store.submissions.filter(
      (s) => s.student_id === stu.id && csAssignments.some((a) => a.id === s.assignment_id) && s.score !== undefined
    );
    const avgAssignment =
      stuSubs.length > 0 ? stuSubs.reduce((acc, s) => acc + Number(s.score || 0), 0) / stuSubs.length : 0;

    // Quiz average
    const stuQuizAtts = store.quiz_attempts.filter(
      (att) => att.student_id === stu.id && csQuizzes.some((q) => q.id === att.quiz_id) && (att.status === 'submitted' || att.status === 'graded')
    );
    const avgQuiz =
      stuQuizAtts.length > 0 ? stuQuizAtts.reduce((acc, a) => acc + Number(a.total_score || 0), 0) / stuQuizAtts.length : 0;

    // Attendance %
    const attRecs = store.attendance.filter((a) => a.class_subject_id === cs?.id && a.student_id === stu.id);
    const presentCount = attRecs.filter((a) => a.status === 'Hadir').length;
    const attendancePct = attRecs.length > 0 ? Math.round((presentCount / attRecs.length) * 100) : 100;

    const finalScore = Math.round(
      (avgAssignment * (cs?.weight_assignment || 30) + avgQuiz * (cs?.weight_quiz || 30)) /
        Math.max(1, (cs?.weight_assignment || 30) + (cs?.weight_quiz || 30))
    );

    const missingAssignments = csAssignments.length - stuSubs.length;
    const needsAttention = finalScore < kkm || missingAssignments > 0 || attendancePct < 75;

    return {
      stu,
      avgAssignment: Math.round(avgAssignment),
      avgQuiz: Math.round(avgQuiz),
      attendancePct,
      finalScore,
      missingAssignments,
      needsAttention,
    };
  });

  // Item analysis across quiz attempts
  const itemStats = csQuizzes.flatMap((qz) =>
    qz.question_ids.map((qId, idx) => {
      const q = store.question_bank.find((item) => item.id === qId);
      const attempts = store.quiz_attempts.filter((a) => a.quiz_id === qz.id);
      if (!q || q.q_type === 'essay' || attempts.length === 0) {
        return { qId, label: `No.${idx + 1} (${q?.topic || 'Soal'})`, rate: null };
      }
      const correctCount = attempts.filter(
        (a) => (a.answers_json[qId] || '').trim().toLowerCase() === (q.correct_answer || '').trim().toLowerCase()
      ).length;
      return {
        qId,
        label: `No.${idx + 1} (${q.topic})`,
        rate: Math.round((correctCount / attempts.length) * 100),
      };
    })
  );

  const handleExport = () => {
    downloadCsv(
      `rekap_nilai_${cls?.name}_${sub?.code}.csv`,
      ['NIS', 'Nama Siswa', 'Rata Tugas', 'Rata Ulangan', 'Kehadiran %', 'Nilai Akhir', 'Status KKM'],
      rows.map((r) => [
        r.stu.nip_nis || '-',
        r.stu.full_name,
        r.avgAssignment,
        r.avgQuiz,
        `${r.attendancePct}%`,
        r.finalScore,
        r.finalScore >= kkm ? 'Tuntas' : 'Di bawah KKM',
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="hidden print-only border-b-2 border-black pb-3 mb-4 text-center">
        <h2 className="text-lg font-bold uppercase">{SCHOOL_CONFIG.name}</h2>
        <p className="text-xs">{SCHOOL_CONFIG.address}</p>
        <p className="text-sm font-semibold mt-1">
          BUKU NILAI TERPADU — {cls?.name} ({sub?.name}) • KKM: {kkm}
        </p>
      </div>

      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <select value={selectedCsId} onChange={(e) => setSelectedCsId(e.target.value)} className="px-3 py-2 border rounded-xl text-sm bg-white">
          {store.class_subjects.map((item) => {
            const c = store.classes.find((x) => x.id === item.class_id);
            const s = store.subjects.find((x) => x.id === item.subject_id);
            return <option key={item.id} value={item.id}>{c?.name} — {s?.name}</option>;
          })}
        </select>

        <div className="flex gap-2">
          <button onClick={handleExport} className="inline-flex items-center gap-1 border px-3 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-slate-50">
            <Download className="w-3.5 h-3.5" /> Ekspor CSV
          </button>
          <button onClick={() => window.print()} className="inline-flex items-center gap-1 bg-slate-800 text-white px-3 py-2 rounded-xl text-xs font-semibold">
            <Printer className="w-3.5 h-3.5" /> Cetak PDF
          </button>
        </div>
      </div>

      <div className="surface-card bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-sm">Buku Nilai Terpadu ({cls?.name} • {sub?.name})</h3>
          <span className="text-xs text-slate-500">KKM: {kkm} • Bobot Tugas {cs?.weight_assignment}% / Kuis {cs?.weight_quiz}%</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b text-left text-slate-500">
                <th className="py-2">Nama Siswa</th>
                <th className="py-2">Tugas</th>
                <th className="py-2">Ulangan</th>
                <th className="py-2">Kehadiran</th>
                <th className="py-2">Nilai Akhir</th>
                <th className="py-2">Indikator</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((r) => (
                <tr key={r.stu.id}>
                  <td className="py-2.5 font-semibold">{r.stu.full_name}</td>
                  <td className="py-2.5">{r.avgAssignment}</td>
                  <td className="py-2.5">{r.avgQuiz}</td>
                  <td className="py-2.5">{r.attendancePct}%</td>
                  <td className="py-2.5 font-bold text-sm">{r.finalScore}</td>
                  <td className="py-2.5">
                    {r.needsAttention ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-semibold">
                        <AlertCircle className="w-3 h-3" />
                        {r.finalScore < kkm ? 'Di bawah KKM' : r.missingAssignments > 0 ? `Tunggakan ${r.missingAssignments} tugas` : 'Kehadiran <75%'}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">Tuntas</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Item Analysis */}
      {currentUser.role !== 'student' && itemStats.length > 0 && (
        <div className="surface-card bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h3 className="font-bold text-sm flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4 text-teal-600" /> Analisis Butir Soal (Persentase Ketepatan)
          </h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {itemStats.map((st) => (
              <div key={st.qId} className="surface-muted p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <div className="font-semibold truncate">{st.label}</div>
                <div className="mt-1 text-lg font-bold text-teal-700">{st.rate === null ? 'Esai / Manual' : `${st.rate}% Benar`}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
