import React, { useState } from 'react';
import { CheckCircle2, ClipboardList, Clock, FileUp, Pencil, Plus, RotateCcw, Save, Send, Trash2 } from 'lucide-react';
import { useLms } from '../context/LmsContext';
import type { Assignment, RubricCriterion, Submission, SubmissionStatus } from '../types/lms';
import { formatDateTime, uid } from '../utils/formatters';
import { DiscussionThread } from './DiscussionThread';
import { isSupabaseConfigured, SCHOOL_CONFIG, supabase } from '../services/supabaseClient';

const STATUS_META: Record<SubmissionStatus, { label: string; cls: string }> = {
  not_started: { label: 'Belum dikerjakan', cls: 'bg-slate-100 text-slate-700' },
  draft: { label: 'Draf', cls: 'bg-sky-100 text-sky-800' },
  submitted: { label: 'Terkumpul', cls: 'bg-emerald-100 text-emerald-800' },
  late: { label: 'Terlambat', cls: 'bg-amber-100 text-amber-800' },
  revision_needed: { label: 'Perlu revisi', cls: 'bg-rose-100 text-rose-800' },
  graded: { label: 'Dinilai', cls: 'bg-teal-100 text-teal-800' },
};

export const AssignmentsModule: React.FC = () => {
  const { store, currentUser, mutateStore } = useLms();
  const [showCreate, setShowCreate] = useState(false);
  const [editingAsgId, setEditingAsgId] = useState<string | null>(null);
  const [selectedAsgId, setSelectedAsgId] = useState<string | null>(null);
  const [msg, setMsg] = useState('');

  // Teacher create form
  const [csId, setCsId] = useState(store.class_subjects[0]?.id || '');
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [dueAt, setDueAt] = useState(() => new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 16));
  const [allowLate, setAllowLate] = useState(true);
  const [rubricItems, setRubricItems] = useState<RubricCriterion[]>([
    { id: 'rc-1', name: 'Ketepatan Jawaban', max_points: 60 },
    { id: 'rc-2', name: 'Kerapian & Alur', max_points: 40 },
  ]);

  // Student submission form
  const [textAnswer, setTextAnswer] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [fileObj, setFileObj] = useState<File | null>(null);

  // Teacher grading state
  const [gradingSubId, setGradingSubId] = useState<string | null>(null);
  const [rubricScores, setRubricScores] = useState<Record<string, number>>({});
  const [feedbackText, setFeedbackText] = useState('');

  if (!currentUser) return null;

  const myClassIds = store.class_enrollments.filter((e) => e.student_id === currentUser.id).map((e) => e.class_id);
  const accessibleCs = store.class_subjects.filter((cs) => {
    if (currentUser.role === 'admin') return true;
    if (currentUser.role === 'teacher') return cs.teacher_id === currentUser.id;
    return myClassIds.includes(cs.class_id);
  });
  const accessibleIds = new Set(accessibleCs.map((c) => c.id));
  const assignments = store.assignments.filter((a) => accessibleIds.has(a.class_subject_id));
  const canCreate = currentUser.role === 'admin' || currentUser.role === 'teacher';

  const notify = (text: string) => {
    setMsg(text);
    setTimeout(() => setMsg(''), 3500);
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !csId) return;
    const maxScore = rubricItems.reduce((acc, r) => acc + Number(r.max_points || 0), 0) || 100;
    const existing = editingAsgId ? store.assignments.find((a) => a.id === editingAsgId) : undefined;
    const item: Assignment = {
      id: existing?.id || uid('asg'),
      class_subject_id: csId,
      teacher_id: existing?.teacher_id || currentUser.id,
      title: title.trim(),
      instructions: instructions.trim(),
      publish_at: existing?.publish_at || new Date().toISOString(),
      due_at: new Date(dueAt).toISOString(),
      max_score: maxScore,
      allow_late: allowLate,
      rubric_json: rubricItems,
      created_at: existing?.created_at || new Date().toISOString(),
    };
    await mutateStore(
      'assignments',
      (prev) => (existing ? prev.map((a) => (a.id === item.id ? item : a)) : [item, ...prev]),
      { operation: 'upsert', payload: item as unknown as Record<string, unknown> },
      { action: existing ? 'UPDATE_ASSIGNMENT' : 'CREATE_ASSIGNMENT', entity_id: item.id, metadata: { title: item.title } }
    );
    setTitle('');
    setInstructions('');
    setEditingAsgId(null);
    setShowCreate(false);
    notify(existing ? 'Tugas berhasil diperbarui.' : 'Tugas berhasil dipublikasikan.');
  };

  const startEditAssignment = (asg: Assignment) => {
    setEditingAsgId(asg.id);
    setCsId(asg.class_subject_id);
    setTitle(asg.title);
    setInstructions(asg.instructions);
    setDueAt(new Date(asg.due_at).toISOString().slice(0, 16));
    setAllowLate(asg.allow_late);
    setRubricItems(asg.rubric_json.length > 0 ? asg.rubric_json : [{ id: 'rc-1', name: 'Ketepatan', max_points: 100 }]);
    setShowCreate(true);
  };

  const handleDeleteAssignment = async (asg: Assignment) => {
    if (!window.confirm(`Hapus tugas "${asg.title}" beserta seluruh pengumpulan siswanya?`)) return;
    await mutateStore(
      'assignments',
      (prev) => prev.filter((a) => a.id !== asg.id),
      { operation: 'delete', payload: { id: asg.id } },
      { action: 'DELETE_ASSIGNMENT', entity_id: asg.id, metadata: { title: asg.title } }
    );
    await mutateStore('submissions', (prev) => prev.filter((s) => s.assignment_id !== asg.id));
    notify(`Tugas "${asg.title}" berhasil dihapus.`);
  };

  const openAssignment = (asg: Assignment) => {
    setSelectedAsgId(asg.id === selectedAsgId ? null : asg.id);
    if (currentUser.role === 'student') {
      const existing = store.submissions.find((s) => s.assignment_id === asg.id && s.student_id === currentUser.id);
      setTextAnswer(existing?.text_answer || '');
      setLinkUrl(existing?.link_url || '');
      setFileObj(null);
    }
  };

  const handleStudentSubmit = async (asg: Assignment, asDraft: boolean) => {
    const existing = store.submissions.find((s) => s.assignment_id === asg.id && s.student_id === currentUser.id);
    const isPastDue = new Date() > new Date(asg.due_at);
    if (!asDraft && isPastDue && !asg.allow_late) {
      return notify('Batas waktu pengumpulan telah berakhir dan pengumpulan terlambat dinonaktifkan.');
    }

    let fileName = existing?.file_name;
    let storagePath = existing?.storage_path;
    let fileDataUrl = existing?.file_data_url;

    if (fileObj) {
      fileName = fileObj.name;
      const cs = store.class_subjects.find((c) => c.id === asg.class_subject_id);
      const cls = store.classes.find((c) => c.id === cs?.class_id);
      const sub = store.subjects.find((s) => s.id === cs?.subject_id);
      storagePath = `2026-2027_Ganjil/${cls?.name || 'Kelas'}/${sub?.name || 'Mapel'}/Pengumpulan_Siswa/${asg.id}/${currentUser.id}_${fileObj.name}`;
      if (isSupabaseConfigured && supabase && navigator.onLine) {
        await supabase.storage.from(SCHOOL_CONFIG.storageBucket).upload(storagePath, fileObj, { upsert: true });
      } else {
        fileDataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.readAsDataURL(fileObj);
        });
      }
    }

    const status: Submission['status'] = asDraft ? 'draft' : isPastDue ? 'late' : 'submitted';
    const submission: Submission = {
      id: existing?.id || uid('subm'),
      assignment_id: asg.id,
      student_id: currentUser.id,
      status,
      text_answer: textAnswer,
      link_url: linkUrl,
      file_name: fileName,
      storage_path: storagePath,
      file_data_url: fileDataUrl,
      submitted_at: asDraft ? existing?.submitted_at : new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const { file_data_url: _omit, ...supabasePayload } = submission;
    await mutateStore(
      'submissions',
      (prev) => {
        const idx = prev.findIndex((s) => s.id === submission.id);
        return idx >= 0 ? prev.map((s) => (s.id === submission.id ? submission : s)) : [...prev, submission];
      },
      { operation: 'upsert', payload: supabasePayload as unknown as Record<string, unknown> },
      { action: asDraft ? 'SAVE_ASSIGNMENT_DRAFT' : 'SUBMIT_ASSIGNMENT', entity_id: submission.id }
    );
    notify(asDraft ? 'Draf tugas tersimpan secara lokal & siap disinkronkan.' : 'Tugas berhasil dikirim!');
  };

  const handleGradeSubmission = async (sub: Submission, requestRevision: boolean) => {
    const total = Object.values(rubricScores).reduce((a, b) => a + Number(b || 0), 0);
    const updated: Submission = {
      ...sub,
      status: requestRevision ? 'revision_needed' : 'graded',
      rubric_scores: rubricScores,
      score: requestRevision ? undefined : total,
      feedback: feedbackText,
      graded_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    await mutateStore(
      'submissions',
      (prev) => prev.map((s) => (s.id === sub.id ? updated : s)),
      { operation: 'upsert', payload: updated as unknown as Record<string, unknown> },
      { action: requestRevision ? 'REQUEST_REVISION' : 'GRADE_SUBMISSION', entity_id: sub.id, metadata: { score: updated.score } }
    );
    setGradingSubId(null);
    notify(requestRevision ? 'Tugas dikembalikan untuk revisi.' : `Nilai ${total} berhasil disimpan.`);
  };

  return (
    <div className="space-y-6">
      {msg && <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-sm font-medium">{msg}</div>}

      {canCreate && (
        <div className="flex justify-end">
          <button
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-xl text-sm font-semibold"
          >
            <Plus className="w-4 h-4" /> {showCreate ? 'Tutup' : 'Buat Tugas Baru'}
          </button>
        </div>
      )}

      {showCreate && canCreate && (
        <form onSubmit={handleCreateAssignment} className="surface-card bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <h3 className="font-bold text-sm">Buat & Jadwalkan Tugas</h3>
          <div className="grid md:grid-cols-3 gap-3">
            <select value={csId} onChange={(e) => setCsId(e.target.value)} className="px-3 py-2 border rounded-xl text-sm">
              {accessibleCs.map((cs) => {
                const cls = store.classes.find((c) => c.id === cs.class_id);
                const sub = store.subjects.find((s) => s.id === cs.subject_id);
                return <option key={cs.id} value={cs.id}>{cls?.name} — {sub?.name}</option>;
              })}
            </select>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Judul Tugas" className="px-3 py-2 border rounded-xl text-sm" required />
            <input type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} className="px-3 py-2 border rounded-xl text-sm" required />
          </div>
          <textarea
            rows={3}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="Instruksi pengerjaan tugas..."
            className="w-full p-3 border rounded-xl text-sm"
            required
          />
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-600">Rubrik Penilaian</span>
              <button
                type="button"
                onClick={() => setRubricItems((r) => [...r, { id: uid('rc'), name: 'Kriteria Baru', max_points: 20 }])}
                className="text-xs text-teal-600 font-semibold"
              >
                + Tambah Kriteria
              </button>
            </div>
            <div className="grid sm:grid-cols-2 gap-2">
              {rubricItems.length === 0 && (
                <p className="text-[11px] text-slate-400 sm:col-span-2">
                  Belum ada kriteria rubrik (skor maksimal otomatis 100).
                </p>
              )}
              {rubricItems.map((r, idx) => (
                <div key={r.id} className="flex gap-2 items-center">
                  <input
                    value={r.name}
                    onChange={(e) =>
                      setRubricItems((prev) => prev.map((it, i) => (i === idx ? { ...it, name: e.target.value } : it)))
                    }
                    placeholder="Nama kriteria"
                    className="flex-1 px-2.5 py-1.5 border rounded-lg text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    value={r.max_points}
                    onChange={(e) =>
                      setRubricItems((prev) =>
                        prev.map((it, i) => (i === idx ? { ...it, max_points: Number(e.target.value) } : it))
                      )
                    }
                    className="w-20 px-2 py-1.5 border rounded-lg text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setRubricItems((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg shrink-0"
                    title="Hapus Kriteria"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={allowLate} onChange={(e) => setAllowLate(e.target.checked)} />
            <span>Izinkan pengumpulan terlambat (otomatis ditandai Terlambat)</span>
          </label>
          <button type="submit" className="bg-teal-600 hover:bg-teal-700 text-white px-5 py-2 rounded-xl text-sm font-semibold">
            Simpan & Publikasikan Tugas
          </button>
        </form>
      )}

      <div className="space-y-4">
        {assignments.map((asg) => {
          const cs = store.class_subjects.find((c) => c.id === asg.class_subject_id);
          const cls = store.classes.find((c) => c.id === cs?.class_id);
          const sub = store.subjects.find((s) => s.id === cs?.subject_id);
          const mySub = store.submissions.find((s) => s.assignment_id === asg.id && s.student_id === currentUser.id);
          const statusKey: SubmissionStatus = mySub ? mySub.status : 'not_started';
          const isOpen = selectedAsgId === asg.id;
          const allSubs = store.submissions.filter((s) => s.assignment_id === asg.id);

          return (
            <div key={asg.id} className="surface-card bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-teal-700 mb-1">{cls?.name} • {sub?.name}</div>
                  <h3 className="font-bold text-base flex items-center gap-2">
                    <ClipboardList className="w-4 h-4 text-amber-600" /> {asg.title}
                  </h3>
                  <div className="text-xs text-slate-500 flex items-center gap-3 mt-1">
                    <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Tenggat: {formatDateTime(asg.due_at)}</span>
                    <span>Maks Skor: {asg.max_score}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {currentUser.role === 'student' ? (
                    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${STATUS_META[statusKey].cls}`}>
                      {STATUS_META[statusKey].label}
                      {mySub?.score !== undefined && ` (${mySub.score})`}
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                      {allSubs.length} Pengumpulan
                    </span>
                  )}
                  <button
                    onClick={() => openAssignment(asg)}
                    className="text-xs font-semibold text-teal-700 border border-teal-200 bg-teal-50 px-3 py-1.5 rounded-xl hover:bg-teal-100"
                  >
                    {isOpen ? 'Tutup' : currentUser.role === 'student' ? 'Kerjakan / Detail' : 'Periksa & Nilai'}
                  </button>
                  {canCreate && (
                    <>
                      <button
                        onClick={() => startEditAssignment(asg)}
                        className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg"
                        title="Edit Tugas"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteAssignment(asg)}
                        className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                        title="Hapus Tugas"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {isOpen && (
                <div className="pt-3 border-t border-slate-200 space-y-4">
                  <p className="text-sm text-slate-700 whitespace-pre-wrap">{asg.instructions}</p>

                  {/* Rubric preview */}
                  <div className="flex flex-wrap gap-2">
                    {asg.rubric_json.map((r) => (
                      <span key={r.id} className="text-[11px] bg-slate-100 px-2.5 py-1 rounded-lg text-slate-700">
                        {r.name}: maks {r.max_points} poin
                      </span>
                    ))}
                  </div>

                  {/* Student Submission UI */}
                  {currentUser.role === 'student' && (
                    <div className="surface-muted p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                      {mySub?.feedback && (
                        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                          <strong>Catatan Guru:</strong> {mySub.feedback}
                        </div>
                      )}
                      <textarea
                        rows={3}
                        value={textAnswer}
                        onChange={(e) => setTextAnswer(e.target.value)}
                        placeholder="Tulis jawaban teks atau ringkasan penyelesaian..."
                        className="w-full p-2.5 border rounded-xl text-sm bg-white"
                      />
                      <div className="grid sm:grid-cols-2 gap-3">
                        <input
                          value={linkUrl}
                          onChange={(e) => setLinkUrl(e.target.value)}
                          placeholder="Tautan dokumen (opsional)"
                          className="px-3 py-2 border rounded-xl text-xs bg-white"
                        />
                        <label className="flex items-center gap-2 px-3 py-2 border border-dashed rounded-xl text-xs bg-white cursor-pointer">
                          <FileUp className="w-4 h-4 text-teal-600" />
                          <span className="truncate">{fileObj?.name || mySub?.file_name || 'Unggah berkas (PDF/Foto/Doc)'}</span>
                          <input type="file" className="hidden" onChange={(e) => setFileObj(e.target.files?.[0] || null)} />
                        </label>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleStudentSubmit(asg, true)}
                          className="inline-flex items-center gap-1.5 border border-slate-300 bg-white hover:bg-slate-100 px-3.5 py-2 rounded-xl text-xs font-semibold"
                        >
                          <Save className="w-3.5 h-3.5" /> Simpan Draf
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStudentSubmit(asg, false)}
                          className="inline-flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-xl text-xs font-semibold"
                        >
                          <Send className="w-3.5 h-3.5" /> Kirim Final
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Teacher Grading UI */}
                  {canCreate && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold uppercase text-slate-500">Daftar Pengumpulan Siswa</h4>
                      {allSubs.length === 0 && <p className="text-xs text-slate-400">Belum ada siswa yang mengumpulkan.</p>}
                      {allSubs.map((subm) => {
                        const student = store.profiles.find((p) => p.id === subm.student_id);
                        const isGrading = gradingSubId === subm.id;
                        return (
                          <div key={subm.id} className="surface-muted p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <span className="font-bold text-sm">{student?.full_name}</span>
                                <span className={`ml-2 px-2 py-0.5 rounded-full text-[10px] font-semibold ${STATUS_META[subm.status].cls}`}>
                                  {STATUS_META[subm.status].label}
                                </span>
                              </div>
                              <button
                                onClick={() => {
                                  setGradingSubId(isGrading ? null : subm.id);
                                  setRubricScores(subm.rubric_scores || {});
                                  setFeedbackText(subm.feedback || '');
                                }}
                                className="text-teal-700 font-semibold hover:underline"
                              >
                                {isGrading ? 'Tutup Panel Nilai' : 'Beri Nilai / Revisi'}
                              </button>
                            </div>
                            {subm.text_answer && <p className="text-slate-700 whitespace-pre-wrap">{subm.text_answer}</p>}
                            {subm.link_url && (
                              <a href={subm.link_url} target="_blank" rel="noreferrer" className="text-indigo-600 underline block">
                                {subm.link_url}
                              </a>
                            )}
                            {subm.file_name && <div className="text-slate-600">Lampiran: {subm.file_name}</div>}

                            {isGrading && (
                              <div className="pt-2 border-t border-slate-200 space-y-2">
                                <div className="grid sm:grid-cols-3 gap-2">
                                  {asg.rubric_json.map((r) => (
                                    <div key={r.id}>
                                      <label className="block text-[11px] font-semibold">{r.name} (maks {r.max_points})</label>
                                      <input
                                        type="number"
                                        max={r.max_points}
                                        min={0}
                                        value={rubricScores[r.id] ?? 0}
                                        onChange={(e) =>
                                          setRubricScores((prev) => ({ ...prev, [r.id]: Number(e.target.value) }))
                                        }
                                        className="w-full px-2 py-1 border rounded-lg bg-white"
                                      />
                                    </div>
                                  ))}
                                </div>
                                <input
                                  value={feedbackText}
                                  onChange={(e) => setFeedbackText(e.target.value)}
                                  placeholder="Catatan perbaikan / komentar guru..."
                                  className="w-full px-2.5 py-1.5 border rounded-lg bg-white"
                                />
                                <div className="flex gap-2">
                                  <button
                                    onClick={() => handleGradeSubmission(subm, false)}
                                    className="inline-flex items-center gap-1 bg-teal-600 text-white px-3 py-1.5 rounded-lg font-semibold"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" /> Simpan Nilai
                                  </button>
                                  <button
                                    onClick={() => handleGradeSubmission(subm, true)}
                                    className="inline-flex items-center gap-1 bg-rose-100 text-rose-800 px-3 py-1.5 rounded-lg font-semibold"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" /> Minta Revisi
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <DiscussionThread classSubjectId={asg.class_subject_id} refType="assignment" refId={asg.id} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
