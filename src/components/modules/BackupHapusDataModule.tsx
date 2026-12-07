import React, { useState, useEffect } from 'react';
import { DatabaseBackup, FileSpreadsheet, RefreshCw, Trash2, Download } from 'lucide-react';
import Swal from 'sweetalert2';
import MasterDatabaseViewer from '../audit/MasterDatabaseViewer';
import LogAuditDigitalTab from '../riwayat/LogAuditDigitalTab';
import { syncCoreSpreadsheetData } from '../../utils/coreDataSync';
import { autoSyncEngine } from '../../data/autoSyncEngine';
import { initDatabaseCleanup } from '../../utils/databaseCleanup';
import { db } from '../../data/db';
import ModuleZipDownloadButton from '../common/ModuleZipDownloadButton';

interface BackupHapusDataModuleProps {
  initialSubTab?: string;
}

const BACKUP_TABS = [
  { id: 'ekspor-spreadsheet', label: 'Ekspor Master Spreadsheet', icon: FileSpreadsheet },
  { id: 'pemulihan', label: 'Pemulihan Cadangan', icon: RefreshCw },
  { id: 'pembersihan-log', label: 'Pembersihan Log Sistem', icon: Trash2 },
];

const normalizeBackupTab = (sub?: string) => {
  const clean = String(sub || '').toLowerCase().trim();
  if (clean === 'pemulihan' || clean === 'pembersihan-log' || clean === 'ekspor-spreadsheet') return clean;
  return 'ekspor-spreadsheet';
};

