import React, { useState } from 'react';
import { Bell, KeyRound, Palette, RotateCcw, Save, User } from 'lucide-react';
import { useLms } from '../context/LmsContext';
import type { ThemePref } from '../types/lms';
import { supabase, isSupabaseConfigured } from '../services/supabaseClient';

export const ProfileSettings: React.FC = () => {
  const { currentUser, updateProfile, resetDemoData } = useLms();
  const [fullName, setFullName] = useState(currentUser?.full_name || '');
  const [nipNis, setNipNis] = useState(currentUser?.nip_nis || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [themePref, setThemePref] = useState<ThemePref>(currentUser?.theme_pref || 'light');
  const [notifyDeadline, setNotifyDeadline] = useState(currentUser?.notify_deadline ?? true);
  const [newPassword, setNewPassword] = useState('');
  const [msg, setMsg] = useState('');

  if (!currentUser) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfile({
      full_name: fullName,
      nip_nis: nipNis,
      phone,
      theme_pref: themePref,
      notify_deadline: notifyDeadline,
    });
    setMsg('Profil & preferensi berhasil disimpan.');
    setTimeout(() => setMsg(''), 3000);
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setMsg('Kata sandi minimal 6 karakter.');
      return;
    }
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setMsg(error.message);
        return;
      }
    } else {
      await updateProfile({ password_demo: newPassword });
    }
    setNewPassword('');
    setMsg('Kata sandi berhasil diperbarui.');
    setTimeout(() => setMsg(''), 3000);
  };

  return (
    <div className="max-w-3xl space-y-6">
      {msg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">{msg}</div>}

      <form onSubmit={handleSaveProfile} className="surface-card bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <h3 className="font-bold text-base flex items-center gap-2">
          <User className="w-4 h-4 text-teal-600" /> Identitas & Preferensi Tampilan
        </h3>
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Nama Lengkap</label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">NIS / NIP</label>
            <input
              value={nipNis}
              onChange={(e) => setNipNis(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Nomor Kontak / WhatsApp</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1 flex items-center gap-1">
              <Palette className="w-3.5 h-3.5" /> Mode Tampilan
            </label>
            <select
              value={themePref}
              onChange={(e) => setThemePref(e.target.value as ThemePref)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
            >
              <option value="light">Mode Terang (Default)</option>
              <option value="dark">Mode Gelap</option>
              <option value="compact">Mode Ringkas</option>
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={notifyDeadline}
            onChange={(e) => setNotifyDeadline(e.target.checked)}
            className="rounded text-teal-600"
          />
          <Bell className="w-4 h-4 text-slate-500" />
          <span>Aktifkan pengingat tenggat waktu tugas & jadwal ulangan</span>
        </label>

        <button
          type="submit"
          className="inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-xl text-sm font-semibold"
        >
          <Save className="w-4 h-4" /> Simpan Profil
        </button>
      </form>

      <form onSubmit={handlePasswordChange} className="surface-card bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <h3 className="font-bold text-base flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-teal-600" /> Ubah Kata Sandi Mandiri
        </h3>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Kata sandi baru (minimal 6 karakter)"
            className="flex-1 px-3 py-2 border border-slate-300 rounded-xl text-sm"
          />
          <button
            type="submit"
            className="bg-slate-800 hover:bg-slate-900 text-white px-4 py-2 rounded-xl text-sm font-semibold"
          >
            Perbarui Sandi
          </button>
        </div>
      </form>

      <div className="surface-card bg-white rounded-2xl border border-slate-200 p-6 flex items-center justify-between gap-4">
        <div>
          <h4 className="font-bold text-sm">Reset Data Demo Lokal (IndexedDB)</h4>
          <p className="text-xs text-slate-500">Kembalikan seluruh data contoh ke kondisi awal jika diperlukan untuk pengujian ulang.</p>
        </div>
        <button
          type="button"
          onClick={resetDemoData}
          className="inline-flex items-center gap-1.5 border border-rose-300 text-rose-700 hover:bg-rose-50 px-3 py-2 rounded-xl text-xs font-semibold shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset Demo
        </button>
      </div>
    </div>
  );
};
