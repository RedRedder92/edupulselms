import React, { useState } from 'react';
import { Eye, EyeOff, GraduationCap, Lock, Mail } from 'lucide-react';
import { useLms } from '../context/LmsContext';
import { SCHOOL_CONFIG } from '../services/supabaseClient';

export const LoginPage: React.FC = () => {
  const { loginWithEmail, loginWithGoogle, isLiveSupabase } = useLms();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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

          <div className="mt-8 pt-6 border-t border-teal-600/60 text-xs text-teal-100/90 space-y-1">
            <div className="font-semibold text-white">{SCHOOL_CONFIG.name}</div>
            <div>{SCHOOL_CONFIG.address}</div>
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
            <p className="text-sm text-slate-500 mt-1">Masukkan email dan kata sandi akun sekolah Anda.</p>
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
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-10 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                  placeholder="Masukkan kata sandi"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-2.5 p-0.5 text-slate-400 hover:text-slate-700"
                  title={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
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
