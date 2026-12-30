import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Maximize, ShieldAlert } from 'lucide-react';
import type { QuestionItem, Quiz, QuizAttempt, ViolationLog } from '../types/lms';
import { MathText } from './MathText';

interface QuizRunnerProps {
  quiz: Quiz;
  questions: QuestionItem[];
  attempt: QuizAttempt;
  onSaveProgress: (updated: QuizAttempt) => Promise<void>;
  onFinish: (finalAttempt: QuizAttempt) => Promise<void>;
  onExit: () => void;
}

export const QuizRunner: React.FC<QuizRunnerProps> = ({
  quiz,
  questions,
  attempt,
  onSaveProgress,
  onFinish,
  onExit,
}) => {
  const [answers, setAnswers] = useState<Record<string, string>>(attempt.answers_json || {});
  const [violations, setViolations] = useState<ViolationLog[]>(attempt.violation_logs || []);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [warningBanner, setWarningBanner] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(() => {
    const endMs = new Date(attempt.started_at).getTime() + quiz.duration_minutes * 60_000;
    return Math.max(0, Math.floor((endMs - Date.now()) / 1000));
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const answersRef = useRef(answers);
  const violationsRef = useRef(violations);
  answersRef.current = answers;
  violationsRef.current = violations;

  const orderedQuestions = useMemo(() => {
    if (!quiz.shuffle_questions) return questions;
    return [...questions].sort((a, b) => a.id.localeCompare(b.id));
  }, [questions, quiz.shuffle_questions]);

  const computeAutoScore = useCallback(
    (ans: Record<string, string>) => {
      let score = 0;
      for (const q of orderedQuestions) {
        if (q.q_type === 'essay') continue;
        const given = (ans[q.id] || '').trim().toLowerCase();
        const expected = (q.correct_answer || '').trim().toLowerCase();
        if (given && given === expected) {
          score += q.points;
        }
      }
      return score;
    },
    [orderedQuestions]
  );

  const submitExam = useCallback(
    async (force = false) => {
      const auto = computeAutoScore(answersRef.current);
      const finalAttempt: QuizAttempt = {
        ...attempt,
        status: 'submitted',
        answers_json: answersRef.current,
        auto_score: auto,
        total_score: auto,
        violation_count: violationsRef.current.length,
        violation_logs: violationsRef.current,
        submitted_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => undefined);
      }
      await onFinish(finalAttempt);
      if (force) setWarningBanner('Waktu habis! Jawaban Anda otomatis dikirim.');
    },
    [attempt, computeAutoScore, onFinish]
  );

  // Countdown timer
  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          void submitExam(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [submitExam]);

  // Periodic autosave every 8s & on answer change
  useEffect(() => {
    const iv = setInterval(() => {
      void onSaveProgress({
        ...attempt,
        status: violationsRef.current.length > 0 ? 'flagged' : 'in_progress',
        answers_json: answersRef.current,
        violation_count: violationsRef.current.length,
        violation_logs: violationsRef.current,
        updated_at: new Date().toISOString(),
      });
    }, 8000);
    return () => clearInterval(iv);
  }, [attempt, onSaveProgress]);

  const recordViolation = useCallback(
    (type: ViolationLog['type'], detail: string) => {
      const log: ViolationLog = { type, timestamp: new Date().toISOString(), detail };
      const nextLogs = [...violationsRef.current, log];
      setViolations(nextLogs);
      setWarningBanner(`Peringatan Integritas (${nextLogs.length}): ${detail}`);
      void onSaveProgress({
        ...attempt,
        status: 'flagged',
        answers_json: answersRef.current,
        violation_count: nextLogs.length,
        violation_logs: nextLogs,
        updated_at: new Date().toISOString(),
      });
    },
    [attempt, onSaveProgress]
  );

  // Anti-cheating listeners
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) recordViolation('tab_switch', 'Siswa berpindah tab atau meminimalkan browser');
    };
    const onBlur = () => {
      recordViolation('window_blur', 'Jendela ujian kehilangan fokus');
    };
    const onFsChange = () => {
      if (quiz.require_fullscreen && !document.fullscreenElement) {
        recordViolation('fullscreen_exit', 'Keluar dari mode layar penuh (Fullscreen)');
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, [quiz.require_fullscreen, recordViolation]);

  const requestFullscreen = () => {
    containerRef.current?.requestFullscreen?.().catch(() => undefined);
  };

  const handleAnswerChange = (qId: string, val: string) => {
    const next = { ...answers, [qId]: val };
    setAnswers(next);
    void onSaveProgress({
      ...attempt,
      status: violationsRef.current.length > 0 ? 'flagged' : 'in_progress',
      answers_json: next,
      violation_count: violationsRef.current.length,
      violation_logs: violationsRef.current,
      updated_at: new Date().toISOString(),
    });
  };

  const activeQ = orderedQuestions[currentIndex];
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <div
      ref={containerRef}
      onCopy={(e) => {
        if (quiz.disable_copy_paste) {
          e.preventDefault();
          recordViolation('copy_attempt', 'Percobaan menyalin teks soal');
        }
      }}
      onContextMenu={(e) => {
        if (quiz.disable_copy_paste) e.preventDefault();
      }}
      className="surface-card bg-white rounded-2xl border border-slate-200 p-5 space-y-5 select-none"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h3 className="font-bold text-base">{quiz.title}</h3>
          <p className="text-xs text-slate-500">
            Soal {currentIndex + 1} dari {orderedQuestions.length} • Autosave aktif (IndexedDB)
          </p>
        </div>
        <div className="flex items-center gap-2">
          {quiz.require_fullscreen && (
            <button
              type="button"
              onClick={requestFullscreen}
              className="inline-flex items-center gap-1 text-xs border border-slate-300 px-2.5 py-1.5 rounded-xl hover:bg-slate-50"
            >
              <Maximize className="w-3.5 h-3.5" /> Layar Penuh
            </button>
          )}
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono text-sm font-bold ${
              secondsLeft < 120 ? 'bg-rose-100 text-rose-800' : 'bg-teal-100 text-teal-800'
            }`}
          >
            <Clock className="w-4 h-4" /> {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
          </span>
        </div>
      </div>

      {warningBanner && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{warningBanner}</span>
        </div>
      )}

      {/* Question Navigator */}
      <div className="flex flex-wrap gap-1.5">
        {orderedQuestions.map((q, idx) => {
          const answered = Boolean(answers[q.id]?.trim());
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => setCurrentIndex(idx)}
              className={`w-8 h-8 rounded-lg text-xs font-bold border transition ${
                idx === currentIndex
                  ? 'bg-teal-600 text-white border-teal-600'
                  : answered
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                  : 'bg-white text-slate-600 border-slate-300'
              }`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      {/* Active Question */}
      {activeQ && (
        <div className="surface-muted p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Topik: {activeQ.topic} • Bobot: {activeQ.points} poin</span>
            <span className="uppercase font-semibold">{activeQ.q_type.replace('_', ' ')}</span>
          </div>
          <div className="text-base font-medium text-slate-900">
            <MathText text={activeQ.prompt} />
          </div>

          {(activeQ.q_type === 'mcq' || activeQ.q_type === 'true_false') && (
            <div className="space-y-2">
              {activeQ.options_json.map((opt, idx) => {
                const selected = answers[activeQ.id] === opt;
                return (
                  <label
                    key={idx}
                    className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition ${
                      selected ? 'bg-teal-50 border-teal-500 text-teal-900' : 'bg-white border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`q-${activeQ.id}`}
                      checked={selected}
                      onChange={() => handleAnswerChange(activeQ.id, opt)}
                      className="text-teal-600"
                    />
                    <span className="text-sm"><MathText text={opt} /></span>
                  </label>
                );
              })}
            </div>
          )}

          {activeQ.q_type === 'short_answer' && (
            <input
              value={answers[activeQ.id] || ''}
              onChange={(e) => handleAnswerChange(activeQ.id, e.target.value)}
              placeholder="Ketik jawaban singkat..."
              className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm bg-white select-text"
            />
          )}

          {activeQ.q_type === 'essay' && (
            <textarea
              rows={5}
              value={answers[activeQ.id] || ''}
              onChange={(e) => handleAnswerChange(activeQ.id, e.target.value)}
              placeholder="Tulis uraian jawaban lengkap..."
              className="w-full p-3 border border-slate-300 rounded-xl text-sm bg-white select-text"
            />
          )}
        </div>
      )}

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex gap-2">
          <button
            type="button"
            disabled={currentIndex === 0}
            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            className="px-3.5 py-2 border border-slate-300 rounded-xl text-xs font-semibold disabled:opacity-40"
          >
            Sebelumnya
          </button>
          <button
            type="button"
            disabled={currentIndex >= orderedQuestions.length - 1}
            onClick={() => setCurrentIndex((i) => Math.min(orderedQuestions.length - 1, i + 1))}
            className="px-3.5 py-2 border border-slate-300 rounded-xl text-xs font-semibold disabled:opacity-40"
          >
            Berikutnya
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 inline-flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500" /> Pelanggaran: {violations.length}
          </span>
          <button
            type="button"
            onClick={onExit}
            className="px-3 py-2 text-xs text-slate-600 hover:underline"
          >
            Simpan & Keluar Sementara
          </button>
          <button
            type="button"
            onClick={() => submitExam(false)}
            className="inline-flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-xl text-xs font-semibold"
          >
            <CheckCircle2 className="w-4 h-4" /> Selesai & Kirim Ujian
          </button>
        </div>
      </div>
    </div>
  );
};
