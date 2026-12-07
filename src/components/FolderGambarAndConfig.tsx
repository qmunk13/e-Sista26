import React, { useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Code2,
  Copy,
  Download,
  FileDown,
  ImagePlus,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { exportKartuUjianPdf } from '../utils/exportUtils';
import { ConfirmModal } from './ConfirmModal';
import { StudentAvatar } from './StudentAvatar';

export const FolderGambarView: React.FC = () => {
  const { images, addImageAsset, deleteImageAsset, notify } = useAppStore();
  const [name, setName] = useState('');
  const [link, setLink] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !link.trim()) return;
    addImageAsset({ name, link, folderId: 'LOCAL' });
    setName('');
    setLink('');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Folder Gambar & Aset Soal</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Simpan tautan gambar untuk digunakan pada naskah soal CBT, logo sekolah, maupun foto profil.
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs"
      >
        <input
          type="text"
          required
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="Nama aset gambar (misal: Diagram Pecahan)"
          className="sm:col-span-4 px-3 py-2 border border-slate-200 rounded-xl"
        />
        <input
          type="text"
          required
          value={link}
          onChange={e => setLink(e.target.value)}
          placeholder="Path atau URL gambar..."
          className="sm:col-span-6 px-3 py-2 border border-slate-200 rounded-xl"
        />
        <button
          type="submit"
          className="sm:col-span-2 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <ImagePlus className="w-4 h-4" />
          Tambah
        </button>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {images.map(img => (
          <div key={img.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="h-44 bg-slate-100 border-b border-slate-200 overflow-hidden">
              <img
                src={img.link}
                alt={img.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-4 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">{img.name}</p>
                <p className="text-[11px] font-mono text-slate-400 truncate">{img.date}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(img.link);
                    notify('URL gambar disalin ke clipboard.');
                  }}
                  className="p-1.5 rounded-lg text-slate-600 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
                  title="Salin URL"
                >
                  <Copy className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteImageAsset(img.id)}
                  className="p-1.5 rounded-lg text-slate-600 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                  title="Hapus Aset"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AppConfigView: React.FC = () => {
  const {
    config,
    updateConfig,
    resetDemoDatabase,
    syncStatus,
    loadSyncSettings,
    saveSyncSettings,
    pushSyncToGas,
    pullSyncFromGas,
    notify
  } = useAppStore();
  const [form, setForm] = useState(config);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [gasUrl, setGasUrl] = useState('');
  const [autoSync, setAutoSync] = useState(false);
  const [syncBusy, setSyncBusy] = useState<'save' | 'push' | 'pull' | null>(null);

  useEffect(() => {
    setForm(config);
  }, [config]);

  useEffect(() => {
    void loadSyncSettings();
  }, [loadSyncSettings]);

  useEffect(() => {
    if (syncStatus) {
      setGasUrl(syncStatus.gasWebAppUrl || '');
      setAutoSync(syncStatus.autoSyncOnWrite);
    }
  }, [syncStatus]);

  const handleGasAction = async (filename: 'Code.gs' | 'Index.html', action: 'download' | 'copy') => {
    try {
      const resp = await fetch(`/gas/${filename}`);
      const text = await resp.text();
      if (action === 'copy') {
        await navigator.clipboard.writeText(text);
        notify(`Isi ${filename} berhasil disalin ke clipboard.`);
      } else {
        const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
        notify(`File ${filename} berhasil diunduh.`);
      }
    } catch {
      notify(`Gagal mengambil file ${filename}.`, 'error');
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    void updateConfig(form);
  };

  const handleSaveSync = async (e: React.FormEvent) => {
    e.preventDefault();
    setSyncBusy('save');
    await saveSyncSettings(gasUrl, autoSync);
    setSyncBusy(null);
  };

  const handlePushSync = async () => {
    setSyncBusy('push');
    await pushSyncToGas();
    setSyncBusy(null);
  };

  const handlePullSync = async () => {
    setSyncBusy('pull');
    await pullSyncFromGas();
    setSyncBusy(null);
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Konfigurasi Aplikasi</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Sesuaikan identitas sekolah, tampilan portal login, dan sinkronisasi dengan Google Apps Script Web App.
        </p>
      </div>

      <form onSubmit={handleSave} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 text-xs">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Nama Aplikasi / Sekolah</label>
            <input
              type="text"
              value={form.appName}
              onChange={e => setForm({ ...form, appName: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Sub-Judul Portal</label>
            <input
              type="text"
              value={form.appSubtitle}
              onChange={e => setForm({ ...form, appSubtitle: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">URL Logo Sekolah</label>
            <input
              type="text"
              value={form.appLogo}
              onChange={e => setForm({ ...form, appLogo: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">URL Gambar Latar Login</label>
            <input
              type="text"
              value={form.appBackground}
              onChange={e => setForm({ ...form, appBackground: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>
        </div>

        <label className="flex items-center gap-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={form.showExamResult}
            onChange={e => setForm({ ...form, showExamResult: e.target.checked })}
            className="w-4 h-4 rounded border-slate-300"
          />
          <div>
            <span className="font-bold text-slate-900 block">Tampilkan Nilai & LJK Setelah Siswa Submit</span>
            <span className="text-[11px] text-slate-500">
              Jika dicentang, siswa dapat melihat skor dan rincian jawaban setelah selesai ujian.
            </span>
          </div>
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setResetConfirmOpen(true)}
            className="px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Data Demo
          </button>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Simpan Konfigurasi
          </button>
        </div>
      </form>

      {/* 2-Way Google Apps Script Web App Sync Card */}
      <form
        onSubmit={handleSaveSync}
        className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 text-xs"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <RefreshCw className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Sinkronisasi 2-Arah Google Apps Script Web App
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Hubungkan aplikasi dengan URL Web App hasil deploy <span className="font-mono font-semibold">Code.gs</span> (Google Sheets) agar data CBT, Pengguna, 13 Data Master, dan 19 Modul Sidebar tersinkronisasi dua arah secara otomatis atau manual.
            </p>
          </div>
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1">
            URL Web App Google Apps Script (https://script.google.com/macros/s/.../exec)
          </label>
          <input
            type="url"
            value={gasUrl}
            onChange={e => setGasUrl(e.target.value)}
            placeholder="https://script.google.com/macros/s/AKfycb.../exec"
            className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
          />
        </div>

        <label className="flex items-center gap-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={autoSync}
            onChange={e => setAutoSync(e.target.checked)}
            className="w-4 h-4 rounded border-slate-300"
          />
          <div>
            <span className="font-bold text-slate-900 block">
              Sinkronkan Otomatis Setiap Ada Perubahan Data
            </span>
            <span className="text-[11px] text-slate-500">
              Mengirim pembaruan ke Google Apps Script Web App setiap kali jadwal, soal, hasil ujian, atau data master diubah.
            </span>
          </div>
        </label>

        {syncStatus?.lastSyncAt && (
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-0.5">
            <p className="font-bold text-slate-800">
              Sinkronisasi Terakhir: {syncStatus.lastSyncDirection || '-'}
            </p>
            <p>{syncStatus.lastSyncSummary}</p>
            <p className="font-mono text-slate-400">
              {new Date(syncStatus.lastSyncAt).toLocaleString('id-ID')}
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!gasUrl.trim() || syncBusy !== null}
              onClick={handlePushSync}
              className="px-3.5 py-2 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 disabled:opacity-50 text-blue-800 font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowUpFromLine className="w-3.5 h-3.5" />
              {syncBusy === 'push' ? 'Mengirim...' : 'Kirim ke GAS (Push)'}
            </button>
            <button
              type="button"
              disabled={!gasUrl.trim() || syncBusy !== null}
              onClick={handlePullSync}
              className="px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 text-emerald-800 font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowDownToLine className="w-3.5 h-3.5" />
              {syncBusy === 'pull' ? 'Menarik...' : 'Tarik dari GAS (Pull)'}
            </button>
          </div>
          <button
            type="submit"
            disabled={syncBusy !== null}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            {syncBusy === 'save' ? 'Menyimpan...' : 'Simpan URL Sync'}
          </button>
        </div>
      </form>

      {/* Google Apps Script Export Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <Code2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Kode Google Apps Script (Code.gs & Index.html)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Unduh atau salin kode lengkap versi Google Apps Script yang sudah dilengkapi filter
              Kelas/Mapel/Semua, Foto Siswa, Ekspor Terfilter, Koreksi Esai Saja, 13 Sheet Data Master
              (99 kolom Siswa), dan 20 Modul Sidebar. Setelah ditempel ke Editor GAS, jalankan fungsi{' '}
              <span className="font-mono font-semibold text-slate-800">initializeSheets()</span> sekali.
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
            <div>
              <p className="font-bold text-slate-900 font-mono">Code.gs</p>
              <p className="text-[11px] text-slate-500">Backend SpreadsheetApp + Engine</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleGasAction('Code.gs', 'copy')}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 font-semibold text-slate-700 cursor-pointer"
              >
                Salin
              </button>
              <button
                type="button"
                onClick={() => handleGasAction('Code.gs', 'download')}
                className="px-2.5 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh
              </button>
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
            <div>
              <p className="font-bold text-slate-900 font-mono">Index.html</p>
              <p className="text-[11px] text-slate-500">Frontend HtmlService Lengkap</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleGasAction('Index.html', 'copy')}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 font-semibold text-slate-700 cursor-pointer"
              >
                Salin
              </button>
              <button
                type="button"
                onClick={() => handleGasAction('Index.html', 'download')}
                className="px-2.5 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh
              </button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={resetConfirmOpen}
        title="Reset Seluruh Data Demo"
        message="Kembalikan seluruh data CBT, Siswa, Data Master, dan Keuangan ke seed awal?"
        confirmLabel="Ya, Reset Demo"
        onConfirm={() => {
          resetDemoDatabase();
          setResetConfirmOpen(false);
        }}
        onCancel={() => setResetConfirmOpen(false)}
      />
    </div>
  );
};

export const KartuUjianView: React.FC = () => {
  const { users, config, getAllClasses, getStudentPhoto } = useAppStore();
  const [filterClass, setFilterClass] = useState('Semua');
  const allClasses = getAllClasses();
  const students = users.filter(
    u => u.role === 'Siswa' && (filterClass === 'Semua' || u.class === filterClass)
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Cetak Kartu Peserta Ujian</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Kartu peserta lengkap dengan foto siswa, ID Login, Password, dan NISN sesuai filter kelas.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={filterClass}
            onChange={e => setFilterClass(e.target.value)}
            className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-white"
          >
            <option value="Semua">Semua Kelas</option>
            {allClasses.map(c => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => exportKartuUjianPdf(users, config, filterClass)}
            className="px-4 py-2 text-xs font-semibold rounded-xl bg-blue-700 hover:bg-blue-800 text-white flex items-center gap-1.5 cursor-pointer"
          >
            <FileDown className="w-4 h-4" />
            Download Kartu PDF ({students.length})
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {students.map(s => {
          const photo = getStudentPhoto(s.id, s.nisn, s.username);
          return (
            <div
              key={s.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <img
                    src={config.appLogo}
                    alt={config.appName}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-lg object-cover"
                  />
                  <div className="text-[11px]">
                    <p className="font-bold text-slate-900 leading-none">{config.appName}</p>
                    <p className="text-slate-500">Kartu Peserta CBT</p>
                  </div>
                </div>
                <span className="text-[11px] font-mono font-bold text-blue-800">{s.class}</span>
              </div>

              <div className="flex items-center gap-3">
                <StudentAvatar name={s.username} photoUrl={photo} size="lg" />
                <div className="text-xs space-y-0.5 min-w-0">
                  <p className="font-bold text-slate-900 truncate">{s.username}</p>
                  <p className="font-mono text-slate-600">ID Login: {s.id}</p>
                  <p className="font-mono text-slate-600">Password: {s.password}</p>
                  <p className="font-mono text-[11px] text-slate-500">NISN: {s.nisn || '-'}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
