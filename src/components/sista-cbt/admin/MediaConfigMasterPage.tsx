import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  Download,
  Eye,
  FileSpreadsheet,
  Image as ImageIcon,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AppConfig, ImageItem, MasterData } from '../../../types/sistaku.ts';
import { apiRequest, downloadAuthorizedFile } from '../api.ts';
import { Modal } from '../SharedUI.tsx';

type NotifyFn = (type: 'success' | 'error' | 'info', text: string) => void;

/* ============================================================================
   1. FOLDER GAMBAR / MEDIA SOAL
   ============================================================================ */
export const ImagesPage: React.FC<{ notify: NotifyFn }> = ({ notify }) => {
  const [images, setImages] = useState<ImageItem[]>([]);
  const [fileName, setFileName] = useState('');
  const [directLink, setDirectLink] = useState('');
  const [search, setSearch] = useState('');
  const [pageSize, setPageSize] = useState(12);
  const [page, setPage] = useState(1);
  const [previewImg, setPreviewImg] = useState<ImageItem | null>(null);

  const loadImages = async () => {
    try {
      const res = await apiRequest<{ data: ImageItem[] }>('/api/images');
      setImages(res.data);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal memuat folder gambar.');
    }
  };

  useEffect(() => {
    void loadImages();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/images', {
        method: 'POST',
        body: { fileName: fileName || 'Gambar Soal', directLink },
      });
      setFileName('');
      setDirectLink('');
      notify('success', 'Gambar berhasil ditambahkan.');
      await loadImages();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menambah gambar.');
    }
  };

  const q = String(search ?? '').toLowerCase();
  const filtered = images.filter(
    (i) =>
      String(i.fileName ?? '').toLowerCase().includes(q) ||
      String(i.directLink ?? '').toLowerCase().includes(q)
  );
  const effectiveSize = pageSize === 0 ? Math.max(1, filtered.length) : pageSize;
  const totalPages = Math.max(1, Math.ceil(filtered.length / effectiveSize));
  const currentPage = Math.min(page, totalPages);
  const paginated =
    pageSize === 0
      ? filtered
      : filtered.slice((currentPage - 1) * effectiveSize, currentPage * effectiveSize);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Folder Media &amp; Gambar Soal</h2>
        <p className="text-xs text-slate-500">
          Kelola tautan gambar untuk digunakan kembali di Bank Soal CBT &amp; Konfigurasi Branding.
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-4">
          <label className="block text-xs font-bold text-slate-600 mb-1">Nama File / Label</label>
          <input
            type="text"
            required
            value={fileName}
            onChange={(e) => setFileName(e.target.value)}
            placeholder="Contoh: Diagram Sel Tumbuhan"
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
        </div>
        <div className="md:col-span-6">
          <label className="block text-xs font-bold text-slate-600 mb-1">URL Gambar (HTTP/HTTPS)</label>
          <input
            type="url"
            required
            value={directLink}
            onChange={(e) => setDirectLink(e.target.value)}
            placeholder="https://lh3.googleusercontent.com/..."
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            className="w-full py-2 px-3 rounded-lg bg-[#2b369e] text-white text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Simpan
          </button>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nama gambar atau tautan..."
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg"
          />
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-500">Tampilkan:</span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white font-semibold"
          >
            <option value={12}>12</option>
            <option value={24}>24</option>
            <option value={48}>48</option>
            <option value={0}>Semua</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <ImageIcon className="w-9 h-9 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-700">
            {images.length === 0 ? 'Folder Gambar Masih Kosong' : 'Tidak Ada Gambar Cocok'}
          </p>
          <p className="text-xs text-slate-400">
            Tambahkan URL gambar di atas agar mudah disisipkan ke dalam butir soal.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {paginated.map((img) => (
              <div
                key={img.imageID}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => setPreviewImg(img)}
                  className="h-36 bg-slate-100 flex items-center justify-center overflow-hidden relative group"
                  title="Klik untuk pratinjau penuh"
                >
                  <img
                    src={img.directLink}
                    alt={img.fileName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-slate-900/75 text-white text-[10px] font-semibold opacity-0 group-hover:opacity-100 transition inline-flex items-center gap-1">
                    <Eye className="w-3 h-3" /> Lihat
                  </span>
                </button>
                <div className="p-3 space-y-2">
                  <p className="text-xs font-bold text-slate-800 truncate">{img.fileName}</p>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(img.directLink);
                        notify('info', 'URL gambar disalin ke clipboard.');
                      }}
                      className="flex-1 py-1.5 px-2 rounded border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1"
                    >
                      <Copy className="w-3 h-3" /> Salin
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(
                          `<img src="${img.directLink}" alt="${img.fileName}" style="max-width:100%;width:600px" />`
                        );
                        notify('info', 'Tag HTML gambar disalin.');
                      }}
                      className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50"
                      title="Salin Tag HTML <img>"
                    >
                      <Code2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiRequest(`/api/images/${encodeURIComponent(img.imageID)}`, {
                          method: 'DELETE',
                        });
                        notify('success', 'Gambar dihapus.');
                        await loadImages();
                      }}
                      className="p-1.5 rounded border border-rose-200 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          {pageSize > 0 && filtered.length > pageSize && (
            <div className="flex items-center justify-between text-xs text-slate-600 bg-white border border-slate-200 rounded-xl px-4 py-2.5">
              <span className="tabular-nums">
                Menampilkan {(currentPage - 1) * effectiveSize + 1}–
                {Math.min(currentPage * effectiveSize, filtered.length)} dari {filtered.length} gambar
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded border border-slate-200 bg-white disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 font-mono font-semibold tabular-nums">
                  {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1.5 rounded border border-slate-200 bg-white disabled:opacity-40"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      <Modal
        open={Boolean(previewImg)}
        onClose={() => setPreviewImg(null)}
        title={previewImg?.fileName || 'Pratinjau Gambar'}
        maxWidth="max-w-2xl"
      >
        {previewImg && (
          <div className="space-y-3">
            <div className="bg-slate-100 rounded-lg p-3 flex items-center justify-center">
              <img
                src={previewImg.directLink}
                alt={previewImg.fileName}
                referrerPolicy="no-referrer"
                className="max-h-[60vh] object-contain rounded"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={previewImg.directLink}
                className="flex-1 px-3 py-1.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
              />
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(previewImg.directLink);
                  notify('info', 'URL gambar disalin.');
                }}
                className="px-3 py-1.5 rounded-lg bg-[#2b369e] text-white text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" /> Salin URL
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

/* ============================================================================
   2. KONFIGURASI APLIKASI
   ============================================================================ */
export const ConfigPage: React.FC<{
  config: AppConfig;
  onConfigUpdated: (next: AppConfig) => void;
  notify: NotifyFn;
}> = ({ config, onConfigUpdated, notify }) => {
  const [form, setForm] = useState<AppConfig>(config);
  const [saving, setSaving] = useState(false);
  const [gallery, setGallery] = useState<ImageItem[]>([]);

  useEffect(() => {
    setForm(config);
  }, [config]);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiRequest<{ data: ImageItem[] }>('/api/images');
        setGallery(res.data || []);
      } catch {
        // ignore if media folder empty
      }
    })();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest<{ data: AppConfig; message: string }>('/api/config', {
        method: 'PUT',
        body: form,
      });
      onConfigUpdated(res.data);
      notify('success', res.message);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Konfigurasi Aplikasi &amp; Sekolah</h2>
        <p className="text-xs text-slate-500">
          Pengaturan identitas SISTA ROMBEL, branding halaman login (pilih dari Folder Gambar atau URL), dan visibilitas nilai siswa.
        </p>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Nama Aplikasi</label>
            <input
              type="text"
              required
              value={form.app_name}
              onChange={(e) => setForm({ ...form, app_name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Tahun Ajaran</label>
            <input
              type="text"
              value={form.academic_year || ''}
              onChange={(e) => setForm({ ...form, academic_year: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1">Subjudul / Slogan</label>
          <input
            type="text"
            value={form.app_subtitle}
            onChange={(e) => setForm({ ...form, app_subtitle: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Nama Sekolah / Lembaga</label>
            <input
              type="text"
              value={form.school_name || ''}
              onChange={(e) => setForm({ ...form, school_name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Alamat Sekolah</label>
            <input
              type="text"
              value={form.school_address || ''}
              onChange={(e) => setForm({ ...form, school_address: e.target.value })}
              placeholder="Alamat lengkap untuk header Kartu Ujian..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        {/* Logo with Folder Gambar picker & live preview */}
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="block text-xs font-bold text-slate-700">Logo Aplikasi (URL / Folder Gambar)</label>
            {gallery.length > 0 && (
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) setForm({ ...form, app_logo: e.target.value });
                }}
                className="px-2.5 py-1 text-[11px] font-semibold border border-slate-300 rounded-lg bg-white text-slate-700"
              >
                <option value="">-- Pilih dari Folder Gambar --</option>
                {gallery.map((g) => (
                  <option key={g.imageID} value={g.directLink}>
                    {g.fileName}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-lg bg-white border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
              {form.app_logo ? (
                <img
                  src={form.app_logo}
                  alt="Preview Logo"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain p-1"
                />
              ) : (
                <ImageIcon className="w-5 h-5 text-slate-300" />
              )}
            </div>
            <input
              type="url"
              value={form.app_logo}
              onChange={(e) => setForm({ ...form, app_logo: e.target.value })}
              placeholder="https://..."
              className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            />
          </div>
        </div>

        {/* Background with Folder Gambar picker & live preview */}
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="block text-xs font-bold text-slate-700">Background Login (URL / Folder Gambar)</label>
            {gallery.length > 0 && (
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) setForm({ ...form, app_background: e.target.value });
                }}
                className="px-2.5 py-1 text-[11px] font-semibold border border-slate-300 rounded-lg bg-white text-slate-700"
              >
                <option value="">-- Pilih dari Folder Gambar --</option>
                {gallery.map((g) => (
                  <option key={g.imageID} value={g.directLink}>
                    {g.fileName}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="flex items-center gap-3">
            <div className="w-20 h-14 rounded-lg bg-white border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
              {form.app_background ? (
                <img
                  src={form.app_background}
                  alt="Preview Background"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <ImageIcon className="w-5 h-5 text-slate-300" />
              )}
            </div>
            <input
              type="url"
              value={form.app_background}
              onChange={(e) => setForm({ ...form, app_background: e.target.value })}
              placeholder="https://..."
              className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            />
          </div>
        </div>

        <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
          <input
            type="checkbox"
            checked={form.show_exam_result}
            onChange={(e) => setForm({ ...form, show_exam_result: e.target.checked })}
            className="w-4 h-4 rounded border-slate-300 text-[#2b369e]"
          />
          <span className="text-xs font-semibold text-slate-800">
            Tampilkan Nilai &amp; Pembahasan Langsung ke Siswa Setelah Selesai Ujian
          </span>
        </label>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-[#2b369e] hover:bg-indigo-900 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Save className="w-4 h-4" /> {saving ? 'Menyimpan...' : 'Simpan Konfigurasi'}
          </button>
        </div>
      </form>
    </div>
  );
};

/* ============================================================================
   3. DATA MASTER & SINKRONISASI EXCEL WORKBOOK
   ============================================================================ */
export const MasterDataPage: React.FC<{ notify: NotifyFn }> = ({ notify }) => {
  const [kelasText, setKelasText] = useState('');
  const [mapelText, setMapelText] = useState('');
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiRequest<{ data: MasterData }>('/api/master-data');
        setKelasText(res.data.listKelas.join('\n'));
        setMapelText(res.data.listMapel.join('\n'));
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'Gagal memuat data master.');
      }
    })();
  }, []);

  const handleSaveMaster = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const listKelas = kelasText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const listMapel = mapelText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await apiRequest<{ message: string }>('/api/master-data', {
        method: 'PUT',
        body: { listKelas, listMapel },
      });
      notify('success', res.message);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menyimpan data master.');
    }
  };

  const handleImportWorkbook = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSyncing(true);
    try {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let binary = '';
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const base64 = btoa(binary);
      const res = await apiRequest<{ message: string }>('/api/excel/import', {
        method: 'POST',
        body: { base64 },
      });
      notify('success', res.message);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal sinkronisasi workbook.');
    } finally {
      setSyncing(false);
    }
  };

  const handleSyncWorkspaceWorksheets = async () => {
    setSyncing(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/excel/sync-worksheets', {
        method: 'POST',
      });
      notify('success', res.message);
      const mRes = await apiRequest<{ data: MasterData }>('/api/master-data');
      setKelasText(mRes.data.listKelas.join('\n'));
      setMapelText(mRes.data.listMapel.join('\n'));
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal memuat ulang worksheets.');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Data Master &amp; Sinkronisasi Excel</h2>
        <p className="text-xs text-slate-500">
          Kelola daftar resmi kelas &amp; mata pelajaran serta ekspor/impor workbook `.xlsx` lengkap.
        </p>
      </div>

      {/* Workbook Sync Box */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Sinkronisasi Workbook Excel (.xlsx)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Unduh seluruh database (Users, Exams, Questions, Responses, TAGIHAN, TABUNGAN) ke Excel atau unggah workbook baru.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleSyncWorkspaceWorksheets()}
            className="px-3.5 py-2 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-xs font-bold text-[#2b369e] flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} /> Muat Ulang /xl/worksheets
          </button>
          <button
            type="button"
            onClick={() => void downloadAuthorizedFile('/api/excel/export', 'SISTA_ROMBEL_CBT_BACKUP.xlsx')}
            className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" /> Ekspor Workbook
          </button>
          <label className="px-3.5 py-2 rounded-lg bg-[#2b369e] hover:bg-indigo-900 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-4 h-4" /> {syncing ? 'Mengimpor...' : 'Impor Workbook .xlsx'}
            <input type="file" accept=".xlsx,.xls" className="hidden" onChange={handleImportWorkbook} />
          </label>
        </div>
      </div>

      <form onSubmit={handleSaveMaster} className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
            Daftar Kelas (Satu kelas per baris)
          </label>
          <textarea
            rows={10}
            value={kelasText}
            onChange={(e) => setKelasText(e.target.value)}
            className="w-full p-3 text-xs font-mono border border-slate-300 rounded-lg"
          />
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
            Daftar Mata Pelajaran (Satu mapel per baris)
          </label>
          <textarea
            rows={10}
            value={mapelText}
            onChange={(e) => setMapelText(e.target.value)}
            className="w-full p-3 text-xs font-mono border border-slate-300 rounded-lg"
          />
        </div>
        <div className="md:col-span-2 flex justify-end">
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-[#2b369e] text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Save className="w-4 h-4" /> Simpan Data Master
          </button>
        </div>
      </form>
    </div>
  );
};
