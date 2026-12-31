import React, { useState } from 'react';
import { BookOpen, ExternalLink, FileText, Plus, Trash2, Upload } from 'lucide-react';
import { useLms } from '../context/LmsContext';
import { formatDateTime, normalizeGoogleEmbedUrl, uid } from '../utils/formatters';
import { MathText } from './MathText';
import { DiscussionThread } from './DiscussionThread';
import { isSupabaseConfigured, SCHOOL_CONFIG, supabase } from '../services/supabaseClient';

export const MaterialsModule: React.FC = () => {
  const { store, currentUser, mutateStore } = useLms();
  const [selectedGrade, setSelectedGrade] = useState<string>('all');
  const [selectedCsId, setSelectedCsId] = useState<string>('all');
  const [showForm, setShowForm] = useState(false);
  const [msg, setMsg] = useState('');

  const [publishMode, setPublishMode] = useState<'single' | 'grade'>('single');
  const [csId, setCsId] = useState(store.class_subjects[0]?.id || '');
  const [targetGrade, setTargetGrade] = useState(store.classes[0]?.grade_level || '10');
  const [targetSubjectId, setTargetSubjectId] = useState(store.subjects[0]?.id || 'all');
  const [topic, setTopic] = useState('');
  const [title, setTitle] = useState('');
  const [contentHtml, setContentHtml] = useState('');
  const [embedUrl, setEmbedUrl] = useState('');
  const [fileObj, setFileObj] = useState<File | null>(null);
  const [activeEmbedId, setActiveEmbedId] = useState<string | null>(null);

  if (!currentUser) return null;

  const myClassIds = store.class_enrollments.filter((e) => e.student_id === currentUser.id).map((e) => e.class_id);
  const accessibleCs = store.class_subjects.filter((cs) => {
    if (currentUser.role === 'admin') return true;
    if (currentUser.role === 'teacher') return cs.teacher_id === currentUser.id;
    return myClassIds.includes(cs.class_id);
  });
  const accessibleIds = new Set(accessibleCs.map((c) => c.id));
  const gradeLevels = Array.from(new Set(store.classes.map((c) => c.grade_level))).sort();

  const materials = store.materials.filter((m) => {
    if (!accessibleIds.has(m.class_subject_id)) return false;
    if (selectedCsId !== 'all' && m.class_subject_id !== selectedCsId) return false;
    if (selectedGrade !== 'all') {
      const cs = store.class_subjects.find((c) => c.id === m.class_subject_id);
      const cls = store.classes.find((c) => c.id === cs?.class_id);
      if (cls?.grade_level !== selectedGrade) return false;
    }
    return true;
  });

  const gradeTargetCsList = accessibleCs.filter((cs) => {
    const cls = store.classes.find((c) => c.id === cs.class_id);
    if (cls?.grade_level !== targetGrade) return false;
    if (targetSubjectId !== 'all' && cs.subject_id !== targetSubjectId) return false;
    return true;
  });

  const canCreate = currentUser.role === 'admin' || currentUser.role === 'teacher';

  const handleCreateMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const targetCsIds =
      publishMode === 'grade'
        ? gradeTargetCsList.map((c) => c.id)
        : csId
        ? [csId]
        : [];

    if (targetCsIds.length === 0) {
      setMsg('Tidak ada kelas & mata pelajaran yang cocok untuk jenjang tersebut.');
      setTimeout(() => setMsg(''), 3500);
      return;
    }

    let storagePath: string | undefined;
    let attachmentName: string | undefined;
    let attachmentDataUrl: string | undefined;

    if (fileObj) {
      attachmentName = fileObj.name;
      const firstCs = store.class_subjects.find((c) => c.id === targetCsIds[0]);
      const cls = store.classes.find((c) => c.id === firstCs?.class_id);
      const sub = store.subjects.find((s) => s.id === firstCs?.subject_id);
      const ay = store.academic_years.find((a) => a.id === cls?.academic_year_id);
      const folder = `${(ay?.name || '2026-2027').replace('/', '-')}_${ay?.semester || 'Ganjil'}/${
        publishMode === 'grade' ? `Jenjang_${targetGrade}` : cls?.name || 'Kelas'
      }/${sub?.name || 'Mapel'}/Materi`;
      storagePath = `${folder}/${uid('mat')}_${fileObj.name}`;

      if (isSupabaseConfigured && supabase && navigator.onLine) {
        await supabase.storage.from(SCHOOL_CONFIG.storageBucket).upload(storagePath, fileObj, { upsert: true });
      } else {
        attachmentDataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.readAsDataURL(fileObj);
        });
      }
    }

    for (const targetId of targetCsIds) {
      const id = uid('mat');
      const item = {
        id,
        class_subject_id: targetId,
        teacher_id: currentUser.id,
        topic: topic.trim() || 'Umum',
        title: title.trim(),
        content_html: contentHtml.trim(),
        embed_url: embedUrl.trim() ? normalizeGoogleEmbedUrl(embedUrl) : undefined,
        storage_path: storagePath,
        attachment_name: attachmentName,
        attachment_data_url: attachmentDataUrl,
        is_published: true,
        created_at: new Date().toISOString(),
      };

      const { attachment_data_url: _omit, ...supabasePayload } = item;
      await mutateStore(
        'materials',
        (prev) => [item, ...prev],
        { operation: 'upsert', payload: supabasePayload as unknown as Record<string, unknown> },
        { action: 'CREATE_MATERIAL', entity_id: id, metadata: { title: item.title, mode: publishMode, grade: targetGrade } }
      );
    }

    setTopic('');
    setTitle('');
    setContentHtml('');
    setEmbedUrl('');
    setFileObj(null);
    setShowForm(false);
    setMsg(`Materi berhasil dipublikasikan ke ${targetCsIds.length} kelas.`);
    setTimeout(() => setMsg(''), 3500);
  };

  const handleDelete = async (id: string) => {
    await mutateStore(
      'materials',
      (prev) => prev.filter((m) => m.id !== id),
      { operation: 'delete', payload: { id } },
      { action: 'DELETE_MATERIAL', entity_id: id }
    );
  };

  return (
    <div className="space-y-6">
      {msg && <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-sm font-medium">{msg}</div>}

      {/* Filter & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <select
            value={selectedGrade}
            onChange={(e) => setSelectedGrade(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
          >
            <option value="all">Semua Jenjang</option>
            {gradeLevels.map((g) => (
              <option key={g} value={g}>Jenjang / Tingkat {g}</option>
            ))}
          </select>

          <select
            value={selectedCsId}
            onChange={(e) => setSelectedCsId(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
          >
            <option value="all">Semua Kelas & Mata Pelajaran</option>
            {accessibleCs.map((cs) => {
              const cls = store.classes.find((c) => c.id === cs.class_id);
              const sub = store.subjects.find((s) => s.id === cs.subject_id);
              return (
                <option key={cs.id} value={cs.id}>
                  {cls?.name} — {sub?.name}
                </option>
              );
            })}
          </select>
        </div>

        {canCreate && (
          <button
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-xl text-sm font-semibold"
          >
            <Plus className="w-4 h-4" /> {showForm ? 'Tutup Form' : 'Tambah Materi'}
          </button>
        )}
      </div>

      {/* Create Form */}
      {showForm && canCreate && (
        <form onSubmit={handleCreateMaterial} className="surface-card bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-sm">Unggah Materi Baru (Teks / Embed Slides / File Storage)</h3>
            <div className="flex rounded-xl border border-slate-200 overflow-hidden text-xs font-semibold">
              <button
                type="button"
                onClick={() => setPublishMode('single')}
                className={`px-3 py-1.5 ${publishMode === 'single' ? 'bg-teal-600 text-white' : 'bg-white text-slate-600'}`}
              >
                Per Kelas
              </button>
              <button
                type="button"
                onClick={() => setPublishMode('grade')}
                className={`px-3 py-1.5 ${publishMode === 'grade' ? 'bg-teal-600 text-white' : 'bg-white text-slate-600'}`}
              >
                Per Jenjang (Semua Kelas)
              </button>
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-3">
            {publishMode === 'single' ? (
              <select value={csId} onChange={(e) => setCsId(e.target.value)} className="px-3 py-2 border rounded-xl text-sm">
                {accessibleCs.map((cs) => {
                  const cls = store.classes.find((c) => c.id === cs.class_id);
                  const sub = store.subjects.find((s) => s.id === cs.subject_id);
                  return <option key={cs.id} value={cs.id}>{cls?.name} — {sub?.name}</option>;
                })}
              </select>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <select value={targetGrade} onChange={(e) => setTargetGrade(e.target.value)} className="px-2.5 py-2 border rounded-xl text-xs">
                  {gradeLevels.map((g) => (
                    <option key={g} value={g}>Jenjang {g}</option>
                  ))}
                </select>
                <select value={targetSubjectId} onChange={(e) => setTargetSubjectId(e.target.value)} className="px-2.5 py-2 border rounded-xl text-xs">
                  <option value="all">Semua Mapel</option>
                  {store.subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
            )}
            <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Bab / Topik (mis. Bab 2: Trigonometri)" className="px-3 py-2 border rounded-xl text-sm" required />
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Judul Materi" className="px-3 py-2 border rounded-xl text-sm" required />
          </div>
          {publishMode === 'grade' && (
            <div className="text-xs text-teal-700 bg-teal-50 border border-teal-200 px-3 py-2 rounded-xl">
              Materi akan otomatis dipublikasikan ke <strong>{gradeTargetCsList.length} kelas/mapel</strong> di Jenjang {targetGrade}.
            </div>
          )}
          <textarea
            rows={3}
            value={contentHtml}
            onChange={(e) => setContentHtml(e.target.value)}
            placeholder="Ringkasan / materi teks (mendukung rumus LaTeX $...$)"
            className="w-full p-3 border rounded-xl text-sm"
          />
          <div className="grid md:grid-cols-2 gap-3">
            <input
              value={embedUrl}
              onChange={(e) => setEmbedUrl(e.target.value)}
              placeholder="URL Embed Google Slides / Google Docs / PDF / YouTube (opsional)"
              className="px-3 py-2 border rounded-xl text-sm"
            />
            <label className="flex items-center gap-2 px-3 py-2 border border-dashed border-slate-300 rounded-xl text-xs cursor-pointer hover:bg-slate-50">
              <Upload className="w-4 h-4 text-teal-600" />
              <span className="truncate">{fileObj ? fileObj.name : 'Pilih lampiran PDF / Dokumen (opsional)'}</span>
              <input type="file" className="hidden" onChange={(e) => setFileObj(e.target.files?.[0] || null)} />
            </label>
          </div>
          <button type="submit" className="bg-teal-600 hover:bg-teal-700 text-white px-5 py-2 rounded-xl text-sm font-semibold">
            Publikasikan Materi
          </button>
        </form>
      )}

      {/* Material Cards */}
      <div className="space-y-4">
        {materials.length === 0 && (
          <div className="surface-card bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            Belum ada materi ajar untuk filter ini.
          </div>
        )}
        {materials.map((m) => {
          const cs = store.class_subjects.find((c) => c.id === m.class_subject_id);
          const cls = store.classes.find((c) => c.id === cs?.class_id);
          const sub = store.subjects.find((s) => s.id === cs?.subject_id);
          const showEmbed = activeEmbedId === m.id;

          return (
            <div key={m.id} className="surface-card bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-teal-700 font-semibold mb-1">
                    <span className="bg-teal-50 px-2 py-0.5 rounded-md border border-teal-200">{cls?.name} • {sub?.name}</span>
                    <span className="text-slate-500">{m.topic}</span>
                  </div>
                  <h3 className="font-bold text-base flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-teal-600 shrink-0" />
                    {m.title}
                  </h3>
                  <div className="text-[11px] text-slate-400 mt-0.5">Dipublikasikan {formatDateTime(m.created_at)}</div>
                </div>
                {canCreate && (
                  <button
                    onClick={() => handleDelete(m.id)}
                    className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                    title="Hapus Materi"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {m.content_html && (
                <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                  <MathText text={m.content_html} />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {m.embed_url && (
                  <button
                    onClick={() => setActiveEmbedId(showEmbed ? null : m.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 px-3 py-1.5 rounded-xl hover:bg-indigo-100"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    {showEmbed ? 'Tutup Viewer Slides/Docs' : 'Buka Viewer Google Slides / Docs'}
                  </button>
                )}
                {m.attachment_name && (
                  <a
                    href={m.attachment_data_url || '#'}
                    download={m.attachment_name}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold bg-slate-100 text-slate-700 px-3 py-1.5 rounded-xl hover:bg-slate-200"
                  >
                    <FileText className="w-3.5 h-3.5 text-teal-600" />
                    {m.attachment_name}
                  </a>
                )}
              </div>

              {showEmbed && m.embed_url && (
                <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-900 aspect-video">
                  <iframe
                    src={m.embed_url}
                    title={m.title}
                    className="w-full h-full"
                    allowFullScreen
                  />
                </div>
              )}

              <DiscussionThread classSubjectId={m.class_subject_id} refType="material" refId={m.id} />
            </div>
          );
        })}
      </div>
    </div>
  );
};
