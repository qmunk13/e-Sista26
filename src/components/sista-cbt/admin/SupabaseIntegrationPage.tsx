import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Database,
  Download,
  RefreshCw,
  Server,
  ShieldCheck,
  UploadCloud,
  DownloadCloud,
  AlertTriangle,
} from 'lucide-react';
import { apiRequest } from '../api.ts';

type NotifyFn = (type: 'success' | 'error' | 'info', text: string) => void;

interface SupabaseTableStatus {
  name: string;
  ready: boolean;
  count: number;
  error?: string;
}

interface SupabaseStatusData {
  configured: boolean;
  hasUrl: boolean;
  hasServiceKey: boolean;
  urlPreview: string;
  connected: boolean;
  latencyMs: number;
  allTablesReady: boolean;
  tables: SupabaseTableStatus[];
  missingTables: string[];
  localCounts?: Record<string, number>;
  message: string;
}

const TABLE_LABELS: Record<string, { title: string; source: string }> = {
  cbt_config: { title: 'Konfigurasi Sistem', source: 'Sheet: Konfigurasi' },
  cbt_master_data: { title: 'Master Kelas & Mapel', source: 'Sheet: Master_Data' },
  cbt_users: { title: 'Pengguna & Siswa (500+)', source: 'Sheet: Users' },
  cbt_exams: { title: 'Jadwal & Sesi Ujian', source: 'Sheet: Exams' },
  cbt_questions: { title: 'Bank Soal (3.500+)', source: 'Sheet: Questions' },
  cbt_responses: { title: 'Jawaban & Nilai Peserta', source: 'Sheet: Responses' },
  cbt_violation_logs: { title: 'Log Pelanggaran', source: 'Sheet: Logs' },
  cbt_images: { title: 'Folder Media & Gambar', source: 'Sheet: Gambar' },
  sista_penilaian_karakter: { title: 'SISTA: Penilaian Karakter (35% + 65%)', source: 'Karakter • Kehadiran • Keuangan • Akademik' },
};

