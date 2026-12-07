import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  GraduationCap,
  IdCard,
  KeyRound,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { AppConfig, Exam, SafeUser } from '../../types/sistaku.ts';
import { apiRequest, setAuthToken } from './api.ts';

interface LoginResponse {
  success: boolean;
  token: string;
  user: SafeUser;
  examData: Exam | null;
  viewResultsOnly: boolean;
  responseId: string | null;
  showExamResult: boolean;
}

export const LoginView: React.FC<{
  config: AppConfig;
  onLoginSuccess: (payload: LoginResponse) => void;
  prefillUserId?: string;
  prefillIsAdmin?: boolean;
  ssoBannerText?: string;
}> = ({ config, onLoginSuccess, prefillUserId = '', prefillIsAdmin = false, ssoBannerText = '' }) => {
  const [userId, setUserId] = useState(prefillUserId);
  const [password, setPassword] = useState('');
  const [pinSesi, setPinSesi] = useState('');
  const [isAdminLogin, setIsAdminLogin] = useState(prefillIsAdmin);
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [logoFailed, setLogoFailed] = useState(false);
  const [bgFailed, setBgFailed] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);
  const [setupMode, setSetupMode] = useState(false);
  const [confirmPass, setConfirmPass] = useState('');

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    apiRequest<{ success: boolean; needsAdminSetup: boolean }>('/api/auth/bootstrap-status')
      .then((res) => {
        if (res?.needsAdminSetup) {
          setNeedsAdminSetup(true);
          setIsAdminLogin(true);
          setSetupMode(true);
        }
      })
      .catch(() => {});
  }, []);

  const timeStr = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
    .format(now)
    .replace(/\./g, ':');

  const dateStr = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);

  const tzOffsetHours = Math.round(-now.getTimezoneOffset() / 60);
  const tzLabel = tzOffsetHours === 8 ? 'WITA' : tzOffsetHours === 9 ? 'WIT' : 'WIB';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (setupMode && needsAdminSetup) {
      if (password.trim().length < 8) {
        setErrorMsg('Kata sandi Admin awal minimal 8 karakter.');
        return;
      }
      if (password.trim() !== confirmPass.trim()) {
        setErrorMsg('Konfirmasi kata sandi tidak cocok.');
        return;
      }
      setLoading(true);
      try {
        const res = await apiRequest<LoginResponse>('/api/auth/claim-admin', {
          method: 'POST',
          body: {
            userId: userId.trim() || 'Superadmin',
            password: password.trim(),
          },
        });
        setAuthToken(res.token);
        onLoginSuccess(res);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat akun Admin awal.');
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    try {
      const res = await apiRequest<LoginResponse>('/api/auth/login', {
        method: 'POST',
        body: {
          userId: userId.trim(),
          password: password.trim(),
          pinSesi: isAdminLogin ? '' : pinSesi.trim(),
          isAdminLogin,
        },
      });
      setAuthToken(res.token);
      onLoginSuccess(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal masuk ke sistem.');
    } finally {
      setLoading(false);
    }
  };

  const hasValidBg = Boolean(config.app_background && !bgFailed);

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-slate-950 via-[#0b192e] to-[#0f2442] flex flex-col justify-between p-4 sm:p-6 lg:p-8 font-sans text-white relative overflow-x-hidden">
      {hasValidBg && (
        <>
          <img
            src={config.app_background}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setBgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-20"
          />
          <div className="absolute inset-0 bg-slate-950/80" />
        </>
      )}

      <div className="pointer-events-none absolute -top-28 -left-28 w-96 h-96 rounded-full bg-blue-600/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-28 -right-28 w-96 h-96 rounded-full bg-cyan-500/10 blur-3xl" />

      {/* Top Brand Header */}
      <div className="flex items-center justify-between w-full max-w-7xl mx-auto z-10 gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-cyan-500 p-0.5 shadow-lg shadow-slate-950/60 shrink-0 flex items-center justify-center overflow-hidden">
            {config.app_logo && !logoFailed ? (
              <img
                src={config.app_logo}
                alt="Logo Sekolah"
                referrerPolicy="no-referrer"
                onError={() => setLogoFailed(true)}
                className="w-full h-full object-contain bg-white rounded-[14px] p-1"
              />
            ) : (
              <GraduationCap className="w-6 h-6 text-white" />
            )}
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold tracking-wider text-white uppercase truncate">
              {config.school_name || 'SISTA ROMBEL'}
            </h2>
            <p className="text-[10px] sm:text-[11px] font-semibold text-sky-200/80 tracking-wide uppercase truncate">
              {config.app_subtitle || 'Sistem Informasi Sekolah Terpadu & CBT Nasional'}
            </p>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-slate-900/80 border border-slate-700/70 backdrop-blur-md shrink-0">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          <div className="text-right">
            <div className="flex items-center gap-1.5 justify-end">
              <span className="font-mono text-xs font-bold tracking-wider tabular-nums text-white">
                {timeStr}
              </span>
              <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-blue-500/25 text-sky-200 border border-blue-400/20">
                {tzLabel}
              </span>
            </div>
            <p className="text-[10px] text-slate-400">{dateStr}</p>
          </div>
        </div>
      </div>

      {/* Center Frosted Slate Login Card */}
      <div className="w-full flex items-center justify-center my-auto py-6 sm:py-8 z-10">
        <div className="w-full max-w-[440px] bg-slate-900/85 backdrop-blur-xl border border-slate-700/70 rounded-3xl p-7 sm:p-9 shadow-2xl shadow-slate-950/80 text-center">
          <div className="flex justify-center mb-3">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-blue-600 to-cyan-500 p-1 shadow-xl shadow-slate-950/60 flex items-center justify-center overflow-hidden">
              {config.app_logo && !logoFailed ? (
                <img
                  src={config.app_logo}
                  alt="Logo"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFailed(true)}
                  className="w-full h-full object-contain bg-white rounded-xl p-1.5"
                />
              ) : (
                <GraduationCap className="w-10 h-10 text-white" />
              )}
            </div>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight uppercase">
            {config.app_name || 'SISTAKU CBT'}
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-sky-200 mt-1">
            {config.app_subtitle || 'Portal Manajemen Rombel & Asesmen CBT'}
          </p>
          <p className="text-[11px] font-medium text-slate-400 mt-0.5 mb-5">
            Tahun Ajaran {config.academic_year || '2026/2027'}
          </p>

          {/* Mode Toggle: Siswa CBT vs Admin / Guru */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-950/80 border border-slate-800 mb-5">
            <button
              type="button"
              onClick={() => {
                setIsAdminLogin(false);
                setErrorMsg('');
              }}
              className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                !isAdminLogin
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Peserta Ujian</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsAdminLogin(true);
                setErrorMsg('');
              }}
              className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                isAdminLogin
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Admin / Guru</span>
            </button>
          </div>

          {ssoBannerText && (
            <div className="mb-4 p-3 bg-sky-950/70 border border-sky-500/40 text-sky-100 text-xs rounded-xl font-medium text-left">
              {ssoBannerText}
            </div>
          )}

          {errorMsg && (
            <div className="mb-4 p-3 bg-rose-950/70 border border-rose-500/40 text-rose-100 text-xs rounded-xl font-semibold flex items-center gap-2 text-left">
              <span className="w-2 h-2 rounded-full bg-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5 text-left">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-slate-300 mb-1.5 ml-1">
                User ID / NISN
              </label>
              <div className="relative group">
                <IdCard className="w-4 h-4 text-slate-400 group-focus-within:text-cyan-400 transition-colors absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={userId}
                  onChange={(e) => {
                    setUserId(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder={isAdminLogin ? 'Username Admin / Guru' : 'Masukkan NISN / User ID'}
                  required
                  disabled={loading}
                  className="w-full pl-11 pr-4 py-3 bg-slate-950/75 border border-slate-700/80 rounded-xl text-sm font-semibold text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 transition-all font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-slate-300 mb-1.5 ml-1">
                Kata Sandi
              </label>
              <div className="relative group">
                <Lock className="w-4 h-4 text-slate-400 group-focus-within:text-cyan-400 transition-colors absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="Masukkan kata sandi"
                  required
                  disabled={loading}
                  className="w-full pl-11 pr-11 py-3 bg-slate-950/75 border border-slate-700/80 rounded-xl text-sm font-semibold text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 transition-all font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors p-0.5 cursor-pointer"
                  tabIndex={-1}
                  title={showPass ? 'Sembunyikan Password' : 'Tampilkan Password'}
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {!isAdminLogin && (
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-amber-300/90 mb-1.5 ml-1">
                  PIN Sesi Ujian
                </label>
                <div className="relative group">
                  <KeyRound className="w-4 h-4 text-amber-300/80 group-focus-within:text-amber-200 transition-colors absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={pinSesi}
                    onChange={(e) => {
                      setPinSesi(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="Contoh: 4-BT-532"
                    required={!isAdminLogin}
                    disabled={loading}
                    className="w-full pl-11 pr-4 py-3 bg-slate-950/75 border border-amber-400/35 rounded-xl text-sm font-mono font-bold tracking-wider text-amber-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-300 focus:ring-2 focus:ring-amber-400/30 transition-all"
                  />
                </div>
              </div>
            )}

            {setupMode && needsAdminSetup && (
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-amber-300/90 mb-1.5 ml-1">
                  Konfirmasi Kata Sandi Admin (Min. 8 Karakter)
                </label>
                <div className="relative group">
                  <Lock className="w-4 h-4 text-amber-300/80 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={confirmPass}
                    onChange={(e) => {
                      setConfirmPass(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="Ulangi kata sandi Admin"
                    required
                    disabled={loading}
                    className="w-full pl-11 pr-4 py-3 bg-slate-950/75 border border-amber-400/35 rounded-xl text-sm font-mono font-semibold text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-300 focus:ring-2 focus:ring-amber-400/30 transition-all"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3.5 px-6 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-bold text-sm rounded-xl shadow-lg shadow-blue-950/50 transition-all flex items-center justify-center gap-2 cursor-pointer uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span>
                {loading
                  ? 'MEMVERIFIKASI...'
                  : setupMode && needsAdminSetup
                    ? 'BUAT AKUN ADMIN CBT'
                    : 'MASUK CBT'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Sesi Ujian Terproteksi Token &amp; Server
            </span>
            {needsAdminSetup && (
              <button
                type="button"
                onClick={() => {
                  setSetupMode((v) => !v);
                  setErrorMsg('');
                }}
                className="text-amber-300 hover:text-amber-200 font-bold underline cursor-pointer"
              >
                {setupMode ? 'Login Reguler' : 'Setup Admin Awal'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Footer Copyright */}
      <div className="text-center text-[11px] text-slate-400 font-medium pb-1 space-y-0.5 z-10">
        <p>&copy; 2026 {config.school_name || 'SISTA ROMBEL & CBT'}</p>
        <p className="text-[10px] text-slate-500">All Rights Reserved | Terintegrasi SISTA ROMBEL</p>
      </div>
    </div>
  );
};
