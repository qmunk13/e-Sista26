import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  Database,
  Eye,
  GraduationCap,
  IdCard,
  Image as ImageIcon,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  MonitorPlay,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { AppConfig, Exam, SafeUser } from '../../types/sistaku.ts';
import { getAdminBearerToken } from '../../lib/adminSession.ts';
import { apiRequest, setAuthToken, setUnauthorizedHandler } from './api.ts';
import { LoginView } from './LoginView.tsx';
import { ExamRunnerView } from './ExamRunnerView.tsx';
import { StudentResultView } from './StudentResultView.tsx';
import { ToastStack, type ToastMessage } from './SharedUI.tsx';
import { DashboardPage } from './admin/DashboardPage.tsx';
import { ExamsPage } from './admin/ExamsPage.tsx';
import { BankSoalPage } from './admin/BankSoalPage.tsx';
import { HasilNilaiPage } from './admin/HasilNilaiPage.tsx';
import { KarakterPage } from './admin/KarakterPage.tsx';
import { KartuUjianPage, MonitorPage, UsersPage } from './admin/MonitorUsersPage.tsx';
import { ConfigPage, ImagesPage, MasterDataPage } from './admin/MediaConfigMasterPage.tsx';

export type SistakuAdminTab =
  | 'dashboard'
  | 'exams'
  | 'bank'
  | 'results'
  | 'monitor'
  | 'kartu'
  | 'users'
  | 'images'
  | 'master'
  | 'karakter'
  | 'config'
  | 'runner';

const DEFAULT_CONFIG: AppConfig = {
  app_name: 'SISTAKU CBT',
  app_subtitle: 'Ujian Sekolah Terpadu & Penilaian Karakter',
  app_logo: '',
  app_background: '',
  show_exam_result: true,
};

function readErpPrefillHint(): { userId: string; isAdmin: boolean; bannerText: string } {
  try {
    const raw = sessionStorage.getItem('authenticated_user') || localStorage.getItem('authenticated_user');
    if (!raw) return { userId: '', isAdmin: false, bannerText: '' };
    const parsed = JSON.parse(raw) as {
      username?: string;
      nipNisn?: string;
      userId?: string;
      id?: string;
      nama?: string;
      name?: string;
      role?: string;
      roleId?: string;
    };
    const roleUpper = String(parsed.role || parsed.roleId || '').toUpperCase();
    const isStudent = roleUpper.includes('SISWA') || roleUpper === 'RL-026';
    const userId = String(parsed.username || parsed.nipNisn || parsed.userId || '').trim();
    const displayName = String(parsed.nama || parsed.name || userId).trim();
    if (!userId) return { userId: '', isAdmin: !isStudent, bannerText: '' };
    return {
      userId,
      isAdmin: !isStudent,
      bannerText: `Sesi SISTA ROMBEL terdeteksi (${displayName}). Masukkan kata sandi sekali untuk mengaktifkan cookie SSO CBT agar tidak diminta login ulang.`,
    };
  } catch {
    return { userId: '', isAdmin: false, bannerText: '' };
  }
}

function mapRombelSubTabToSistaku(subTab?: string): SistakuAdminTab {
  const clean = String(subTab || '').toLowerCase().trim();
  if (!clean || clean === 'dashboard') return 'dashboard';
  if (clean === 'daftar-ujian' || clean === 'ujian' || clean === 'jadwal-ujian' || clean === 'jadwal' || clean === 'token-ujian' || clean === 'token') {
    return 'exams';
  }
  if (clean === 'bank-soal' || clean === 'bank-soal-cbt' || clean === 'soal' || clean === 'buat-paket-soal') {
    return 'bank';
  }
  if (clean === 'proktor' || clean === 'pengawasan' || clean === 'pelanggaran-log') {
    return 'monitor';
  }
  if (clean === 'hasil-ujian' || clean === 'hasil' || clean === 'hasil-analisis' || clean === 'rapor-pendidikan') {
    return 'results';
  }
  if (clean === 'kartu-ujian' || clean === 'dokumen-cbt' || clean === 'berita-acara' || clean === 'daftar-hadir' || clean === 'lembar-jawaban') {
    return 'kartu';
  }
  if (clean === 'karakter') return 'karakter';
  if (clean === 'users') return 'users';
  if (clean === 'images') return 'images';
  if (clean === 'master') return 'master';
  if (clean === 'config' || clean === 'supabase') return 'config';
  if (clean === 'runner') return 'runner';
  return 'dashboard';
}

