import React, { useState } from 'react';
import { BookOpen, GraduationCap, Lock, Mail, ShieldCheck, Users } from 'lucide-react';
import { useLms } from '../context/LmsContext';
import { SCHOOL_CONFIG } from '../services/supabaseClient';

export const LoginPage: React.FC = () => {
  const { loginWithEmail, loginDemoRole, loginWithGoogle, isLiveSupabase } = useLms();
  const [email, setEmail] = useState('budi.guru@sekolah.sch.id');
  const [password, setPassword] = useState('guru123');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const res = await loginWithEmail(email, password);
    if (!res.ok) setError(res.error || 'Gagal masuk.');
    setBusy(false);
  };

  const handleGoogle = async () => {
    setError('');
    const res = await loginWithGoogle();
    if (!res.ok) setError(res.error || 'Google OAuth belum dikonfigurasi.');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-900 via-teal-800 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl grid md:grid-cols-2 bg-white rounded-2xl shadow-2xl overflow-hidden">
        {/* Left Branding Panel */}
        <div className="bg-teal-700 text-white p-8 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2.5 bg-teal-600/60 px-3 py-1.5 rounded-full text-xs font-medium mb-6">
              <GraduationCap className="w-4 h-4" />
              <span>PWA Offline-First • Ekosistem Supabase</span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight mb-3">EduPulse LMS</h1>
            <p className="text-teal-100 text-sm leading-relaxed">
              {SCHOOL_CONFIG.name} — Platform pembelajaran modern, ringan, tahan koneksi lambat, dilengkapi Bank Soal KaTeX,
              Anti-Cheating Ujian, Absensi, Jurnal Mengajar, dan Buku Nilai Terpadu.
            </p>
          </div>

          <div className="mt-8 space-y-3">
            <p className="text-xs uppercase tracking-wider text-teal-200 font-semibold">
              Masuk Cepat Mode Demo (Tanpa Setup)
            </p>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => loginDemoRole('admin')}
                className="flex items-center gap-3 w-full bg-white/10 hover:bg-white/20 transition px-3.5 py-2.5 rounded-xl text-left text-sm"
              >
                <ShieldCheck className="w-4 h-4 text-amber-300 shrink-0" />
                <div>
                  <div className="font-semibold">Admin / Kepala Sekolah</div>
                  <div className="text-xs text-teal-100">Dr. Hendra Wijaya (admin@sekolah.sch.id)</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => loginDemoRole('teacher')}
                className="flex items-center gap-3 w-full bg-white/10 hover:bg-white/20 transition px-3.5 py-2.5 rounded-xl text-left text-sm"
              >
                <BookOpen className="w-4 h-4 text-emerald-300 shrink-0" />
                <div>
                  <div className="font-semibold">Guru Mata Pelajaran</div>
                  <div className="text-xs text-teal-100">Budi Santoso, S.Pd (budi.guru@sekolah.sch.id)</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => loginDemoRole('student')}
                className="flex items-center gap-3 w-full bg-white/10 hover:bg-white/20 transition px-3.5 py-2.5 rounded-xl text-left text-sm"
              >
                <Users className="w-4 h-4 text-sky-300 shrink-0" />
                <div>
                  <div className="font-semibold">Siswa (X-IPA-1)</div>
                  <div className="text-xs text-teal-100">Ani Rahmawati (ani.siswa@sekolah.sch.id)</div>
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-8 flex flex-col justify-center">
          <div className="mb-6">
            <span
              className={`inline-block text-xs font-semibold px-2.5 py-1 rounded-full mb-2 ${
                isLiveSupabase ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
              }`}
            >
              {isLiveSupabase ? 'Terhubung ke Supabase Live' : 'Mode Demo Lokal (IndexedDB)'}
            </span>
            <h2 className="text-2xl font-bold text-slate-900">Masuk ke Akun Anda</h2>
            <p className="text-sm text-slate-500 mt-1">Gunakan email sekolah atau pilih akun demo di samping.</p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">{error}</div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                  placeholder="nama@sekolah.sch.id"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kata Sandi</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                  placeholder="••••••••"
                />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Demo password: admin123 / guru123 / siswa123</p>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full bg-teal-600 hover:bg-teal-700 text-white font-semibold py-2.5 rounded-xl text-sm transition disabled:opacity-60"
            >
              {busy ? 'Memverifikasi...' : 'Masuk'}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px bg-slate-200 flex-1" />
            <span className="text-xs text-slate-400">atau</span>
            <div className="h-px bg-slate-200 flex-1" />
          </div>

          <button
            type="button"
            onClick={handleGoogle}
            className="w-full border border-slate-300 hover:bg-slate-50 text-slate-700 font-medium py-2.5 rounded-xl text-sm transition flex items-center justify-center gap-2"
          >
            <span>Masuk dengan Google OAuth2</span>
          </button>
        </div>
      </div>
    </div>
  );
};
