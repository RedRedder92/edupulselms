import React, { useState } from 'react';
import { Archive, Check, Copy, KeyRound, Plus, Trash2, Upload, UserCheck, UserPlus, UserX, X } from 'lucide-react';
import { useLms } from '../context/LmsContext';
import { createEphemeralSupabaseClient, isSupabaseConfigured } from '../services/supabaseClient';
import type { Profile, UserRole } from '../types/lms';
import { uid } from '../utils/formatters';

export const OrgManager: React.FC = () => {
  const { store, currentUser, mutateStore } = useLms();
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [feedback, setFeedback] = useState('');

  // Admin form states
  const [yearName, setYearName] = useState('2027/2028');
  const [yearSem, setYearSem] = useState<'Ganjil' | 'Genap'>('Ganjil');
  const [className, setClassName] = useState('');
  const [gradeLevel, setGradeLevel] = useState('10');
  const [subCode, setSubCode] = useState('');
  const [subName, setSubName] = useState('');
  const [subKkm, setSubKkm] = useState(75);
  const [mapClassId, setMapClassId] = useState(store.classes[0]?.id || '');
  const [mapSubId, setMapSubId] = useState(store.subjects[0]?.id || '');
  const [mapTeacherId, setMapTeacherId] = useState(
    store.profiles.find((p) => p.role === 'teacher')?.id || ''
  );

  // User creation & bulk CSV import
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('123456');
  const [newUserRole, setNewUserRole] = useState<UserRole>('student');
  const [bulkText, setBulkText] = useState('');
  const [bulkClassId, setBulkClassId] = useState(store.classes[0]?.id || '');
  const [bulkDefaultPassword, setBulkDefaultPassword] = useState('siswa123');

  if (!currentUser) return null;
  const isAdmin = currentUser.role === 'admin';

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3500);
  };

  // Student join by code
  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cls = store.classes.find((c) => c.join_code.toUpperCase() === joinCodeInput.trim().toUpperCase());
    if (!cls) return notify('Kode kelas tidak ditemukan.');
    const already = store.class_enrollments.some((en) => en.class_id === cls.id && en.student_id === currentUser.id);
    if (already) return notify(`Anda sudah terdaftar di kelas ${cls.name}.`);
    const enrollment = {
      id: uid('enr'),
      class_id: cls.id,
      student_id: currentUser.id,
      enrolled_at: new Date().toISOString(),
    };
    await mutateStore(
      'class_enrollments',
      (prev) => [...prev, enrollment],
      { operation: 'upsert', payload: enrollment },
      { action: 'JOIN_CLASS', entity_id: cls.id, metadata: { class_name: cls.name } }
    );
    setJoinCodeInput('');
    notify(`Berhasil bergabung ke kelas ${cls.name}!`);
  };

  const handleActivateYear = async (id: string) => {
    await mutateStore(
      'academic_years',
      (prev) =>
        prev.map((ay) => ({
          ...ay,
          is_active: ay.id === id,
          is_archived: ay.id !== id ? true : false,
        })),
      undefined,
      { action: 'ACTIVATE_ACADEMIC_YEAR', entity_id: id }
    );
    notify('Tahun ajaran aktif diperbarui; periode sebelumnya otomatis diarsipkan.');
  };

  const handleAddYear = async (e: React.FormEvent) => {
    e.preventDefault();
    const item = { id: uid('ay'), name: yearName, semester: yearSem, is_active: false, is_archived: false };
    await mutateStore('academic_years', (prev) => [...prev, item], { operation: 'upsert', payload: item });
    notify('Tahun ajaran baru ditambahkan.');
  };

  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeAy = store.academic_years.find((a) => a.is_active) || store.academic_years[0];
    if (!activeAy || !className.trim()) return;
    const code = `${className.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 5)}-${Math.floor(10 + Math.random() * 89)}`;
    const item = {
      id: uid('cls'),
      academic_year_id: activeAy.id,
      name: className.trim(),
      grade_level: gradeLevel,
      join_code: code,
    };
    await mutateStore('classes', (prev) => [...prev, item], { operation: 'upsert', payload: item });
    setClassName('');
    notify(`Kelas ${item.name} dibuat (Kode: ${code}).`);
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subCode.trim() || !subName.trim()) return;
    const item = { id: uid('sub'), code: subCode.trim().toUpperCase(), name: subName.trim(), kkm: Number(subKkm) || 75 };
    await mutateStore('subjects', (prev) => [...prev, item], { operation: 'upsert', payload: item });
    setSubCode('');
    setSubName('');
    notify(`Mata pelajaran ${item.name} ditambahkan.`);
  };

  const handleDeleteSubject = async (subId: string, subNameToDelete: string) => {
    if (!window.confirm(`Hapus mata pelajaran "${subNameToDelete}" beserta pemetaannya di semua kelas?`)) return;
    await mutateStore(
      'subjects',
      (prev) => prev.filter((s) => s.id !== subId),
      { operation: 'delete', payload: { id: subId } },
      { action: 'DELETE_SUBJECT', entity_id: subId, metadata: { subject_name: subNameToDelete } }
    );
    await mutateStore('class_subjects', (prev) => prev.filter((cs) => cs.subject_id !== subId));
    notify(`Mata pelajaran ${subNameToDelete} berhasil dihapus.`);
  };

  const handleMapTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mapClassId || !mapSubId || !mapTeacherId) return;
    const exists = store.class_subjects.some((cs) => cs.class_id === mapClassId && cs.subject_id === mapSubId);
    if (exists) return notify('Pemetaan kelas & mapel tersebut sudah ada.');
    const item = {
      id: uid('cs'),
      class_id: mapClassId,
      subject_id: mapSubId,
      teacher_id: mapTeacherId,
      weight_assignment: 30,
      weight_quiz: 30,
      weight_midterm: 20,
      weight_final: 20,
    };
    await mutateStore('class_subjects', (prev) => [...prev, item], { operation: 'upsert', payload: item });
    notify('Guru berhasil dipetakan ke kelas & mata pelajaran.');
  };

  const handleToggleUserStatus = async (user: Profile) => {
    const updated = { ...user, is_active: !user.is_active };
    await mutateStore(
      'profiles',
      (prev) => prev.map((p) => (p.id === user.id ? updated : p)),
      { operation: 'upsert', payload: updated as unknown as Record<string, unknown> },
      { action: 'TOGGLE_USER_STATUS', entity_id: user.id, metadata: { is_active: updated.is_active } }
    );
    notify(`Status akun ${user.full_name} diubah menjadi ${updated.is_active ? 'Aktif' : 'Nonaktif'}.`);
  };

  const handleResetPassword = async (user: Profile) => {
    const updated = { ...user, password_demo: 'reset123' };
    await mutateStore(
      'profiles',
      (prev) => prev.map((p) => (p.id === user.id ? updated : p)),
      undefined,
      { action: 'ADMIN_RESET_PASSWORD', entity_id: user.id, metadata: { target_email: user.email } }
    );
    notify(`Kata sandi ${user.full_name} direset menjadi "reset123".`);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserName.trim() || !newUserEmail.trim()) return;
    const pwd = newUserPassword.trim() || '123456';
    if (pwd.length < 6) {
      return notify('Kata sandi minimal 6 karakter.');
    }

    const emailClean = newUserEmail.trim().toLowerCase();
    let userId = uid('u');

    if (isSupabaseConfigured) {
      const tempClient = createEphemeralSupabaseClient();
      if (tempClient) {
        const { data, error } = await tempClient.auth.signUp({
          email: emailClean,
          password: pwd,
          options: {
            data: { full_name: newUserName.trim(), role: newUserRole },
          },
        });
        if (error) {
          return notify(`Gagal membuat akun di Supabase Auth: ${error.message}`);
        }
        if (data.user) {
          userId = data.user.id;
        }
      }
    }

    const item: Profile = {
      id: userId,
      full_name: newUserName.trim(),
      email: emailClean,
      role: newUserRole,
      is_active: true,
      theme_pref: 'light',
      notify_deadline: true,
      password_demo: pwd,
      created_at: new Date().toISOString(),
    };
    const { password_demo: _omit, ...supabasePayload } = item;
    await mutateStore('profiles', (prev) => [...prev, item], {
      operation: 'upsert',
      payload: supabasePayload as unknown as Record<string, unknown>,
    });
    setNewUserName('');
    setNewUserEmail('');
    setNewUserPassword('123456');
    notify(`Akun ${item.full_name} (${emailClean}) dibuat dengan password: "${pwd}"`);
  };

  const handleBulkImport = async () => {
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const fallbackPwd = bulkDefaultPassword.trim() || 'siswa123';
    if (fallbackPwd.length < 6) {
      return notify('Password default minimal 6 karakter.');
    }

    const newProfiles: Profile[] = [];
    const newEnrollments: typeof store.class_enrollments = [];
    const authErrors: string[] = [];

    for (const line of lines) {
      const cols = line.split(/[,;\t]/).map((c) => c.trim());
      if (cols.length < 2) continue;
      const [fullName, email, nis, rowPassword] = cols;
      if (!email.includes('@')) continue;

      const emailClean = email.toLowerCase();
      const pwd = (rowPassword && rowPassword.length >= 6 ? rowPassword : fallbackPwd);

      let existing = store.profiles.find((p) => p.email.toLowerCase() === emailClean);
      if (!existing) {
        let userId = uid('u');
        if (isSupabaseConfigured) {
          const tempClient = createEphemeralSupabaseClient();
          if (tempClient) {
            const { data, error } = await tempClient.auth.signUp({
              email: emailClean,
              password: pwd,
              options: { data: { full_name: fullName, role: 'student' } },
            });
            if (error) {
              authErrors.push(`${emailClean}: ${error.message}`);
              continue;
            }
            if (data.user) userId = data.user.id;
          }
        }

        existing = {
          id: userId,
          full_name: fullName,
          email: emailClean,
          role: 'student',
          nip_nis: nis || '',
          is_active: true,
          theme_pref: 'light',
          notify_deadline: true,
          password_demo: pwd,
          created_at: new Date().toISOString(),
        };
        newProfiles.push(existing);
      }

      if (bulkClassId) {
        const alreadyEnrolled = store.class_enrollments.some(
          (en) => en.class_id === bulkClassId && en.student_id === existing!.id
        );
        if (!alreadyEnrolled) {
          newEnrollments.push({
            id: uid('enr'),
            class_id: bulkClassId,
            student_id: existing.id,
            enrolled_at: new Date().toISOString(),
          });
        }
      }
    }

    for (const p of newProfiles) {
      const { password_demo: _omit, ...supabasePayload } = p;
      await mutateStore('profiles', (prev) => [...prev, p], {
        operation: 'upsert',
        payload: supabasePayload as unknown as Record<string, unknown>,
      });
    }
    for (const enr of newEnrollments) {
      await mutateStore('class_enrollments', (prev) => [...prev, enr], {
        operation: 'upsert',
        payload: enr as unknown as Record<string, unknown>,
      });
    }
    if (newEnrollments.length > 0) {
      await mutateStore(
        'activity_logs',
        (logs) => [
          {
            id: uid('log'),
            actor_id: currentUser.id,
            actor_name: currentUser.full_name,
            action: 'BULK_IMPORT_STUDENTS',
            entity_type: 'class_enrollments',
            metadata: { count: newEnrollments.length },
            created_at: new Date().toISOString(),
          },
          ...logs,
        ]
      );
    }

    setBulkText('');
    const errNote = authErrors.length > 0 ? ` (${authErrors.length} gagal: ${authErrors[0]})` : '';
    notify(
      `Impor massal selesai: ${newProfiles.length} akun baru (password default: "${fallbackPwd}") & ${newEnrollments.length} pendaftaran kelas.${errNote}`
    );
  };

  const handleDeleteClass = async (clsId: string, clsName: string) => {
    if (!window.confirm(`Hapus kelas "${clsName}" beserta pemetaan mapel & pendaftaran siswanya?`)) return;
    await mutateStore(
      'classes',
      (prev) => prev.filter((c) => c.id !== clsId),
      { operation: 'delete', payload: { id: clsId } },
      { action: 'DELETE_CLASS', entity_id: clsId, metadata: { class_name: clsName } }
    );
    await mutateStore('class_subjects', (prev) => prev.filter((cs) => cs.class_id !== clsId));
    await mutateStore('class_enrollments', (prev) => prev.filter((en) => en.class_id !== clsId));
    notify(`Kelas ${clsName} berhasil dihapus.`);
  };

  const handleDeleteClassSubject = async (csId: string, label: string) => {
    if (!window.confirm(`Hapus mata pelajaran "${label}" dari kelas ini?`)) return;
    await mutateStore(
      'class_subjects',
      (prev) => prev.filter((cs) => cs.id !== csId),
      { operation: 'delete', payload: { id: csId } },
      { action: 'DELETE_CLASS_SUBJECT', entity_id: csId, metadata: { label } }
    );
    notify(`Mapel ${label} dihapus dari kelas.`);
  };

  const handleDeleteUser = async (user: Profile) => {
    if (user.id === currentUser.id) {
      return notify('Tidak dapat menghapus akun Anda sendiri yang sedang aktif login.');
    }
    if (!window.confirm(`Hapus akun "${user.full_name}" (${user.email})?`)) return;
    await mutateStore(
      'profiles',
      (prev) => prev.filter((p) => p.id !== user.id),
      { operation: 'delete', payload: { id: user.id } },
      { action: 'DELETE_USER', entity_id: user.id, metadata: { email: user.email } }
    );
    await mutateStore('class_enrollments', (prev) => prev.filter((en) => en.student_id !== user.id));
    notify(`Akun ${user.full_name} berhasil dihapus.`);
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-sm font-medium">
          {feedback}
        </div>
      )}

      {/* Student Join by Code */}
      {currentUser.role === 'student' && (
        <div className="surface-card bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="font-bold text-sm mb-2">Gabung Kelas Menggunakan Kode Kelas</h3>
          <form onSubmit={handleJoinByCode} className="flex flex-col sm:flex-row gap-3">
            <input
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value)}
              placeholder="Masukkan Kode Kelas (contoh: XIPA2-26)"
              className="flex-1 px-3 py-2 border border-slate-300 rounded-xl text-sm uppercase"
            />
            <button type="submit" className="bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-xl text-sm font-semibold">
              Gabung Kelas
            </button>
          </form>
        </div>
      )}

      {/* Classes & Join Codes */}
      <div className="surface-card bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-base">Daftar Kelas & Pemetaan Mata Pelajaran</h3>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          {store.classes.map((cls) => {
            const ay = store.academic_years.find((a) => a.id === cls.academic_year_id);
            const enrolledCount = store.class_enrollments.filter((e) => e.class_id === cls.id).length;
            const maps = store.class_subjects.filter((cs) => cs.class_id === cls.id);
            const inviteUrl = `${window.location.origin}/?join=${cls.join_code}`;
            return (
              <div key={cls.id} className="surface-muted p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-bold text-sm">{cls.name} (Tingkat {cls.grade_level})</div>
                    <div className="text-xs text-slate-500">
                      TA {ay?.name} {ay?.semester} • {enrolledCount} Siswa
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(inviteUrl);
                        notify(`Tautan undangan kelas ${cls.name} disalin!`);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-mono bg-white border border-slate-300 px-2.5 py-1 rounded-lg hover:bg-slate-100"
                      title="Salin tautan undangan"
                    >
                      <Copy className="w-3 h-3" /> {cls.join_code}
                    </button>
                    {isAdmin && (
                      <button
                        onClick={() => handleDeleteClass(cls.id, cls.name)}
                        className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                        title={`Hapus kelas ${cls.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {maps.map((m) => {
                    const sub = store.subjects.find((s) => s.id === m.subject_id);
                    const tch = store.profiles.find((p) => p.id === m.teacher_id);
                    const label = `${sub?.name || 'Mapel'} (${tch?.full_name.split(',')[0] || '-'})`;
                    return (
                      <span
                        key={m.id}
                        className="inline-flex items-center gap-1 text-[11px] bg-teal-50 text-teal-800 border border-teal-200 px-2 py-0.5 rounded-md"
                      >
                        <span>{label}</span>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeleteClassSubject(m.id, `${sub?.name || 'Mapel'} di ${cls.name}`)}
                            className="text-rose-500 hover:text-rose-700"
                            title="Hapus mapel dari kelas"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Admin Controls */}
      {isAdmin && (
        <>
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Academic Years */}
            <div className="surface-card bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <h3 className="font-bold text-sm">Tahun Ajaran & Arsip Periode</h3>
              <div className="space-y-2">
                {store.academic_years.map((ay) => (
                  <div key={ay.id} className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 text-xs">
                    <div>
                      <span className="font-bold">{ay.name} — {ay.semester}</span>
                      {ay.is_archived && (
                        <span className="ml-2 inline-flex items-center gap-1 text-slate-500">
                          <Archive className="w-3 h-3" /> Diarsipkan
                        </span>
                      )}
                    </div>
                    {ay.is_active ? (
                      <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-semibold">
                        <Check className="w-3 h-3" /> Aktif
                      </span>
                    ) : (
                      <button
                        onClick={() => handleActivateYear(ay.id)}
                        className="text-teal-600 font-semibold hover:underline"
                      >
                        Aktifkan
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <form onSubmit={handleAddYear} className="flex gap-2">
                <input value={yearName} onChange={(e) => setYearName(e.target.value)} className="flex-1 px-3 py-1.5 border rounded-lg text-xs" placeholder="2027/2028" />
                <select value={yearSem} onChange={(e) => setYearSem(e.target.value as 'Ganjil' | 'Genap')} className="px-2 py-1.5 border rounded-lg text-xs">
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </select>
                <button type="submit" className="bg-teal-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold">
                  <Plus className="w-3.5 h-3.5 inline" /> Tambah
                </button>
              </form>
            </div>

            {/* Add Class & Subject + Teacher Mapping */}
            <div className="surface-card bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <h3 className="font-bold text-sm">Tambah Kelas, Mapel & Penugasan Guru</h3>
              <form onSubmit={handleAddClass} className="flex gap-2">
                <input value={className} onChange={(e) => setClassName(e.target.value)} placeholder="Nama Kelas (mis. XI-IPA-1)" className="flex-1 px-3 py-1.5 border rounded-lg text-xs" />
                <input value={gradeLevel} onChange={(e) => setGradeLevel(e.target.value)} placeholder="Tingkat" className="w-16 px-2 py-1.5 border rounded-lg text-xs" />
                <button type="submit" className="bg-teal-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold">+ Kelas</button>
              </form>
              <form onSubmit={handleAddSubject} className="flex gap-2">
                <input value={subCode} onChange={(e) => setSubCode(e.target.value)} placeholder="Kode (BIO-10)" className="w-24 px-2 py-1.5 border rounded-lg text-xs" />
                <input value={subName} onChange={(e) => setSubName(e.target.value)} placeholder="Nama Mata Pelajaran" className="flex-1 px-3 py-1.5 border rounded-lg text-xs" />
                <input type="number" value={subKkm} onChange={(e) => setSubKkm(Number(e.target.value))} className="w-16 px-2 py-1.5 border rounded-lg text-xs" title="KKM" />
                <button type="submit" className="bg-slate-800 text-white px-3 py-1.5 rounded-lg text-xs font-semibold">+ Mapel</button>
              </form>
              <form onSubmit={handleMapTeacher} className="grid grid-cols-4 gap-2">
                <select value={mapClassId} onChange={(e) => setMapClassId(e.target.value)} className="px-2 py-1.5 border rounded-lg text-xs">
                  {store.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select value={mapSubId} onChange={(e) => setMapSubId(e.target.value)} className="px-2 py-1.5 border rounded-lg text-xs">
                  {store.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <select value={mapTeacherId} onChange={(e) => setMapTeacherId(e.target.value)} className="px-2 py-1.5 border rounded-lg text-xs">
                  {store.profiles.filter((p) => p.role === 'teacher').map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
                </select>
                <button type="submit" className="bg-indigo-600 text-white px-2 py-1.5 rounded-lg text-xs font-semibold">Petakan</button>
              </form>
              <div className="pt-2 border-t border-slate-100">
                <div className="text-[11px] font-semibold text-slate-500 mb-1.5">Daftar Mata Pelajaran ({store.subjects.length})</div>
                <div className="flex flex-wrap gap-1.5">
                  {store.subjects.map((s) => (
                    <span key={s.id} className="inline-flex items-center gap-1.5 text-[11px] bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg border border-slate-200">
                      <span>{s.code} • {s.name} (KKM {s.kkm})</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteSubject(s.id, s.name)}
                        className="text-rose-500 hover:text-rose-700"
                        title={`Hapus mapel ${s.name}`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* User Management & Bulk Import */}
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 surface-card bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-sm">Manajemen Akun Pengguna</h3>
                <form onSubmit={handleCreateUser} className="flex flex-wrap gap-2">
                  <input value={newUserName} onChange={(e) => setNewUserName(e.target.value)} placeholder="Nama lengkap" className="px-2.5 py-1 border rounded-lg text-xs" required />
                  <input type="email" value={newUserEmail} onChange={(e) => setNewUserEmail(e.target.value)} placeholder="Email" className="px-2.5 py-1 border rounded-lg text-xs" required />
                  <input type="text" value={newUserPassword} onChange={(e) => setNewUserPassword(e.target.value)} placeholder="Password (min 6)" className="w-32 px-2.5 py-1 border rounded-lg text-xs" minLength={6} required />
                  <select value={newUserRole} onChange={(e) => setNewUserRole(e.target.value as UserRole)} className="px-2 py-1 border rounded-lg text-xs">
                    <option value="student">Siswa</option>
                    <option value="teacher">Guru</option>
                    <option value="admin">Admin</option>
                  </select>
                  <button type="submit" className="inline-flex items-center gap-1 bg-teal-600 text-white px-3 py-1 rounded-lg text-xs font-semibold">
                    <UserPlus className="w-3.5 h-3.5" /> Tambah
                  </button>
                </form>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b text-left text-slate-500">
                      <th className="py-2">Nama</th>
                      <th className="py-2">Email</th>
                      <th className="py-2">Peran</th>
                      <th className="py-2">Status</th>
                      <th className="py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {store.profiles.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2 font-medium">{u.full_name}</td>
                        <td className="py-2 text-slate-500">{u.email}</td>
                        <td className="py-2 uppercase font-semibold text-[11px]">{u.role}</td>
                        <td className="py-2">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${u.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'}`}>
                            {u.is_active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="py-2 text-right space-x-2">
                          <button
                            onClick={() => handleToggleUserStatus(u)}
                            className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900"
                            title="Aktif/Nonaktifkan"
                          >
                            {u.is_active ? <UserX className="w-3.5 h-3.5 text-rose-600" /> : <UserCheck className="w-3.5 h-3.5 text-emerald-600" />}
                          </button>
                          <button
                            onClick={() => handleResetPassword(u)}
                            className="inline-flex items-center gap-1 text-amber-700 hover:text-amber-900"
                            title="Reset Password"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteUser(u)}
                            className="inline-flex items-center gap-1 text-rose-500 hover:text-rose-700"
                            title="Hapus Akun"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="surface-card bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="font-bold text-sm flex items-center gap-1.5">
                <Upload className="w-4 h-4 text-teal-600" /> Impor Massal Siswa (CSV / Copy-Paste)
              </h3>
              <p className="text-[11px] text-slate-500">
                Format per baris: <code>Nama Lengkap, email@sekolah.sch.id, NIS, Password (opsional)</code>
              </p>
              <div className="grid grid-cols-2 gap-2">
                <select value={bulkClassId} onChange={(e) => setBulkClassId(e.target.value)} className="px-2.5 py-1.5 border rounded-lg text-xs">
                  {store.classes.map((c) => <option key={c.id} value={c.id}>Kelas: {c.name}</option>)}
                </select>
                <input
                  type="text"
                  value={bulkDefaultPassword}
                  onChange={(e) => setBulkDefaultPassword(e.target.value)}
                  placeholder="Password default"
                  title="Password default jika kolom ke-4 kosong"
                  className="px-2.5 py-1.5 border rounded-lg text-xs"
                />
              </div>
              <textarea
                rows={5}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={'Budi Junior, budi.jr@sekolah.sch.id, 20261010, rahasia123\nSinta Dewi, sinta@sekolah.sch.id, 20261011'}
                className="w-full p-2.5 border rounded-xl text-xs font-mono"
              />
              <button
                type="button"
                onClick={handleBulkImport}
                className="w-full bg-teal-600 hover:bg-teal-700 text-white py-2 rounded-xl text-xs font-semibold"
              >
                Proses Impor Massal
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