interface StudentAvailableExam {
  examID: string;
  subject: string;
  class: string;
  date: string;
  endDate: string;
  duration: number;
  status: string;
  kkm?: number;
  jenisUjian?: string;
  questionCount: number;
  responseId: string | null;
  responseStatus: string | null;
  isCompleted: boolean;
  isLockedOut: boolean;
  inProgress: boolean;
}

const StudentPinEntryPanel: React.FC<{
  user: SafeUser;
  onEnterExam: (payload: {
    token: string;
    user: SafeUser;
    examData: Exam | null;
    viewResultsOnly?: boolean;
    responseId?: string | null;
  }) => void;
  onLogout: () => void;
}> = ({ user, onEnterExam, onLogout }) => {
  const [exams, setExams] = useState<StudentAvailableExam[]>([]);
  const [loadingExams, setLoadingExams] = useState(true);
  const [pinSesi, setPinSesi] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    apiRequest<{ exams: StudentAvailableExam[] }>('/api/student/available-exams', {
      skipUnauthorizedHandler: true,
    })
      .then((res) => {
        if (active && Array.isArray(res?.exams)) setExams(res.exams);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingExams(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmitPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPin = pinSesi.trim();
    if (!cleanPin) {
      setErrorMsg('Masukkan PIN Sesi dari pengawas/proktor ujian.');
      return;
    }
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await apiRequest<{
        token: string;
        user: SafeUser;
        examData: Exam | null;
        viewResultsOnly?: boolean;
        responseId?: string | null;
      }>('/api/auth/enter-exam', {
        method: 'POST',
        body: { pinSesi: cleanPin },
      });
      onEnterExam(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'PIN Sesi tidak sesuai.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
      <div className="bg-slate-900 text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-sky-300">Peserta Terautentikasi SSO</p>
          <h2 className="text-lg sm:text-xl font-bold mt-0.5">{user.nama}</h2>
          <p className="text-xs text-slate-300 mt-0.5 tabular-nums">
            ID: {user.userID} &bull; Kelas {user.class || '-'}
          </p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <LogOut className="w-4 h-4" />
          <span>Ganti Akun</span>
        </button>
      </div>

      <div className="p-5 sm:p-6 space-y-5">
        <form onSubmit={handleSubmitPin} className="space-y-3 bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div>
            <label htmlFor="cbt-pin-sesi" className="block text-xs font-bold text-slate-800 mb-1.5">
              Masukkan PIN Sesi Ujian
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="cbt-pin-sesi"
                  type="text"
                  value={pinSesi}
                  onChange={(e) => {
                    setPinSesi(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="Contoh: 4-PAI-960"
                  disabled={submitting}
                  className="w-full min-h-[48px] pl-10 pr-4 bg-white border border-slate-300 rounded-xl text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-600"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[48px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold transition cursor-pointer shrink-0"
              >
                {submitting ? 'Membuka Sesi...' : 'Mulai Ujian'}
              </button>
            </div>
          </div>
          {errorMsg && (
            <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
              {errorMsg}
            </p>
          )}
        </form>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Jadwal Ujian Kelas {user.class || '-'}</h3>
            <span className="text-xs text-slate-500 tabular-nums">{exams.length} Sesi</span>
          </div>

          {loadingExams ? (
            <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-2xl border border-slate-200">
              Memuat jadwal ujian kelas...
            </div>
          ) : exams.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-2xl border border-slate-200">
              Belum ada jadwal ujian terdaftar untuk kelas {user.class || '-'}.
            </div>
          ) : (
            <div className="space-y-2">
              {exams.map((ex) => (
                <div
                  key={ex.examID}
                  className="p-3.5 rounded-2xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">{ex.subject}</p>
                    <p className="text-xs text-slate-500 tabular-nums flex items-center gap-2 mt-0.5">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>{ex.duration} menit &bull; {ex.questionCount} soal</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {ex.isLockedOut ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                        <Lock className="w-3.5 h-3.5" /> Terkunci (Hubungi Proktor)
                      </span>
                    ) : ex.isCompleted ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Sudah Selesai
                      </span>
                    ) : ex.inProgress ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold">
                        Sedang Berlangsung
                      </span>
                    ) : ex.status === 'Aktif' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                        Siap Dikerjakan
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
                        {ex.status || 'Terjadwal'}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const SistakuCbtModule: React.FC<{ initialSubTab?: string }> = ({ initialSubTab }) => {
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [user, setUser] = useState<SafeUser | null>(null);
  const [activeExam, setActiveExam] = useState<Exam | null>(null);
  const [submittedResponseId, setSubmittedResponseId] = useState<string | null>(null);
  const [booting, setBooting] = useState(true);
  const [activeTab, setActiveTab] = useState<SistakuAdminTab>(() => mapRombelSubTabToSistaku(initialSubTab));
  const [bankExamId, setBankExamId] = useState<string | undefined>(undefined);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: 'success' | 'error' | 'info', text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  useEffect(() => {
    if (String(initialSubTab || '').toLowerCase().trim() === 'supabase') {
      window.dispatchEvent(
        new CustomEvent('erp-navigate', { detail: { tab: 'pengaturan', subTab: 'supabase' } })
      );
      return;
    }
    if (initialSubTab) {
      setActiveTab(mapRombelSubTabToSistaku(initialSubTab));
    }
  }, [initialSubTab]);

  useEffect(() => {
    setUnauthorizedHandler((msg) => {
      setUser(null);
      setActiveExam(null);
      setSubmittedResponseId(null);
      notify('info', msg || 'Silakan login ke sesi CBT terlebih dahulu.');
    });
    return () => setUnauthorizedHandler(null);
  }, [notify]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [cfgRes, meRes] = await Promise.all([
          apiRequest<{ data: AppConfig }>('/api/config', { skipUnauthorizedHandler: true }).catch(() => null),
          apiRequest<{
            user: SafeUser;
            examData?: Exam | null;
            viewResultsOnly?: boolean;
            responseId?: string | null;
          }>('/api/auth/me', { skipUnauthorizedHandler: true }).catch(() => null),
        ]);
        if (!active) return;
        if (cfgRes?.data) setConfig(cfgRes.data);
        if (meRes?.user) {
          setUser(meRes.user);
          if (meRes.viewResultsOnly && meRes.responseId) {
            setActiveExam(null);
            setSubmittedResponseId(meRes.responseId);
          } else if (meRes.examData) {
            setActiveExam(meRes.examData);
          }
          return;
        }

        const adminToken = getAdminBearerToken();
        if (adminToken) {
          const ssoResp = await fetch('/api/auth/erp-sso', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${adminToken}`,
            },
            credentials: 'include',
          })
            .then((r) => r.json())
            .catch(() => null);
          if (!active) return;
          if (ssoResp?.success && ssoResp?.user) {
            if (ssoResp.token) setAuthToken(ssoResp.token);
            setUser(ssoResp.user);
          }
        }
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleLoginSuccess = (payload: {
    token: string;
    user: SafeUser;
    examData: Exam | null;
    viewResultsOnly?: boolean;
    responseId?: string | null;
  }) => {
    if (payload.token) setAuthToken(payload.token);
    setUser(payload.user);
    if (payload.viewResultsOnly && payload.responseId) {
      setActiveExam(null);
      setSubmittedResponseId(payload.responseId);
      notify('info', 'Ujian ini sudah Anda selesaikan sebelumnya dan terkunci permanen.');
      return;
    }
    setActiveExam(payload.examData);
    setSubmittedResponseId(null);
    if (payload.user.role === 'Siswa') {
      notify('success', `Selamat mengerjakan ujian, ${payload.user.nama}!`);
    } else {
      notify('success', `Login CBT berhasil sebagai ${payload.user.nama} (${payload.user.role}).`);
    }
  };

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST', skipUnauthorizedHandler: true });
    } catch {
      // ignore logout network error
    }
    setAuthToken(null);
    setUser(null);
    setActiveExam(null);
    setSubmittedResponseId(null);
    notify('info', 'Keluar dari sesi CBT.');
  };

  if (booting) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-xs">
        <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-sm font-bold text-slate-700">Memuat Modul Ujian CBT SISTAKU...</p>
      </div>
    );
  }

  // Student Exam Flow
  if (user && user.role === 'Siswa') {
    if (submittedResponseId) {
      return (
        <>
          <StudentResultView responseId={submittedResponseId} onLogout={handleLogout} />
          <ToastStack toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((x) => x.id !== id))} />
        </>
      );
    }
    if (activeExam) {
      return (
        <>
          <ExamRunnerView
            user={user}
            initialExam={activeExam}
            onFinish={(res) => setSubmittedResponseId(res.responseId)}
            onLogout={handleLogout}
          />
          <ToastStack toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((x) => x.id !== id))} />
        </>
      );
    }
    return (
      <>
        <StudentPinEntryPanel user={user} onEnterExam={handleLoginSuccess} onLogout={handleLogout} />
        <ToastStack toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((x) => x.id !== id))} />
      </>
    );
  }

  // Not authenticated into CBT backend yet -> show CBT Login (supports Admin/Guru & Siswa PIN Sesi)
  if (!user || activeTab === 'runner') {
    return (
      <div className="space-y-4">
        {user && activeTab === 'runner' && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold text-slate-800">
              Mode Portal Ujian Siswa: logout sesi Admin/Guru terlebih dahulu jika ingin mencoba login menggunakan ID Siswa &amp; PIN Sesi.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className="px-3 py-1.5 rounded-lg bg-white border border-blue-200 text-blue-700 text-xs font-bold hover:bg-blue-100 cursor-pointer"
              >
                Kembali ke Panel Admin CBT
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 cursor-pointer"
              >
                Keluar &amp; Masuk Sebagai Siswa
              </button>
            </div>
          </div>
        )}
        <div className="rounded-3xl overflow-hidden border border-slate-200 shadow-sm">
          {(() => {
            const erpHint = !user ? readErpPrefillHint() : { userId: '', isAdmin: false, bannerText: '' };
            return (
              <LoginView
                config={config}
                onLoginSuccess={handleLoginSuccess}
                prefillUserId={erpHint.userId}
                prefillIsAdmin={erpHint.isAdmin}
                ssoBannerText={erpHint.bannerText}
              />
            );
          })()}
        </div>
        <ToastStack toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((x) => x.id !== id))} />
      </div>
    );
  }

  const isAdmin = user.role === 'Admin';
  const navItems: Array<{
    id: SistakuAdminTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    adminOnly?: boolean;
  }> = [
    { id: 'dashboard', label: 'Dashboard CBT', icon: LayoutDashboard },
    { id: 'exams', label: 'Jadwal & PIN Ujian', icon: CalendarDays },
    { id: 'bank', label: 'Bank Soal', icon: BookOpen },
    { id: 'monitor', label: 'Monitor Live', icon: Eye },
    { id: 'results', label: 'Hasil & Nilai', icon: BarChart3 },
    { id: 'kartu', label: 'Kartu Ujian', icon: IdCard },
    { id: 'karakter', label: 'Penilaian Karakter', icon: Award },
    { id: 'users', label: 'Akun CBT', icon: Users, adminOnly: true },
    { id: 'images', label: 'Folder Gambar', icon: ImageIcon },
    { id: 'master', label: 'Master & Excel', icon: Database, adminOnly: true },
    { id: 'config', label: 'Konfigurasi CBT', icon: Settings, adminOnly: true },
  ];

  const visibleNav = navItems.filter((item) => !item.adminOnly || isAdmin);

  return (
    <div className="space-y-5">
      {/* Header Console CBT Terintegrasi */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                  {config.app_name || 'SISTAKU CBT'} &mdash; Modul Ujian Online
                </h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                  <ShieldCheck className="w-3 h-3" /> {user.role}
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate">
                Terhubung sebagai <strong>{user.nama}</strong> ({user.userID})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('runner')}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition cursor-pointer whitespace-nowrap"
            >
              <MonitorPlay className="w-3.5 h-3.5" />
              Mode Siswa
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Keluar CBT
            </button>
          </div>
        </div>

        {/* Tab Bar (Mobile Scroll Horizontal, Desktop Wrap) */}
        <div className="flex flex-nowrap md:flex-wrap gap-1.5 pt-2.5 border-t border-slate-100 overflow-x-auto no-scrollbar pb-1">
          {visibleNav.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[40px] shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200/70'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Sub-Module Content */}
      <div>
        {activeTab === 'dashboard' && (
          <DashboardPage
            isAdmin={isAdmin}
            onNavigate={(tab) => {
              if (String(tab).toLowerCase() === 'supabase') {
                window.dispatchEvent(
                  new CustomEvent('erp-navigate', { detail: { tab: 'pengaturan', subTab: 'supabase' } })
                );
                return;
              }
              setActiveTab(mapRombelSubTabToSistaku(tab));
            }}
          />
        )}
        {activeTab === 'exams' && (
          <ExamsPage
            notify={notify}
            onOpenBankSoal={(examId) => {
              setBankExamId(examId);
              setActiveTab('bank');
            }}
          />
        )}
        {activeTab === 'bank' && <BankSoalPage initialExamId={bankExamId} notify={notify} />}
        {activeTab === 'monitor' && <MonitorPage notify={notify} />}
        {activeTab === 'results' && <HasilNilaiPage notify={notify} />}
        {activeTab === 'kartu' && <KartuUjianPage config={config} />}
        {activeTab === 'karakter' && <KarakterPage isAdmin={isAdmin} notify={notify} />}
        {activeTab === 'users' && isAdmin && <UsersPage notify={notify} />}
        {activeTab === 'images' && <ImagesPage notify={notify} />}
        {activeTab === 'master' && isAdmin && <MasterDataPage notify={notify} />}
        {activeTab === 'config' && isAdmin && (
          <ConfigPage
            config={config}
            onConfigUpdated={(next) => setConfig(next)}
            notify={notify}
          />
        )}
      </div>

      <ToastStack toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((x) => x.id !== id))} />
    </div>
  );
};

export const SistakuKarakterConsole: React.FC = () => {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [booting, setBooting] = useState(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: 'success' | 'error' | 'info', text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [cfgRes, meRes] = await Promise.all([
          apiRequest<{ data: AppConfig }>('/api/config', { skipUnauthorizedHandler: true }).catch(() => null),
          apiRequest<{ user: SafeUser }>('/api/auth/me', { skipUnauthorizedHandler: true }).catch(() => null),
        ]);
        if (!active) return;
        if (cfgRes?.data) setConfig(cfgRes.data);
        if (meRes?.user) {
          setUser(meRes.user);
          return;
        }
        const adminToken = getAdminBearerToken();
        if (adminToken) {
          const ssoResp = await fetch('/api/auth/erp-sso', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${adminToken}`,
            },
            credentials: 'include',
          })
            .then((r) => r.json())
            .catch(() => null);
          if (!active) return;
          if (ssoResp?.success && ssoResp?.user) {
            if (ssoResp.token) setAuthToken(ssoResp.token);
            setUser(ssoResp.user);
          }
        }
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (booting) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
        <p className="text-xs font-bold text-slate-600">Memuat Penilaian Karakter Terpadu (35/40/10/15)...</p>
      </div>
    );
  }

  if (!user || (user.role !== 'Admin' && user.role !== 'Guru')) {
    return (
      <div className="space-y-4">
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 text-xs text-slate-800">
          Silakan masuk menggunakan akun <strong>Admin / Guru CBT</strong> untuk mengakses database Penilaian Karakter Terpadu (35% Karakter + 40% Kehadiran + 10% Keuangan + 15% Akademik) beserta sinkronisasi CSV &amp; Supabase.
        </div>
        <div className="rounded-3xl overflow-hidden border border-slate-200 shadow-sm">
          {(() => {
            const erpHint = readErpPrefillHint();
            return (
              <LoginView
                config={config}
                prefillUserId={erpHint.userId}
                prefillIsAdmin={true}
                ssoBannerText={erpHint.bannerText}
                onLoginSuccess={(payload) => {
                  if (payload.token) setAuthToken(payload.token);
                  setUser(payload.user);
                }}
              />
            );
          })()}
        </div>
        <ToastStack toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((x) => x.id !== id))} />
      </div>
    );
  }

  return (
    <>
      <KarakterPage isAdmin={user.role === 'Admin'} notify={notify} />
      <ToastStack toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((x) => x.id !== id))} />
    </>
  );
};
