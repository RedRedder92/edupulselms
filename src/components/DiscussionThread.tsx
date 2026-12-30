import React, { useState } from 'react';
import { EyeOff, MessageSquare, Send } from 'lucide-react';
import { useLms } from '../context/LmsContext';
import { formatDateTime, uid } from '../utils/formatters';

interface DiscussionThreadProps {
  classSubjectId: string;
  refType: 'material' | 'assignment';
  refId: string;
}

export const DiscussionThread: React.FC<DiscussionThreadProps> = ({ classSubjectId, refType, refId }) => {
  const { store, currentUser, mutateStore } = useLms();
  const [body, setBody] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);

  if (!currentUser) return null;

  const posts = store.discussions.filter((d) => d.ref_type === refType && d.ref_id === refId);
  const canModerate = currentUser.role === 'admin' || currentUser.role === 'teacher';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    const post = {
      id: uid('disc'),
      class_subject_id: classSubjectId,
      ref_type: refType,
      ref_id: refId,
      author_id: currentUser.id,
      parent_id: null,
      is_anonymous: currentUser.role === 'student' ? isAnonymous : false,
      body: body.trim(),
      created_at: new Date().toISOString(),
    };
    await mutateStore('discussions', (prev) => [...prev, post], {
      operation: 'upsert',
      payload: post as unknown as Record<string, unknown>,
    });
    setBody('');
  };

  return (
    <div className="mt-4 pt-4 border-t border-slate-200 space-y-3">
      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
        <MessageSquare className="w-3.5 h-3.5" /> Diskusi & Tanya Jawab ({posts.length})
      </h4>

      <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
        {posts.length === 0 && <p className="text-xs text-slate-400">Belum ada pertanyaan. Mulai diskusi di bawah.</p>}
        {posts.map((p) => {
          const author = store.profiles.find((u) => u.id === p.author_id);
          const hideIdentity = p.is_anonymous && !canModerate && p.author_id !== currentUser.id;
          const displayName = hideIdentity ? 'Siswa Anonim' : author?.full_name || 'Pengguna';
          return (
            <div key={p.id} className="surface-muted p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-1.5 font-semibold">
                  <span>{displayName}</span>
                  {author?.role === 'teacher' && (
                    <span className="bg-teal-100 text-teal-800 px-1.5 py-0.5 rounded text-[10px]">Guru</span>
                  )}
                  {p.is_anonymous && (
                    <span className="inline-flex items-center gap-0.5 bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded text-[10px]">
                      <EyeOff className="w-2.5 h-2.5" /> {canModerate ? 'Anonim (Terlihat Guru)' : 'Anonim'}
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-slate-400">{formatDateTime(p.created_at)}</span>
              </div>
              <p className="text-slate-700 whitespace-pre-wrap">{p.body}</p>
            </div>
          );
        })}
      </div>

      <form onSubmit={handleSubmit} className="space-y-2">
        <div className="flex gap-2">
          <input
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Tulis pertanyaan atau tanggapan..."
            className="flex-1 px-3 py-1.5 border border-slate-300 rounded-xl text-xs"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 bg-teal-600 hover:bg-teal-700 text-white px-3 py-1.5 rounded-xl text-xs font-semibold"
          >
            <Send className="w-3.5 h-3.5" /> Kirim
          </button>
        </div>
        {currentUser.role === 'student' && (
          <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={isAnonymous}
              onChange={(e) => setIsAnonymous(e.target.checked)}
              className="rounded text-teal-600"
            />
            <span>Tanya secara Anonim (identitas disembunyikan dari sesama siswa)</span>
          </label>
        )}
      </form>
    </div>
  );
};
