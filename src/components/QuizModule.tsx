import React, { useState } from 'react';
import { CheckCircle2, Download, Eye, Pencil, Play, Plus, RotateCcw, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useLms } from '../context/LmsContext';
import type { DifficultyLevel, QuestionItem, QuestionType, Quiz, QuizAttempt, QuizCategory } from '../types/lms';
import { formatDateTime, uid } from '../utils/formatters';
import { MathText } from './MathText';
import { QuizRunner } from './QuizRunner';

export const QuizModule: React.FC = () => {
  const { store, currentUser, mutateStore } = useLms();
  const [subTab, setSubTab] = useState<'quizzes' | 'bank' | 'monitor'>('quizzes');
  const [activeAttemptId, setActiveAttemptId] = useState<string | null>(null);
  const [msg, setMsg] = useState('');

  // Question Bank form
  const [qSubId, setQSubId] = useState(store.subjects[0]?.id || '');
  const [qTopic, setQTopic] = useState('Umum');
  const [qDiff, setQDiff] = useState<DifficultyLevel>('Sedang');
  const [qType, setQType] = useState<QuestionType>('mcq');
  const [qPrompt, setQPrompt] = useState('');
  const [qOptions, setQOptions] = useState('Opsi A | Opsi B | Opsi C | Opsi D');
  const [qAnswer, setQAnswer] = useState('Opsi A');
  const [qPoints, setQPoints] = useState(20);
  const [csvImport, setCsvImport] = useState('');
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);

  // Quiz Builder form
  const [showQuizForm, setShowQuizForm] = useState(false);
  const [editingQuizId, setEditingQuizId] = useState<string | null>(null);
  const [quizCsId, setQuizCsId] = useState(store.class_subjects[0]?.id || '');
  const [quizTitle, setQuizTitle] = useState('');
  const [quizCat, setQuizCat] = useState<QuizCategory>('UH');
  const [quizDuration, setQuizDuration] = useState(30);
  const [quizFullscreen, setQuizFullscreen] = useState(true);
  const [quizNoCopy, setQuizNoCopy] = useState(true);
  const [quizHoldGrades, setQuizHoldGrades] = useState(false);
  const [selectedQIds, setSelectedQIds] = useState<string[]>(store.question_bank.map((q) => q.id));

  // Essay grading state
  const [gradingAttemptId, setGradingAttemptId] = useState<string | null>(null);
  const [essayScores, setEssayScores] = useState<Record<string, number>>({});

  if (!currentUser) return null;
  const isTeacherOrAdmin = currentUser.role === 'teacher' || currentUser.role === 'admin';

  const notify = (t: string) => {
    setMsg(t);
    setTimeout(() => setMsg(''), 3500);
  };

  // Active Quiz Runner view
  if (activeAttemptId) {
    const attempt = store.quiz_attempts.find((a) => a.id === activeAttemptId);
    const quiz = store.quizzes.find((q) => q.id === attempt?.quiz_id);
    if (attempt && quiz) {
      const qs = store.question_bank.filter((q) => quiz.question_ids.includes(q.id));
      return (
        <QuizRunner
          quiz={quiz}
          questions={qs}
          attempt={attempt}
          onSaveProgress={async (updated) => {
            await mutateStore('quiz_attempts', (prev) => prev.map((a) => (a.id === updated.id ? updated : a)), {
              operation: 'upsert',
              payload: updated as unknown as Record<string, unknown>,
            });
          }}
          onFinish={async (finalAtt) => {
            await mutateStore(
              'quiz_attempts',
              (prev) => prev.map((a) => (a.id === finalAtt.id ? finalAtt : a)),
              { operation: 'upsert', payload: finalAtt as unknown as Record<string, unknown> },
              {
                action: 'SUBMIT_QUIZ',
                entity_id: finalAtt.id,
                metadata: { quiz_id: quiz.id, violations: finalAtt.violation_count },
              }
            );
            setActiveAttemptId(null);
            notify('Ujian selesai dan jawaban telah tersimpan.');
          }}
          onExit={() => setActiveAttemptId(null)}
        />
      );
    }
  }

  const handleStartQuiz = async (quiz: Quiz) => {
    const myAttempts = store.quiz_attempts.filter((a) => a.quiz_id === quiz.id && a.student_id === currentUser.id);
    const ongoing = myAttempts.find((a) => a.status === 'in_progress' || a.status === 'flagged');
    if (ongoing) {
      setActiveAttemptId(ongoing.id);
      return;
    }
    if (myAttempts.length >= quiz.max_attempts) {
      return notify(`Batas percobaan (${quiz.max_attempts}x) sudah tercapai.`);
    }
    const newAttempt: QuizAttempt = {
      id: uid('att'),
      quiz_id: quiz.id,
      student_id: currentUser.id,
      attempt_number: myAttempts.length + 1,
      status: 'in_progress',
      answers_json: {},
      essay_scores_json: {},
      auto_score: 0,
      total_score: 0,
      violation_count: 0,
      violation_logs: [],
      started_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    await mutateStore('quiz_attempts', (prev) => [...prev, newAttempt], {
      operation: 'upsert',
      payload: newAttempt as unknown as Record<string, unknown>,
    });
    setActiveAttemptId(newAttempt.id);
  };

  const handleCreateQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qPrompt.trim()) return;
    const opts =
      qType === 'mcq'
        ? qOptions.split('|').map((s) => s.trim()).filter(Boolean)
        : qType === 'true_false'
        ? ['Benar', 'Salah']
        : [];
    const existingQ = editingQuestionId ? store.question_bank.find((q) => q.id === editingQuestionId) : undefined;
    const item: QuestionItem = {
      id: existingQ?.id || uid('q'),
      subject_id: qSubId,
      teacher_id: existingQ?.teacher_id || currentUser.id,
      topic: qTopic.trim() || 'Umum',
      difficulty: qDiff,
      q_type: qType,
      prompt: qPrompt.trim(),
      options_json: opts,
      correct_answer: qAnswer.trim(),
      points: Number(qPoints) || 10,
    };
    await mutateStore(
      'question_bank',
      (prev) => (existingQ ? prev.map((q) => (q.id === item.id ? item : q)) : [item, ...prev]),
      { operation: 'upsert', payload: item as unknown as Record<string, unknown> },
      { action: existingQ ? 'UPDATE_QUESTION' : 'CREATE_QUESTION', entity_id: item.id }
    );
    setQPrompt('');
    setEditingQuestionId(null);
    notify(existingQ ? 'Soal berhasil diperbarui.' : 'Soal berhasil ditambahkan ke Bank Soal.');
  };

  const startEditQuestion = (q: QuestionItem) => {
    setEditingQuestionId(q.id);
    setQSubId(q.subject_id);
    setQTopic(q.topic);
    setQDiff(q.difficulty);
    setQType(q.q_type);
    setQPrompt(q.prompt);
    setQOptions(q.options_json.join(' | '));
    setQAnswer(q.correct_answer);
    setQPoints(q.points);
  };

  const handleDeleteQuestion = async (q: QuestionItem) => {
    if (!window.confirm('Hapus soal ini dari Bank Soal?')) return;
    await mutateStore(
      'question_bank',
      (prev) => prev.filter((item) => item.id !== q.id),
      { operation: 'delete', payload: { id: q.id } },
      { action: 'DELETE_QUESTION', entity_id: q.id }
    );
    setSelectedQIds((prev) => prev.filter((id) => id !== q.id));
    if (editingQuestionId === q.id) setEditingQuestionId(null);
    notify('Soal berhasil dihapus dari Bank Soal.');
  };

  const handleDownloadQuestionTemplate = () => {
    const sample = [
      'Topik;Tipe(mcq/true_false/short_answer/essay);Pertanyaan;Opsi(pisahkan |);KunciJawaban;Poin;Kesulitan(Mudah/Sedang/Sulit)',
      'Aljabar;mcq;Nilai $x$ dari $2x + 4 = 10$ adalah?;2|3|4|5;3;20;Mudah',
      'Eksponen;true_false;Untuk $a \\neq 0$ berlaku $a^0 = 1$.;Benar|Salah;Benar;15;Mudah',
      'Logaritma;short_answer;Hitung nilai $\\log_2(16)$;;4;25;Sedang',
      'Persamaan;essay;Jelaskan langkah penyelesaian $3^{x-1} = 27$!;;x = 4;40;Sulit',
    ].join('\n');
    const blob = new Blob(['\uFEFF' + sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'template_bank_soal.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUploadQuestionFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCsvImport(String(reader.result || ''));
      notify(`File "${file.name}" dimuat. Klik "Impor Soal" untuk memproses.`);
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  };

  const handleImportQuestionsCsv = async (rawInput?: string) => {
    const source = rawInput ?? csvImport;
    const lines = source.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const created: QuestionItem[] = [];
    for (const line of lines) {
      // Skip header row if present
      if (line.toLowerCase().startsWith('topik;') || line.toLowerCase().startsWith('topik\t')) continue;
      // Format: Topik;Tipe(mcq/true_false/short_answer/essay);Pertanyaan;Opsi1|Opsi2;Jawaban;Poin;Kesulitan(opsional)
      const cols = (line.includes(';') ? line.split(';') : line.split('\t')).map((c) => c.trim());
      if (cols.length < 5) continue;
      const [topic, typeRaw, prompt, optsRaw, ans, ptsRaw, diffRaw] = cols;
      const qt = (['mcq', 'true_false', 'short_answer', 'essay'].includes(typeRaw) ? typeRaw : 'mcq') as QuestionType;
      const diff = (['Mudah', 'Sedang', 'Sulit'].includes(diffRaw || '') ? diffRaw : 'Sedang') as DifficultyLevel;
      const opts =
        optsRaw
          ? optsRaw.split('|').map((s) => s.trim()).filter(Boolean)
          : qt === 'true_false'
          ? ['Benar', 'Salah']
          : [];
      created.push({
        id: uid('q'),
        subject_id: qSubId,
        teacher_id: currentUser.id,
        topic: topic || 'Impor',
        difficulty: diff,
        q_type: qt,
        prompt,
        options_json: opts,
        correct_answer: ans,
        points: Number(ptsRaw) || 10,
      });
    }
    if (created.length > 0) {
      for (const qItem of created) {
        await mutateStore('question_bank', (prev) => [qItem, ...prev], {
          operation: 'upsert',
          payload: qItem as unknown as Record<string, unknown>,
        });
      }
      setCsvImport('');
      notify(`${created.length} soal berhasil diimpor ke Bank Soal.`);
    } else {
      notify('Tidak ada baris soal valid yang terbaca. Pastikan pemisah menggunakan titik koma (;).');
    }
  };

  const handleCreateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quizTitle.trim() || selectedQIds.length === 0) return;
    const existingQz = editingQuizId ? store.quizzes.find((q) => q.id === editingQuizId) : undefined;
    const item: Quiz = {
      id: existingQz?.id || uid('quiz'),
      class_subject_id: quizCsId,
      teacher_id: existingQz?.teacher_id || currentUser.id,
      title: quizTitle.trim(),
      category: quizCat,
      open_at: existingQz?.open_at || new Date().toISOString(),
      close_at: existingQz?.close_at || new Date(Date.now() + 7 * 86400_000).toISOString(),
      duration_minutes: Number(quizDuration) || 30,
      max_attempts: existingQz?.max_attempts || 1,
      shuffle_questions: existingQz?.shuffle_questions ?? true,
      shuffle_options: existingQz?.shuffle_options ?? false,
      require_fullscreen: quizFullscreen,
      disable_copy_paste: quizNoCopy,
      hold_grades: quizHoldGrades,
      question_ids: selectedQIds,
      created_at: existingQz?.created_at || new Date().toISOString(),
    };
    await mutateStore(
      'quizzes',
      (prev) => (existingQz ? prev.map((q) => (q.id === item.id ? item : q)) : [item, ...prev]),
      { operation: 'upsert', payload: item as unknown as Record<string, unknown> },
      { action: existingQz ? 'UPDATE_QUIZ' : 'CREATE_QUIZ', entity_id: item.id, metadata: { title: item.title } }
    );
    setQuizTitle('');
    setEditingQuizId(null);
    setShowQuizForm(false);
    notify(existingQz ? 'Ulangan/Kuis berhasil diperbarui.' : 'Ulangan/Kuis baru berhasil dibuat.');
  };

  const startEditQuiz = (qz: Quiz) => {
    setEditingQuizId(qz.id);
    setQuizCsId(qz.class_subject_id);
    setQuizTitle(qz.title);
    setQuizCat(qz.category);
    setQuizDuration(qz.duration_minutes);
    setQuizFullscreen(qz.require_fullscreen);
    setQuizNoCopy(qz.disable_copy_paste);
    setQuizHoldGrades(qz.hold_grades);
    setSelectedQIds(qz.question_ids);
    setShowQuizForm(true);
  };

  const handleDeleteQuiz = async (qz: Quiz) => {
    if (!window.confirm(`Hapus ulangan "${qz.title}" beserta seluruh riwayat pengerjaan siswanya?`)) return;
    await mutateStore(
      'quizzes',
      (prev) => prev.filter((q) => q.id !== qz.id),
      { operation: 'delete', payload: { id: qz.id } },
      { action: 'DELETE_QUIZ', entity_id: qz.id, metadata: { title: qz.title } }
    );
    await mutateStore('quiz_attempts', (prev) => prev.filter((a) => a.quiz_id !== qz.id));
    notify(`Ulangan "${qz.title}" berhasil dihapus.`);
  };

  const handleResetAttempt = async (att: QuizAttempt) => {
    const updated: QuizAttempt = {
      ...att,
      status: 'in_progress',
      started_at: new Date().toISOString(),
      submitted_at: undefined,
      updated_at: new Date().toISOString(),
    };
    await mutateStore(
      'quiz_attempts',
      (prev) => prev.map((a) => (a.id === att.id ? updated : a)),
      { operation: 'upsert', payload: updated as unknown as Record<string, unknown> },
      { action: 'RESET_QUIZ_SESSION', entity_id: att.id }
    );
    notify('Sesi ujian siswa direset agar dapat melanjutkan pengerjaan.');
  };

  const handleSaveEssayGrades = async (att: QuizAttempt) => {
    const essaySum = Object.values(essayScores).reduce((a, b) => a + Number(b || 0), 0);
    const updated: QuizAttempt = {
      ...att,
      status: 'graded',
      essay_scores_json: essayScores,
      total_score: (att.auto_score || 0) + essaySum,
      updated_at: new Date().toISOString(),
    };
    await mutateStore(
      'quiz_attempts',
      (prev) => prev.map((a) => (a.id === att.id ? updated : a)),
      { operation: 'upsert', payload: updated as unknown as Record<string, unknown> },
      { action: 'GRADE_QUIZ_ESSAY', entity_id: att.id, metadata: { total_score: updated.total_score } }
    );
    setGradingAttemptId(null);
    notify(`Nilai akhir kuis (${updated.total_score}) disimpan.`);
  };

  return (
    <div className="space-y-6">
      {msg && <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-sm font-medium">{msg}</div>}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setSubTab('quizzes')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold border ${subTab === 'quizzes' ? 'bg-teal-600 text-white border-teal-600' : 'bg-white border-slate-200'}`}
        >
          Daftar Ulangan & Kuis
        </button>
        {isTeacherOrAdmin && (
          <>
            <button
              onClick={() => setSubTab('bank')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold border ${subTab === 'bank' ? 'bg-teal-600 text-white border-teal-600' : 'bg-white border-slate-200'}`}
            >
              Bank Soal & KaTeX ({store.question_bank.length})
            </button>
            <button
              onClick={() => setSubTab('monitor')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold border ${subTab === 'monitor' ? 'bg-teal-600 text-white border-teal-600' : 'bg-white border-slate-200'}`}
            >
              Pemantauan Sesi & Koreksi Esai
            </button>
          </>
        )}
      </div>

      {/* TAB 1: QUIZZES */}
      {subTab === 'quizzes' && (
        <div className="space-y-4">
          {isTeacherOrAdmin && (
            <div className="flex justify-end">
              <button
                onClick={() => setShowQuizForm((v) => !v)}
                className="inline-flex items-center gap-1.5 bg-teal-600 text-white px-4 py-2 rounded-xl text-xs font-semibold"
              >
                <Plus className="w-4 h-4" /> {showQuizForm ? 'Tutup Form' : 'Buat Ulangan / Kuis'}
              </button>
            </div>
          )}

          {showQuizForm && isTeacherOrAdmin && (
            <form onSubmit={handleCreateQuiz} className="surface-card bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <h3 className="font-bold text-sm">Konfigurasi Ulangan & Anti-Cheating</h3>
              <div className="grid md:grid-cols-4 gap-3">
                <select value={quizCsId} onChange={(e) => setQuizCsId(e.target.value)} className="px-3 py-2 border rounded-xl text-xs">
                  {store.class_subjects.map((cs) => {
                    const cls = store.classes.find((c) => c.id === cs.class_id);
                    const sub = store.subjects.find((s) => s.id === cs.subject_id);
                    return <option key={cs.id} value={cs.id}>{cls?.name} — {sub?.name}</option>;
                  })}
                </select>
                <input value={quizTitle} onChange={(e) => setQuizTitle(e.target.value)} placeholder="Judul Ulangan" className="px-3 py-2 border rounded-xl text-xs" required />
                <select value={quizCat} onChange={(e) => setQuizCat(e.target.value as QuizCategory)} className="px-3 py-2 border rounded-xl text-xs">
                  <option value="UH">Ulangan Harian (UH)</option>
                  <option value="UTS">UTS</option>
                  <option value="UAS">UAS</option>
                  <option value="Kuis">Kuis</option>
                </select>
                <input type="number" value={quizDuration} onChange={(e) => setQuizDuration(Number(e.target.value))} placeholder="Durasi (menit)" className="px-3 py-2 border rounded-xl text-xs" />
              </div>
              <div className="flex flex-wrap gap-4 text-xs">
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={quizFullscreen} onChange={(e) => setQuizFullscreen(e.target.checked)} /> Wajib Fullscreen</label>
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={quizNoCopy} onChange={(e) => setQuizNoCopy(e.target.checked)} /> Blokir Copy-Paste</label>
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={quizHoldGrades} onChange={(e) => setQuizHoldGrades(e.target.checked)} /> Tahan Rilis Nilai</label>
              </div>
              <div className="space-y-1">
                <div className="text-xs font-semibold">Pilih Soal ({selectedQIds.length} terpilih):</div>
                <div className="max-h-36 overflow-y-auto border rounded-xl p-2 space-y-1">
                  {store.question_bank.map((q) => (
                    <label key={q.id} className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={selectedQIds.includes(q.id)}
                        onChange={(e) =>
                          setSelectedQIds((prev) => (e.target.checked ? [...prev, q.id] : prev.filter((id) => id !== q.id)))
                        }
                      />
                      <span className="truncate">[{q.topic}] {q.prompt}</span>
                    </label>
                  ))}
                </div>
              </div>
              <button type="submit" className="bg-teal-600 text-white px-4 py-2 rounded-xl text-xs font-semibold">Terbitkan Ulangan</button>
            </form>
          )}

          {store.quizzes.map((qz) => {
            const cs = store.class_subjects.find((c) => c.id === qz.class_subject_id);
            const cls = store.classes.find((c) => c.id === cs?.class_id);
            const sub = store.subjects.find((s) => s.id === cs?.subject_id);
            const myAtt = store.quiz_attempts.filter((a) => a.quiz_id === qz.id && a.student_id === currentUser.id);
            const latest = myAtt[myAtt.length - 1];

            return (
              <div key={qz.id} className="surface-card bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-teal-700">
                    <span className="bg-teal-50 px-2 py-0.5 rounded border border-teal-200">{qz.category}</span>
                    <span>{cls?.name} • {sub?.name}</span>
                  </div>
                  <h3 className="font-bold text-base">{qz.title}</h3>
                  <div className="text-xs text-slate-500 flex flex-wrap gap-3">
                    <span>{qz.question_ids.length} Soal • {qz.duration_minutes} Menit</span>
                    <span>Tutup: {formatDateTime(qz.close_at)}</span>
                    {qz.require_fullscreen && (
                      <span className="inline-flex items-center gap-1 text-indigo-700 font-medium">
                        <ShieldCheck className="w-3.5 h-3.5" /> Anti-Cheating Aktif
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {latest && (latest.status === 'submitted' || latest.status === 'graded') && (
                    <div className="text-right">
                      <div className="text-xs text-slate-500">Skor Terakhir</div>
                      <div className="font-bold text-base text-teal-700">
                        {qz.hold_grades ? 'Ditahan Guru' : `${latest.total_score}`}
                      </div>
                    </div>
                  )}
                  {currentUser.role === 'student' && (
                    <button
                      onClick={() => handleStartQuiz(qz)}
                      className="inline-flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-xl text-xs font-semibold"
                    >
                      <Play className="w-3.5 h-3.5" />
                      {latest?.status === 'in_progress' || latest?.status === 'flagged' ? 'Lanjutkan Ujian' : 'Mulai Ujian'}
                    </button>
                  )}
                  {isTeacherOrAdmin && (
                    <>
                      <button
                        onClick={() => startEditQuiz(qz)}
                        className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg"
                        title="Edit Ulangan"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteQuiz(qz)}
                        className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                        title="Hapus Ulangan"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: QUESTION BANK + LIVE KATEX PREVIEW + CSV IMPORT */}
      {subTab === 'bank' && isTeacherOrAdmin && (
        <div className="grid lg:grid-cols-2 gap-6">
          <form onSubmit={handleCreateQuestion} className="surface-card bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm">{editingQuestionId ? 'Edit Soal + Pratinjau KaTeX' : 'Buat Soal Baru + Pratinjau KaTeX'}</h3>
              {editingQuestionId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingQuestionId(null);
                    setQPrompt('');
                  }}
                  className="text-xs text-slate-500 hover:underline"
                >
                  Batal Edit
                </button>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select value={qSubId} onChange={(e) => setQSubId(e.target.value)} className="px-2 py-1.5 border rounded-lg text-xs">
                {store.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <input value={qTopic} onChange={(e) => setQTopic(e.target.value)} placeholder="Topik" className="px-2 py-1.5 border rounded-lg text-xs" />
              <select value={qDiff} onChange={(e) => setQDiff(e.target.value as DifficultyLevel)} className="px-2 py-1.5 border rounded-lg text-xs">
                <option value="Mudah">Mudah</option>
                <option value="Sedang">Sedang</option>
                <option value="Sulit">Sulit</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select value={qType} onChange={(e) => setQType(e.target.value as QuestionType)} className="px-2 py-1.5 border rounded-lg text-xs">
                <option value="mcq">Pilihan Ganda</option>
                <option value="true_false">Benar / Salah</option>
                <option value="short_answer">Isian Singkat</option>
                <option value="essay">Uraian (Esai)</option>
              </select>
              <input type="number" value={qPoints} onChange={(e) => setQPoints(Number(e.target.value))} placeholder="Poin" className="px-2 py-1.5 border rounded-lg text-xs" />
            </div>
            <textarea
              rows={3}
              value={qPrompt}
              onChange={(e) => setQPrompt(e.target.value)}
              placeholder="Tulis pertanyaan (gunakan $...$ untuk rumus KaTeX, misal $\frac{a}{b}$)"
              className="w-full p-2.5 border rounded-xl text-xs"
              required
            />
            {qPrompt && (
              <div className="p-2.5 rounded-xl bg-slate-50 border text-xs">
                <div className="text-[10px] font-bold uppercase text-slate-400 mb-1 flex items-center gap-1"><Eye className="w-3 h-3" /> Live Preview KaTeX</div>
                <MathText text={qPrompt} />
              </div>
            )}
            {qType === 'mcq' && (
              <input value={qOptions} onChange={(e) => setQOptions(e.target.value)} placeholder="Pisahkan opsi dengan tanda |" className="w-full px-3 py-1.5 border rounded-lg text-xs" />
            )}
            <input value={qAnswer} onChange={(e) => setQAnswer(e.target.value)} placeholder="Kunci jawaban" className="w-full px-3 py-1.5 border rounded-lg text-xs" />
            <button type="submit" className="w-full bg-teal-600 text-white py-2 rounded-xl text-xs font-semibold">
              {editingQuestionId ? 'Simpan Perubahan Soal' : 'Simpan ke Bank Soal'}
            </button>
          </form>

          <div className="space-y-4">
            <div className="surface-card bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-sm flex items-center gap-1.5">
                  <Upload className="w-4 h-4 text-teal-600" /> Impor Massal Soal (Template CSV / Copy-Paste)
                </h3>
                <button
                  type="button"
                  onClick={handleDownloadQuestionTemplate}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 bg-teal-50 border border-teal-200 px-2.5 py-1 rounded-lg hover:bg-teal-100"
                >
                  <Download className="w-3.5 h-3.5" /> Unduh Template CSV
                </button>
              </div>
              <p className="text-[11px] text-slate-500">
                Format: <code>Topik;Tipe;Pertanyaan;Opsi1|Opsi2;Jawaban;Poin;Kesulitan</code>
              </p>
              <textarea
                rows={4}
                value={csvImport}
                onChange={(e) => setCsvImport(e.target.value)}
                placeholder={'Aljabar;mcq;Nilai $2x=10$ adalah?;3|4|5|6;5;20;Mudah'}
                className="w-full p-2.5 border rounded-xl text-xs font-mono"
              />
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-teal-600" /> Pilih File CSV/TXT
                  <input type="file" accept=".csv,.txt" className="hidden" onChange={handleUploadQuestionFile} />
                </label>
                <button
                  type="button"
                  onClick={() => handleImportQuestionsCsv()}
                  className="bg-slate-800 hover:bg-slate-900 text-white px-4 py-1.5 rounded-xl text-xs font-semibold"
                >
                  Impor Soal
                </button>
              </div>
            </div>

            <div className="surface-card bg-white rounded-2xl border border-slate-200 p-5 space-y-2 max-h-80 overflow-y-auto">
              <h4 className="font-bold text-xs uppercase text-slate-500">Daftar Bank Soal ({store.question_bank.length})</h4>
              {store.question_bank.map((q) => (
                <div key={q.id} className="p-2.5 rounded-xl bg-slate-50 border text-xs space-y-1">
                  <div className="flex items-center justify-between font-semibold text-teal-700">
                    <span>{q.topic} • {q.difficulty} ({q.points} poin)</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEditQuestion(q)}
                        className="p-1 text-slate-600 hover:bg-slate-200 rounded"
                        title="Edit Soal"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteQuestion(q)}
                        className="p-1 text-rose-500 hover:bg-rose-100 rounded"
                        title="Hapus Soal"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div><MathText text={q.prompt} /></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SESSION MONITOR & ESSAY GRADING */}
      {subTab === 'monitor' && isTeacherOrAdmin && (
        <div className="surface-card bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <h3 className="font-bold text-sm">Pemantauan Sesi Ujian & Koreksi Manual Esai</h3>
          <div className="space-y-3">
            {store.quiz_attempts.map((att) => {
              const stu = store.profiles.find((p) => p.id === att.student_id);
              const qz = store.quizzes.find((q) => q.id === att.quiz_id);
              const essayQs = store.question_bank.filter((q) => qz?.question_ids.includes(q.id) && q.q_type === 'essay');
              const isGrading = gradingAttemptId === att.id;

              return (
                <div key={att.id} className="surface-muted p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-sm">{stu?.full_name}</span>
                      <span className="ml-2 text-slate-500">{qz?.title}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full font-semibold ${att.violation_count > 0 ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'}`}>
                        {att.status} • Pelanggaran: {att.violation_count}
                      </span>
                      <span className="font-bold text-teal-700">Skor: {att.total_score}</span>
                      <button
                        onClick={() => handleResetAttempt(att)}
                        className="inline-flex items-center gap-1 border border-slate-300 bg-white px-2.5 py-1 rounded-lg hover:bg-slate-100"
                      >
                        <RotateCcw className="w-3 h-3" /> Reset / Lanjut Sesi
                      </button>
                      {essayQs.length > 0 && (
                        <button
                          onClick={() => {
                            setGradingAttemptId(isGrading ? null : att.id);
                            setEssayScores(att.essay_scores_json || {});
                          }}
                          className="bg-teal-600 text-white px-2.5 py-1 rounded-lg font-semibold"
                        >
                          Koreksi Esai
                        </button>
                      )}
                    </div>
                  </div>

                  {isGrading && (
                    <div className="pt-2 border-t border-slate-200 space-y-2">
                      {essayQs.map((eq) => (
                        <div key={eq.id} className="p-2.5 rounded-lg bg-white border space-y-1">
                          <div className="font-semibold"><MathText text={eq.prompt} /></div>
                          <div className="text-slate-700">Jawaban Siswa: {att.answers_json[eq.id] || '(Kosong)'}</div>
                          <div className="flex items-center gap-2">
                            <span>Skor Esai (maks {eq.points}):</span>
                            <input
                              type="number"
                              min={0}
                              max={eq.points}
                              value={essayScores[eq.id] ?? 0}
                              onChange={(e) => setEssayScores((prev) => ({ ...prev, [eq.id]: Number(e.target.value) }))}
                              className="w-20 px-2 py-1 border rounded"
                            />
                          </div>
                        </div>
                      ))}
                      <button
                        onClick={() => handleSaveEssayGrades(att)}
                        className="inline-flex items-center gap-1 bg-teal-600 text-white px-3 py-1.5 rounded-lg font-semibold"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Simpan Nilai Akhir
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