export const SupabaseIntegrationPage: React.FC<{ notify: NotifyFn }> = ({ notify }) => {
  const [status, setStatus] = useState<SupabaseStatusData | null>(null);
  const [sqlSchema, setSqlSchema] = useState('');
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState<'push' | 'pull' | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [statusRes, schemaRes] = await Promise.all([
        apiRequest<{ data: SupabaseStatusData }>('/api/supabase/status'),
        apiRequest<{ sql: string }>('/api/supabase/schema'),
      ]);
      setStatus(statusRes.data);
      setSqlSchema(schemaRes.sql);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal memeriksa status Supabase.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleCopySql = async () => {
    if (!sqlSchema) return;
    await navigator.clipboard?.writeText(sqlSchema);
    setCopiedSql(true);
    notify('success', 'Skrip SQL 9 tabel SISTA CBT & Penilaian Karakter berhasil disalin.');
    setTimeout(() => setCopiedSql(false), 2500);
  };

  const handleDownloadSql = () => {
    if (!sqlSchema) return;
    const blob = new Blob([sqlSchema], { type: 'text/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'SISTA_ROMBEL_CBT_SUPABASE.sql';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handlePush = async () => {
    setSyncing('push');
    try {
      const res = await apiRequest<{ message: string }>('/api/supabase/push', { method: 'POST' });
      notify('success', res.message);
      await loadAll();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal mengunggah data ke Supabase.');
    } finally {
      setSyncing(null);
    }
  };

  const handlePull = async () => {
    setSyncing('pull');
    try {
      const res = await apiRequest<{ message: string }>('/api/supabase/pull', { method: 'POST' });
      notify('success', res.message);
      await loadAll();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menarik data dari Supabase.');
    } finally {
      setSyncing(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Integrasi Backend Supabase PostgreSQL
          </h2>
          <p className="text-xs text-slate-500">
            Sinkronisasi server-side 11 tabel (8 CBT + 3 SISTA Fase 1: Profil Siswa, Orang Tua, &amp; Penilaian Karakter).
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading}
          className="px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 self-start disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Cek Status Koneksi
        </button>
      </div>

      {/* Status Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                status?.allTablesReady
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : status?.configured
                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                    : 'bg-slate-100 text-slate-600 border border-slate-200'
              }`}
            >
              <Cloud className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-slate-900">
                  {status?.allTablesReady
                    ? 'Terhubung & Siap Produksi'
                    : status?.configured
                      ? 'Menunggu Pembuatan Tabel SQL'
                      : 'Menunggu Konfigurasi Secrets Server'}
                </h3>
                {status?.urlPreview && (
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-mono">
                    {status.urlPreview}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600">
                {loading
                  ? 'Memeriksa kredensial server dan status 11 tabel Supabase...'
                  : status?.message}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handlePush()}
              disabled={!status?.allTablesReady || syncing !== null}
              className="px-3.5 py-2 rounded-lg bg-[#2b369e] text-white text-xs font-bold flex items-center gap-1.5 hover:bg-[#232c82] disabled:opacity-50"
            >
              <UploadCloud className="w-4 h-4" />
              {syncing === 'push' ? 'Mengunggah...' : 'Push Lokal/Excel → Supabase'}
            </button>
            <button
              type="button"
              onClick={() => void handlePull()}
              disabled={!status?.allTablesReady || syncing !== null}
              className="px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-slate-800 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-50 disabled:opacity-50"
            >
              <DownloadCloud className="w-4 h-4" />
              {syncing === 'pull' ? 'Mengambil...' : 'Pull Supabase → Server'}
            </button>
          </div>
        </div>

        {/* Secrets Setup Checklist when not configured */}
        {!loading && status && !status.configured && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 space-y-2">
            <div className="flex items-center gap-2 text-amber-900 text-xs font-bold">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Cara Menghubungkan Proyek Supabase Anda (Aman via Server Secrets)</span>
            </div>
            <ol className="text-xs text-amber-900 space-y-1.5 list-decimal list-inside">
              <li>
                Buka panel <strong>Secrets</strong> di AI Studio, lalu tambahkan 2 variabel berikut:
                <div className="mt-1.5 grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[11px]">
                  <div className="bg-white border border-amber-200 rounded px-2.5 py-1.5 flex items-center justify-between">
                    <span>SUPABASE_URL</span>
                    <span className={status.hasUrl ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}>
                      {status.hasUrl ? 'Terisi' : 'Belum diisi'}
                    </span>
                  </div>
                  <div className="bg-white border border-amber-200 rounded px-2.5 py-1.5 flex items-center justify-between">
                    <span>SUPABASE_SERVICE_ROLE_KEY</span>
                    <span className={status.hasServiceKey ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}>
                      {status.hasServiceKey ? 'Terisi' : 'Belum diisi'}
                    </span>
                  </div>
                </div>
              </li>
              <li>
                Jalankan skrip SQL di bawah pada menu <strong>Supabase Dashboard → SQL Editor → New Query</strong>.
              </li>
              <li>
                Klik <strong>Cek Status Koneksi</strong> di kanan atas, lalu tekan <strong>Push Lokal/Excel → Supabase</strong> untuk mengisi 3.591+ soal dan data awal.
              </li>
            </ol>
          </div>
        )}

        {/* Architecture Info for 500+ students */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
          <div className="border border-slate-200 rounded-lg p-3 bg-slate-50/70 flex items-start gap-2.5">
            <Server className="w-4 h-4 text-[#2b369e] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-slate-800">Siap 500+ Siswa Bersamaan</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Bacaan soal diambil dari memori server sub-milidetik; simpan jawaban peserta di-upsert per baris secara asinkron.
              </p>
            </div>
          </div>
          <div className="border border-slate-200 rounded-lg p-3 bg-slate-50/70 flex items-start gap-2.5">
            <Database className="w-4 h-4 text-[#2b369e] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-slate-800">Paginasi &amp; Batch Otomatis</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Menarik &gt;3.500 soal melewati batas 1.000 baris bawaan Supabase dan mengunggah dalam batch 250–300 baris.
              </p>
            </div>
          </div>
          <div className="border border-slate-200 rounded-lg p-3 bg-slate-50/70 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#2b369e] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-slate-800">Kunci Terisolasi &amp; RLS Aktif</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Service Role Key hanya berjalan di server Node.js; seluruh 11 tabel mengaktifkan Row Level Security.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 11 Tables Matrix */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            Status 11 Tabel PostgreSQL (8 CBT + 3 SISTA Fase 1)
          </h3>
          <span className="text-xs font-mono text-slate-500">
            {status ? `${status.tables.filter((t) => t.ready).length} / 11 Tabel Siap` : '—'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {(status?.tables || []).map((tbl) => {
            const meta = TABLE_LABELS[tbl.name];
            const localCount = status?.localCounts?.[tbl.name];
            return (
              <div
                key={tbl.name}
                className="border border-slate-200 rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 truncate">
                    {meta?.title || tbl.name}
                  </p>
                  <p className="text-[11px] font-mono text-slate-400 truncate">
                    {tbl.name} • {meta?.source || ''}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  {tbl.ready ? (
                    <div className="flex items-center justify-end gap-1 text-emerald-700 text-xs font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span className="tabular-nums">{tbl.count.toLocaleString('id-ID')} cloud</span>
                    </div>
                  ) : (
                    <span className="text-[11px] font-semibold text-slate-400">Cloud belum siap</span>
                  )}
                  {typeof localCount === 'number' && (
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      Lokal/Excel: {localCount.toLocaleString('id-ID')}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SQL Schema Box */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Skrip SQL DDL Lengkap (Jalankan di Supabase SQL Editor)
            </h3>
            <p className="text-xs text-slate-500">
              Mencakup seluruh 11 tabel CBT &amp; SISTA Fase 1, indeks performa 500+ siswa, dan aktivasi RLS.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopySql()}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
            >
              {copiedSql ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedSql ? 'Disalin' : 'Salin SQL'}
            </button>
            <button
              type="button"
              onClick={handleDownloadSql}
              className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Unduh .SQL
            </button>
          </div>
        </div>

        <pre className="bg-slate-900 text-slate-100 rounded-lg p-4 text-[11px] font-mono overflow-x-auto max-h-80 leading-relaxed">
          {sqlSchema || 'Memuat skrip SQL...'}
        </pre>
      </div>
    </div>
  );
};
