import React, { useEffect, useState } from 'react';
import {
  Activity,
  Award,
  BookOpenCheck,
  CalendarDays,
  HeartHandshake,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import type { DashboardStats } from '../../../types/sistaku.ts';
import { apiRequest, formatDateId } from '../api.ts';
import { StatusLabel } from '../SharedUI.tsx';

interface DashboardPayload {
  success: boolean;
  stats: DashboardStats;
  recentLogs: Array<{
    logID: string;
    userID: string;
    studentName: string;
    examID: string;
    examSubject: string;
    violationCount: number;
    details: string;
    timestamp: string;
  }>;
  recentSubmissions: Array<{
    responseID: string;
    userID: string;
    studentName: string;
    studentClass: string;
    examID: string;
    examSubject: string;
    score: number;
    status: string;
    submitTime: string;
  }>;
}

export const DashboardPage: React.FC<{
  isAdmin: boolean;
  onNavigate: (tab: string) => void;
}> = ({ isAdmin, onNavigate }) => {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadDashboard = async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const res = await apiRequest<DashboardPayload>('/api/dashboard');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat dashboard.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadDashboard(false);
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-32 bg-slate-200 rounded-3xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 bg-slate-200 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl text-sm font-medium">
        {error || 'Data dashboard tidak tersedia.'}
      </div>
    );
  }

  const s = data.stats;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-purple-950 text-white rounded-3xl p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5 border border-indigo-900/60 shadow-lg shadow-indigo-950/10">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-indigo-300 bg-white/10 border border-white/10 px-2.5 py-1 rounded-lg">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>SISTA ROMBEL &amp; CBT Terpadu</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
            Dashboard Operasional Sekolah
          </h2>
          <p className="text-xs sm:text-sm text-indigo-200/85 max-w-2xl">
            Pemantauan langsung Profil Siswa &amp; Orang Tua, Penilaian Karakter Holistik (35% Karakter + 65% Kehadiran, Keuangan &amp; Akademik), serta Ujian CBT.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void loadDashboard(true)}
            disabled={refreshing}
            className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-bold transition inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Menyinkronkan...' : 'Segarkan Data'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('exams')}
            className="px-4 py-2.5 rounded-xl bg-white text-indigo-950 hover:bg-indigo-50 text-xs font-black transition inline-flex items-center gap-1.5 whitespace-nowrap shadow-sm cursor-pointer"
          >
            <CalendarDays className="w-3.5 h-3.5 text-indigo-600" />
            <span>Jadwal Ujian</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('monitor')}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-400 hover:to-purple-400 text-white text-xs font-black transition inline-flex items-center gap-1.5 whitespace-nowrap shadow-md shadow-indigo-900/40 cursor-pointer"
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Monitor Live</span>
          </button>
        </div>
      </div>

      {/* Ringkasan Penilaian Karakter Terpadu */}
      <div className="bg-white/95 p-5 sm:p-6 rounded-3xl border border-slate-200/90 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
          <div>
            <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
              <HeartHandshake className="w-5 h-5 text-indigo-600" />
              Ringkasan Penilaian Karakter Terpadu
            </h3>
            <p className="text-xs text-slate-500 font-medium">
              Rekap evaluasi 30 aspek karakter (35%), kehadiran (40%), keuangan (10%) &amp; akademik (15%)
            </p>
          </div>
          <span className="text-[11px] font-black text-indigo-700 bg-indigo-50 border border-indigo-200 px-3 py-1 rounded-lg">
            Supabase Ready
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <button
            type="button"
            onClick={() => onNavigate('karakter')}
            className="text-left p-4 sm:p-5 rounded-2xl border border-purple-200/90 bg-purple-50/70 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-purple-900">
                Penilaian Karakter
              </span>
              <div className="p-2 rounded-xl bg-white shadow-xs text-purple-600">
                <Award className="w-4 h-4" />
              </div>
            </div>
            <div>
              <div className="text-2xl font-black font-mono text-purple-950 tabular-nums">
                {s.totalPenilaianKarakter} Rapor
              </div>
              <p className="text-[11px] font-semibold text-purple-700/90 mt-0.5 tabular-nums">
                Rata-rata keseluruhan: {s.rataRataNilaiKeseluruhan.toFixed(2)}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('results')}
            className="text-left p-4 sm:p-5 rounded-2xl border border-emerald-200/90 bg-emerald-50/70 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-emerald-900">
                Integrasi Data Siswa
              </span>
              <div className="p-2 rounded-xl bg-white shadow-xs text-emerald-600">
                <ShieldCheck className="w-4 h-4" />
              </div>
            </div>
            <div>
              <div className="text-2xl font-black font-mono text-emerald-950 tabular-nums">
                {s.totalSiswa} Siswa CBT
              </div>
              <p className="text-[11px] font-semibold text-emerald-700/90 mt-0.5">
                Profil &amp; orang tua dikelola terpusat di Master Siswa SISTA ROMBEL
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* Metrik CBT & Akun */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => onNavigate(isAdmin ? 'users' : 'kartu')}
          className="text-left p-5 rounded-3xl border border-slate-200/90 bg-white/95 shadow-xs hover:shadow-md hover:border-indigo-200 transition-all flex items-center gap-4 cursor-pointer"
        >
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center shrink-0 shadow-2xs">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-black uppercase tracking-wider text-slate-500">
              Total Siswa Aktif
            </p>
            <p className="text-2xl font-black font-mono text-slate-900 tabular-nums">
              {s.siswaAktif} Siswa
            </p>
            <p className="text-xs font-medium text-slate-500 tabular-nums mt-0.5">
              {(s.lakiLaki || 0) + (s.perempuan || 0) > 0
                ? `${s.lakiLaki || 0} L / ${s.perempuan || 0} P · dari ${s.totalSiswa} akun`
                : `dari ${s.totalSiswa} akun terdaftar`}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('exams')}
          className="text-left p-5 rounded-3xl border border-slate-200/90 bg-white/95 shadow-xs hover:shadow-md hover:border-amber-200 transition-all flex items-center gap-4 cursor-pointer"
        >
          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0 shadow-2xs">
            <BookOpenCheck className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-black uppercase tracking-wider text-slate-500">
              Ujian Aktif &amp; Bank Soal
            </p>
            <p className="text-2xl font-black font-mono text-slate-900 tabular-nums">
              {s.ujianAktif} Ujian &bull; {s.totalSoal.toLocaleString('id-ID')} Soal
            </p>
            <p className="text-xs font-medium text-slate-500 tabular-nums mt-0.5">
              Total {s.totalUjian} jadwal ujian tersimpan
            </p>
          </div>
        </button>
      </div>

      {/* Recent Activity Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white/95 border border-slate-200/90 rounded-3xl shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between">
            <div>
              <h3 className="text-base font-black text-slate-900">Pengumpulan Ujian Terbaru</h3>
              <p className="text-xs text-slate-500">Daftar peserta yang baru menyelesaikan ujian CBT</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('results')}
              className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold transition cursor-pointer"
            >
              Lihat Semua Nilai
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-3 px-4 text-left">Siswa</th>
                  <th className="py-3 px-4 text-left">Mata Pelajaran</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Nilai</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recentSubmissions.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-slate-400 text-xs font-medium">
                      Belum ada pengumpulan ujian.
                    </td>
                  </tr>
                ) : (
                  data.recentSubmissions.map((item) => (
                    <tr key={item.responseID} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <p className="font-bold text-slate-900 text-xs">{item.studentName}</p>
                        <p className="text-[11px] text-slate-500 font-mono">
                          {item.userID} &bull; Kelas {item.studentClass}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold text-slate-700">{item.examSubject}</td>
                      <td className="py-3 px-4 text-center">
                        <StatusLabel status={item.status} />
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-black text-slate-900 tabular-nums text-base">
                        {item.score}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white/95 border border-slate-200/90 rounded-3xl shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              <h3 className="text-base font-black text-slate-900">Log Pelanggaran Anti-Curang</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('monitor')}
              className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition cursor-pointer"
            >
              Monitor Live
            </button>
          </div>
          <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
            {data.recentLogs.length === 0 ? (
              <p className="p-10 text-center text-xs font-medium text-slate-400">
                Tidak ada log pelanggaran tercatat.
              </p>
            ) : (
              data.recentLogs.map((log) => (
                <div key={log.logID} className="px-5 py-3.5 hover:bg-slate-50/70 transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-slate-900 truncate">
                      {log.studentName}
                    </span>
                    <span className="text-[10px] font-mono font-black text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-lg tabular-nums shrink-0">
                      #{log.violationCount}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{log.details}</p>
                  <p className="text-[11px] text-slate-400 mt-1 font-medium">
                    {log.examSubject} &bull; {formatDateId(log.timestamp, true)}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