export default function BackupHapusDataModule({ initialSubTab = 'ekspor-spreadsheet' }: BackupHapusDataModuleProps) {
  const [activeSub, setActiveSub] = useState<string>(() => normalizeBackupTab(initialSubTab));
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    if (initialSubTab) {
      setActiveSub(normalizeBackupTab(initialSubTab));
    }
  }, [initialSubTab]);

  const handleDownloadJsonBackup = () => {
    try {
      const payload: Record<string, any> = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith('erp_') || key.startsWith('sista_'))) {
          try {
            payload[key] = JSON.parse(localStorage.getItem(key) || 'null');
          } catch {
            payload[key] = localStorage.getItem(key);
          }
        }
      }
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SISTA_ROMBEL_BACKUP_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      Swal.fire('Berhasil', 'Cadangan JSON lengkap berhasil diunduh.', 'success');
    } catch (err: any) {
      Swal.fire('Gagal', err?.message || 'Gagal mengunduh cadangan JSON.', 'error');
    }
  };

  const handlePullFromSpreadsheet = async () => {
    setIsSyncing(true);
    try {
      await syncCoreSpreadsheetData({ force: true });
      await autoSyncEngine.pullAndApplyAllSheets({ force: true, silent: true });
      Swal.fire('Tersinkronisasi', 'Seluruh data berhasil dipulihkan dari Google Spreadsheet utama.', 'success');
    } catch (err: any) {
      Swal.fire('Gagal', err?.message || 'Gagal sinkron dari Google Spreadsheet.', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleClearLogs = () => {
    Swal.fire({
      title: 'Bersihkan Log & Duplikasi Cache?',
      text: 'Membersihkan log aktivitas lokal dan menormalkan cache tanpa menghapus data di Google Spreadsheet.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Ya, Bersihkan',
      cancelButtonText: 'Batal'
    }).then((res) => {
      if (res.isConfirmed) {
        db.set('audit_logs', [], { skipPush: true });
        initDatabaseCleanup();
        Swal.fire('Selesai', 'Log lokal dan cache duplikat berhasil dibersihkan.', 'success');
      }
    });
  };

  return (
    <div className="space-y-5 w-full pb-12 animate-in fade-in">
      <div className="bg-white/90 p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4 no-print">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center border border-slate-200 shrink-0">
            <DatabaseBackup size={22} />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Backup &amp; Pembersihan Data</h1>
            <p className="text-xs text-slate-500 font-medium">
              Ekspor Master Spreadsheet, Pemulihan Cadangan 2-Arah, dan Pembersihan Cache &amp; Log Lokal.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {BACKUP_TABS.map((t) => {
            const Icon = t.icon;
            const isActive = activeSub === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveSub(t.id)}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition flex items-center gap-1.5 cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200/80'
                }`}
              >
                <Icon size={14} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Pusat Unduhan Paket Modul Terpisah (.ZIP) */}
      <div className="bg-white/95 p-5 rounded-2xl border border-indigo-200/80 shadow-xs space-y-3 no-print">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-black text-slate-900">
              Pusat Unduhan Source Code per Modul (.ZIP)
            </h2>
            <p className="text-xs text-slate-500">
              Unduh masing-masing modul lengkap beserta tampilan TSX, form, logika engine, normalizer, dan dependensinya untuk digabung ke aplikasi lain.
            </p>
          </div>
          <ModuleZipDownloadButton
            bundleId="semua-src"
            label="Unduh Semua Source Code (.ZIP)"
            fileName="semua-aplikasi-src-bundle.zip"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold shadow-xs transition cursor-pointer shrink-0"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {[
            { id: 'keuangan-tabungan' as const, title: 'Keuangan & Tabungan', desc: '48 file (Tagihan, Bayar, Tabungan, Kas, Honor)' },
            { id: 'siswa' as const, title: 'Khusus Siswa', desc: '106 file (Data Siswa, Berkas, Portal, SPMB, Mutasi, Alumni)' },
            { id: 'laporan' as const, title: 'Khusus Laporan', desc: '43 file (Laporan F4, Rapor Akhir, Neraca, PDF/Excel)' },
            { id: 'absensi' as const, title: 'Khusus Absensi', desc: '35 file (Harian, Matriks, Lintas Kelas, QR, Izin, Guru)' },
            { id: 'ujian-cbt' as const, title: 'Ujian CBT & Karakter', desc: '53 file (CBT, Bank Soal, Generator Kartu Soal, Karakter)' },
            { id: 'akademik-penugasan' as const, title: 'Akademik & Penugasan', desc: '113 file (Nilai, Kurikulum, Jadwal, Tugas, Silabus)' },
            { id: 'operasional-lainnya' as const, title: 'Operasional Lainnya', desc: '145 file (Guru, BK, Ekskul, Surat, WA, Mading, Siberika)' },
          ].map((m) => (
            <div
              key={m.id}
              className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between gap-2.5"
            >
              <div>
                <p className="text-xs font-black text-slate-900">{m.title}</p>
                <p className="text-[11px] text-slate-500 leading-snug mt-0.5">{m.desc}</p>
              </div>
              <ModuleZipDownloadButton
                bundleId={m.id}
                label="Unduh .ZIP"
                fileName={`${m.id}-bundle.zip`}
                className="w-full justify-center inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition cursor-pointer"
              />
            </div>
          ))}
        </div>

        <div className="pt-3 border-t border-slate-200/80 space-y-2.5">
          <div>
            <h3 className="text-xs sm:text-sm font-black text-slate-900">
              Unduh Source Code per Portal &amp; Peran (.ZIP)
            </h3>
            <p className="text-[11px] text-slate-500">
              Paket khusus siap gabung per portal/role: SPMB, Portal Publik, Portal Siswa, Portal Orang Tua, Guru, dan Superadmin.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {[
              { id: 'spmb' as const, title: 'Portal & Panitia SPMB', desc: 'SpmbPage, PortalSpmbApplicant, Konfigurasi Form SPMB & sinkronisasi pendaftar' },
              { id: 'portal-publik' as const, title: 'Portal Publik & Mading', desc: 'PublicPortal, MadingBerita, Struktur Organisasi, CMS Publik, Agenda, Galeri & Suara Komunitas' },
              { id: 'portal-siswa' as const, title: 'Portal Siswa', desc: 'PortalSiswa, Absensi Mandiri, Izin, Edit Biodata, Kuis, Tugas, Kartu Ujian & Kwitansi' },
              { id: 'portal-orang-tua' as const, title: 'Portal Orang Tua', desc: 'PortalOrangTua, Monitoring Anak, Izin, Nilai/Rapor, Keuangan & Kontak Wali Kelas' },
              { id: 'guru' as const, title: 'Portal & Modul Guru', desc: 'Master GTK, Riwayat GTK, Akademik/KBM, Nilai, Rapor, Penugasan, Silabus, CBT & Honor' },
              { id: 'superadmin' as const, title: 'Superadmin & Sistem', desc: 'Auth/SSO, RBAC 32 Role, Pengaturan, Audit 137 Sheet, Backup & Proxy Server API' },
              { id: 'tampilan' as const, title: 'Khusus Tampilan (UI & Tema)', desc: 'CSS/Tailwind, Font, Cosmic Dark Sidebar, App Shell, Header, Kartu KPI, Tabel & Panduan UI e-SISTA' },
            ].map((p) => (
              <div
                key={p.id}
                className="p-3 rounded-xl border border-emerald-200/80 bg-emerald-50/40 flex flex-col justify-between gap-2.5"
              >
                <div>
                  <p className="text-xs font-black text-slate-900">{p.title}</p>
                  <p className="text-[11px] text-slate-500 leading-snug mt-0.5">{p.desc}</p>
                </div>
                <ModuleZipDownloadButton
                  bundleId={p.id}
                  label="Unduh .ZIP"
                  fileName={`${p.id}-bundle.zip`}
                  className="w-full justify-center inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition cursor-pointer"
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {activeSub === 'ekspor-spreadsheet' && <MasterDatabaseViewer />}
      {activeSub === 'pemulihan' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
            <h2 className="text-base font-black text-slate-900">Pulihkan dari Google Spreadsheet</h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Menarik ulang seluruh sheet aktif dari Google Spreadsheet utama (`1hnVXY-ZoD__91QJD9257nKMpTefeq-n4MMCDNAaza7E`) dan menggantikan cache lokal agar 100% akurat.
            </p>
            <button
              onClick={handlePullFromSpreadsheet}
              disabled={isSyncing}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={14} className={isSyncing ? 'animate-spin' : ''} />
              <span>{isSyncing ? 'Menyinkronkan...' : 'Tarik & Pulihkan Semua Sheet'}</span>
            </button>
          </div>

          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
            <h2 className="text-base font-black text-slate-900">Unduh Cadangan Lengkap (JSON)</h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Simpan snapshot seluruh tabel operasional lokal ke dalam berkas JSON untuk arsip keamanan internal sekolah.
            </p>
            <button
              onClick={handleDownloadJsonBackup}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              <Download size={14} />
              <span>Unduh Cadangan (.JSON)</span>
            </button>
          </div>
        </div>
      )}
      {activeSub === 'pembersihan-log' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-black text-slate-900">Pembersihan Log & Sanitasi Cache</h2>
              <p className="text-xs text-slate-500">Hapus riwayat log lokal atau bersihkan entri duplikat dengan aman.</p>
            </div>
            <button
              onClick={handleClearLogs}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 size={14} />
              <span>Bersihkan Log Lokal</span>
            </button>
          </div>
          <LogAuditDigitalTab />
        </div>
      )}
    </div>
  );
}
