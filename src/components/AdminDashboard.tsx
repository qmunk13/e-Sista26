import React from 'react';
import {
  BookOpen,
  Cake,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  Users,
  Wallet
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { formatRupiah } from '../utils/exportUtils';
import { hasPendingEssayGrading } from '../utils/scoring';
import { StudentAvatar } from './StudentAvatar';

interface AdminDashboardProps {
  onNavigate: (tab: string) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onNavigate }) => {
  const {
    currentUser,
    users,
    exams,
    questions,
    responses,
    masterData,
    sidebarModules,
    getStudentPhoto,
    getTeacherAssignments
  } = useAppStore();

  const teacherScope = getTeacherAssignments(currentUser);
  const students = users.filter(u => u.role === 'Siswa');
  const teachers = users.filter(u => u.role === 'Guru');

  const scopedExams = teacherScope
    ? exams.filter(e => {
        const subOk = teacherScope.subjects.includes(e.subject);
        const clsList = e.class.split(',').map(c => c.trim());
        return subOk || clsList.some(c => teacherScope.classes.includes(c));
      })
    : exams;

  const activeExams = scopedExams.filter(e => e.status === 'Aktif');
  const pendingEssays = responses.filter(r => {
    const qs = questions.filter(q => q.examId === r.examId);
    return hasPendingEssayGrading(r, qs);
  });

  // Financial summaries
  const tagihanList = sidebarModules.TAGIHAN || [];
  const totalTunggakan = tagihanList.reduce((acc, r) => acc + (Number(r.SisaTagihan) || 0), 0);
  const tabunganList = sidebarModules.TABUNGAN || [];
  const totalTabungan = tabunganList.reduce((acc, r) => acc + (Number(r.SaldoAkhir) || 0), 0);
  const kasList = sidebarModules.KAS || [];
  const kasMasuk = kasList.reduce((acc, r) => acc + (Number(r.Masuk) || 0), 0);
  const kasKeluar = kasList.reduce((acc, r) => acc + (Number(r.Keluar) || 0), 0);
  const saldoKas = kasMasuk - kasKeluar;

  // Birthdays from SISWA master
  const today = new Date();
  const curMonth = today.getMonth() + 1;
  const curDay = today.getDate();
  const siswaMaster = masterData.SISWA || [];
  const birthdaysThisMonth = siswaMaster.filter(s => {
    const tgl = String(s.TanggalLahir || '');
    const parts = tgl.split('-');
    if (parts.length !== 3) return false;
    return Number(parts[1]) === curMonth;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Ringkasan Dashboard {currentUser?.role === 'Guru' ? 'Guru' : 'Sekolah & CBT'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Selamat datang, {currentUser?.username} ·{' '}
            {currentUser?.role === 'Guru' ? 'Akses Mapel & Kelas Terdaftar' : 'Akses Administrator Penuh'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('hasil')}
            className="px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
          >
            Buka Laporan & Nilai
          </button>
          <button
            type="button"
            onClick={() => onNavigate('koreksi_esai')}
            className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-blue-700 hover:bg-blue-800 text-white cursor-pointer"
          >
            Koreksi Esai ({pendingEssays.length})
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => onNavigate('data_master')}
          className="bg-white rounded-2xl border border-slate-200 p-5 cursor-pointer hover:border-blue-300 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total Peserta Didik</span>
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-slate-900 tabular-nums">
            {Math.max(students.length, siswaMaster.length)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {students.length} akun ujian · {masterData.KELAS?.length || 0} rombel kelas
          </p>
        </div>

        <div
          onClick={() => onNavigate('jadwal')}
          className="bg-white rounded-2xl border border-slate-200 p-5 cursor-pointer hover:border-blue-300 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Jadwal Ujian Aktif</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <CalendarClock className="w-5 h-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-slate-900 tabular-nums">
            {activeExams.length}{' '}
            <span className="text-sm font-semibold text-slate-400">/ {scopedExams.length}</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">{questions.length} butir soal tersedia</p>
        </div>

        <div
          onClick={() => onNavigate('hasil')}
          className="bg-white rounded-2xl border border-slate-200 p-5 cursor-pointer hover:border-blue-300 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Pengerjaan & Koreksi</span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <ClipboardCheck className="w-5 h-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-slate-900 tabular-nums">
            {responses.filter(r => r.status === 'Completed').length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {pendingEssays.length} peserta menunggu koreksi esai
          </p>
        </div>

        <div
          onClick={() => onNavigate('users')}
          className="bg-white rounded-2xl border border-slate-200 p-5 cursor-pointer hover:border-blue-300 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Pendidik & Staf</span>
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-slate-900 tabular-nums">
            {teachers.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {masterData['MATA PELAJARAN']?.length || 0} mata pelajaran aktif
          </p>
        </div>
      </div>

      {/* Finance & Academic Overview (Admin only shows full finance) */}
      {currentUser?.role === 'Admin' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div
            onClick={() => onNavigate('mod:KAS')}
            className="bg-white rounded-2xl border border-slate-200 p-5 cursor-pointer hover:border-blue-300 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Saldo Kas Sekolah</span>
              <Wallet className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-xl font-extrabold text-slate-900 font-mono tabular-nums">
              {formatRupiah(saldoKas)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Masuk {formatRupiah(kasMasuk)} · Keluar {formatRupiah(kasKeluar)}
            </p>
          </div>

          <div
            onClick={() => onNavigate('mod:TAGIHAN')}
            className="bg-white rounded-2xl border border-slate-200 p-5 cursor-pointer hover:border-blue-300 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Sisa Tagihan Siswa</span>
              <BookOpen className="w-4 h-4 text-rose-600" />
            </div>
            <p className="mt-2 text-xl font-extrabold text-rose-700 font-mono tabular-nums">
              {formatRupiah(totalTunggakan)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {tagihanList.filter(t => t.Status !== 'LUNAS').length} tagihan belum lunas
            </p>
          </div>

          <div
            onClick={() => onNavigate('mod:TABUNGAN')}
            className="bg-white rounded-2xl border border-slate-200 p-5 cursor-pointer hover:border-blue-300 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Total Tabungan Siswa</span>
              <CheckCircle2 className="w-4 h-4 text-blue-600" />
            </div>
            <p className="mt-2 text-xl font-extrabold text-blue-900 font-mono tabular-nums">
              {formatRupiah(totalTabungan)}
            </p>
            <p className="mt-1 text-xs text-slate-500">{tabunganList.length} transaksi tercatat</p>
          </div>
        </div>
      )}

      {/* Active Exams + Birthdays */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-slate-900">Jadwal Ujian Berjalan</h2>
            <button
              type="button"
              onClick={() => onNavigate('jadwal')}
              className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
            >
              Kelola Jadwal →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-3 font-semibold">Mata Pelajaran</th>
                  <th className="py-2.5 px-3 font-semibold">Kelas</th>
                  <th className="py-2.5 px-3 font-semibold">PIN</th>
                  <th className="py-2.5 px-3 font-semibold">Durasi</th>
                  <th className="py-2.5 pl-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedExams.map(ex => (
                  <tr key={ex.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-semibold text-slate-900">
                      {ex.subject}
                      <span className="block text-[11px] font-normal text-slate-500">
                        {ex.jenisUjian || 'Ujian'} · {questions.filter(q => q.examId === ex.id).length} soal
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">{ex.class}</td>
                    <td className="py-2.5 px-3 font-mono font-bold text-blue-800">{ex.pin}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600">
                      {ex.duration} mnt
                    </td>
                    <td className="py-2.5 pl-3">
                      <span
                        className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
                          ex.status === 'Aktif' ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            ex.status === 'Aktif' ? 'bg-emerald-500' : 'bg-slate-400'
                          }`}
                        />
                        {ex.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Cake className="w-4 h-4 text-rose-500" />
              <h2 className="text-sm font-bold text-slate-900">Ulang Tahun Bulan Ini</h2>
            </div>
            {currentUser?.role === 'Admin' && (
              <button
                type="button"
                onClick={() => onNavigate('mod:ULANG TAHUN')}
                className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
              >
                Lihat Semua
              </button>
            )}
          </div>
          {birthdaysThisMonth.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              Belum ada siswa yang berulang tahun pada bulan ini.
            </p>
          ) : (
            <div className="space-y-3">
              {birthdaysThisMonth.map(s => {
                const name = String(s.NamaLengkap || '');
                const photo = String(s.PasFoto || '') || getStudentPhoto(undefined, String(s.NISN || ''), name);
                const parts = String(s.TanggalLahir || '').split('-');
                const isToday = Number(parts[2]) === curDay;
                return (
                  <div
                    key={String(s.NoPDKT)}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-slate-100 bg-slate-50/70"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <StudentAvatar name={name} photoUrl={photo} size="sm" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">{name}</p>
                        <p className="text-[11px] text-slate-500">
                          {String(s.KelasSaatIni || '-')} · {String(s.TanggalLahir || '-')}
                        </p>
                      </div>
                    </div>
                    {isToday && (
                      <span className="text-[11px] font-bold text-rose-600 shrink-0">Hari Ini</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
