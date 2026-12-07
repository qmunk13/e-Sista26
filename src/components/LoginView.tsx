import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, LogIn, ShieldCheck, User } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

export const LoginView: React.FC = () => {
  const { config, authReady, isLoadingData, loginWithGoogle, loginStudentCbt } = useAppStore();
  const [mode, setMode] = useState<'staff' | 'student'>('staff');
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [nowText, setNowText] = useState('');

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const hari = now.toLocaleDateString('id-ID', {
        weekday: 'long',
        day: '2-digit',
        month: 'long',
        year: 'numeric'
      });
      const jam = now.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
      setNowText(`${hari} · ${jam} WIB`);
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setSubmitting(true);
    const res = await loginWithGoogle();
    if (!res.success && res.message) {
      setErrorMsg(res.message);
    }
    setSubmitting(false);
  };

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!userId.trim() || !password || !pin.trim()) {
      setErrorMsg('ID Peserta, Password, dan PIN Ujian wajib diisi.');
      return;
    }
    setSubmitting(true);
    const res = await loginStudentCbt({ userId, password, pin });
    if (!res.success) {
      setErrorMsg(res.message || 'Gagal masuk ke sesi ujian.');
    }
    setSubmitting(false);
  };

  const quickFillStudent = (id: string) => {
    setErrorMsg('');
    setMode('student');
    setUserId(id);
    setPassword('123');
    setPin('12345');
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center p-4 bg-slate-950 overflow-hidden">
      <img
        src={config.appBackground}
        alt="Latar Sekolah"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-35"
      />
      <div className="absolute inset-0 bg-gradient-to-br from-slate-950/90 via-blue-950/80 to-slate-900/90" />

      <div className="relative z-10 w-full max-w-4xl grid md:grid-cols-5 bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200/80">
        {/* Left Branding Panel */}
        <div className="md:col-span-2 bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 text-white p-7 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl overflow-hidden bg-white p-1 border border-white/20 shrink-0">
                <img
                  src={config.appLogo}
                  alt={config.appName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover rounded-xl"
                />
              </div>
              <div>
                <h1 className="text-lg font-extrabold tracking-tight leading-tight">
                  {config.appName}
                </h1>
                <p className="text-xs text-blue-200/90 mt-0.5 leading-snug">{config.appSubtitle}</p>
              </div>
            </div>

            <div className="mt-8 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-300">
                Portal Terpadu Sekolah
              </p>
              <p className="text-sm text-slate-300 leading-relaxed">
                Platform ujian berbasis komputer (CBT), bank soal AKM 5 tipe, koreksi esai
                terintegrasi, data master siswa, akademik, dan administrasi keuangan.
              </p>
            </div>
          </div>

          <div className="mt-8 pt-5 border-t border-white/10">
            <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
              Waktu Server Lokal
            </p>
            <p className="text-xs font-mono tabular-nums text-blue-200 mt-1">{nowText}</p>
          </div>
        </div>

        {/* Right Login Form */}
        <div className="md:col-span-3 p-7 md:p-9 bg-white">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Masuk ke Sistem</h2>
              <p className="text-sm text-slate-500 mt-0.5">
                Pilih akses Portal Staf/Guru atau Peserta Ujian CBT
              </p>
            </div>
            <ShieldCheck className="w-7 h-7 text-blue-700 shrink-0" />
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('staff');
                setErrorMsg('');
              }}
              className={`py-2 px-3 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                mode === 'staff'
                  ? 'bg-white text-blue-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Admin &amp; Guru (Google)
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('student');
                setErrorMsg('');
              }}
              className={`py-2 px-3 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                mode === 'student'
                  ? 'bg-white text-blue-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Peserta Ujian (Siswa)
            </button>
          </div>

          {errorMsg && (
            <div className="mb-4 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {errorMsg}
            </div>
          )}

          {mode === 'staff' ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed">
                Gunakan akun Google resmi sekolah untuk mengelola Data Master, Jadwal Ujian, Bank
                Soal, Koreksi Esai, serta sinkronisasi dua arah dengan Google Apps Script Web App.
              </div>

              <button
                type="button"
                disabled={!authReady || isLoadingData || submitting}
                onClick={handleGoogleSignIn}
                className="w-full py-3 px-4 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-semibold text-sm rounded-xl flex items-center justify-center gap-2.5 transition-colors shadow-sm cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                {submitting || isLoadingData ? 'Memverifikasi Akun...' : 'Masuk dengan Google'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleStudentSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ID Peserta Ujian
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userId}
                    onChange={e => setUserId(e.target.value)}
                    placeholder="Contoh: SIS-001 atau SIS-004"
                    className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 bg-slate-50/50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Masukkan password peserta"
                    className="w-full pl-10 pr-10 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 bg-slate-50/50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(s => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  PIN Sesi Ujian
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={pin}
                    onChange={e => setPin(e.target.value)}
                    placeholder="Contoh: 12345"
                    className="w-full pl-10 pr-4 py-2.5 text-sm font-mono tabular-nums border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 bg-slate-50/50"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-semibold text-sm rounded-xl flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                {submitting ? 'Memverifikasi...' : 'Mulai / Masuk Ujian'}
              </button>

              <div className="pt-3 border-t border-slate-100">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Contoh Akun Peserta (Pass: 123 · PIN: 12345)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => quickFillStudent('SIS-001')}
                    className="px-2.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 text-slate-700 cursor-pointer"
                  >
                    SIS-001 (Lihat Hasil)
                  </button>
                  <button
                    type="button"
                    onClick={() => quickFillStudent('SIS-004')}
                    className="px-2.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 text-slate-700 cursor-pointer"
                  >
                    SIS-004 (Mulai Ujian)
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
