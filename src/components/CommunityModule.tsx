import React, { useState } from 'react';
import { Calendar, Megaphone, Pencil, Pin, Plus, Trash2 } from 'lucide-react';
import { useLms } from '../context/LmsContext';
import type { Announcement } from '../types/lms';
import { formatDateTime, uid } from '../utils/formatters';

export const CommunityModule: React.FC = () => {
  const { store, currentUser, mutateStore } = useLms();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [classId, setClassId] = useState<string>('all');
  const [isPinned, setIsPinned] = useState(false);

  if (!currentUser) return null;
  const canPost = currentUser.role === 'admin' || currentUser.role === 'teacher';

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setBody('');
    setClassId('all');
    setIsPinned(false);
  };

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    const existing = editingId ? store.announcements.find((a) => a.id === editingId) : undefined;
    const item: Announcement = {
      id: existing?.id || uid('ann'),
      author_id: existing?.author_id || currentUser.id,
      class_id: classId === 'all' ? null : classId,
      title: title.trim(),
      body: body.trim(),
      is_pinned: isPinned,
      created_at: existing?.created_at || new Date().toISOString(),
    };
    await mutateStore(
      'announcements',
      (prev) => (existing ? prev.map((a) => (a.id === item.id ? item : a)) : [item, ...prev]),
      { operation: 'upsert', payload: item as unknown as Record<string, unknown> },
      { action: existing ? 'UPDATE_ANNOUNCEMENT' : 'CREATE_ANNOUNCEMENT', entity_id: item.id, metadata: { title: item.title } }
    );
    resetForm();
  };

  const startEdit = (ann: Announcement) => {
    setEditingId(ann.id);
    setTitle(ann.title);
    setBody(ann.body);
    setClassId(ann.class_id || 'all');
    setIsPinned(ann.is_pinned);
  };

  const handleDelete = async (ann: Announcement) => {
    if (!window.confirm(`Hapus pengumuman "${ann.title}"?`)) return;
    await mutateStore(
      'announcements',
      (prev) => prev.filter((a) => a.id !== ann.id),
      { operation: 'delete', payload: { id: ann.id } },
      { action: 'DELETE_ANNOUNCEMENT', entity_id: ann.id, metadata: { title: ann.title } }
    );
    if (editingId === ann.id) resetForm();
  };

  // Combine upcoming assignment deadlines & quiz windows into Academic Calendar Agenda
  const agendaItems = [
    ...store.assignments.map((a) => ({
      id: a.id,
      type: 'Tenggat Tugas',
      title: a.title,
      date: a.due_at,
      badge: 'bg-amber-100 text-amber-800',
    })),
    ...store.quizzes.map((q) => ({
      id: q.id,
      type: `Ulangan (${q.category})`,
      title: q.title,
      date: q.close_at,
      badge: 'bg-indigo-100 text-indigo-800',
    })),
  ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  return (
    <div className="grid lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-4">
        {canPost && (
          <form onSubmit={handlePost} className="surface-card bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-teal-600" /> {editingId ? 'Edit Pengumuman' : 'Buat Pengumuman'}
              </h3>
              {editingId && (
                <button type="button" onClick={resetForm} className="text-xs text-slate-500 hover:underline">
                  Batal Edit
                </button>
              )}
            </div>
            <div className="grid sm:grid-cols-3 gap-2">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Judul pengumuman"
                className="sm:col-span-2 px-3 py-2 border rounded-xl text-xs"
                required
              />
              <select value={classId} onChange={(e) => setClassId(e.target.value)} className="px-2 py-2 border rounded-xl text-xs">
                <option value="all">Semua Kelas (Sekolah)</option>
                {store.classes.map((c) => (
                  <option key={c.id} value={c.id}>Kelas {c.name}</option>
                ))}
              </select>
            </div>
            <textarea
              rows={2}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Isi pengumuman..."
              className="w-full p-2.5 border rounded-xl text-xs"
              required
            />
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs">
                <input type="checkbox" checked={isPinned} onChange={(e) => setIsPinned(e.target.checked)} />
                <span>Sematkan di Beranda (Pinned)</span>
              </label>
              <button type="submit" className="bg-teal-600 text-white px-4 py-1.5 rounded-xl text-xs font-semibold">
                {editingId ? 'Simpan Perubahan' : 'Terbitkan'}
              </button>
            </div>
          </form>
        )}

        <div className="space-y-3">
          {store.announcements.map((ann) => {
            const author = store.profiles.find((p) => p.id === ann.author_id);
            const cls = store.classes.find((c) => c.id === ann.class_id);
            return (
              <div key={ann.id} className="surface-card bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700">
                    <Megaphone className="w-3.5 h-3.5" />
                    {cls ? `Kelas ${cls.name}` : 'Pengumuman Sekolah'}
                  </span>
                  <div className="flex items-center gap-2">
                    {ann.is_pinned && (
                      <span className="inline-flex items-center gap-1 text-[11px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-semibold">
                        <Pin className="w-3 h-3" /> Disematkan
                      </span>
                    )}
                    {canPost && (
                      <>
                        <button
                          type="button"
                          onClick={() => startEdit(ann)}
                          className="p-1 text-slate-600 hover:bg-slate-100 rounded-lg"
                          title="Edit Pengumuman"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(ann)}
                          className="p-1 text-rose-500 hover:bg-rose-50 rounded-lg"
                          title="Hapus Pengumuman"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <h4 className="font-bold text-base">{ann.title}</h4>
                <p className="text-sm text-slate-700 whitespace-pre-wrap">{ann.body}</p>
                <div className="text-[11px] text-slate-400">
                  Oleh {author?.full_name || 'Admin'} • {formatDateTime(ann.created_at)}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Academic Calendar Agenda */}
      <div className="surface-card bg-white rounded-2xl border border-slate-200 p-5 space-y-3 h-fit">
        <h3 className="font-bold text-sm flex items-center gap-2">
          <Calendar className="w-4 h-4 text-teal-600" /> Kalender Akademik & Tenggat
        </h3>
        <div className="space-y-2.5">
          {agendaItems.map((ag) => (
            <div key={ag.id} className="surface-muted p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${ag.badge}`}>
                {ag.type}
              </span>
              <div className="font-semibold text-xs">{ag.title}</div>
              <div className="text-[11px] text-slate-500">{formatDateTime(ag.date)}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
