import React, { useState } from 'react';
import { Download } from 'lucide-react';

interface ModuleZipDownloadButtonProps {
  bundleId:
    | 'keuangan-tabungan'
    | 'siswa'
    | 'laporan'
    | 'absensi'
    | 'ujian-cbt'
    | 'akademik-penugasan'
    | 'operasional-lainnya'
    | 'semua-src'
    | 'spmb'
    | 'portal-publik'
    | 'portal-siswa'
    | 'portal-orang-tua'
    | 'guru'
    | 'superadmin'
    | 'tampilan';
  label?: string;
  fileName?: string;
  className?: string;
  onResult?: (res: { ok: boolean; message: string }) => void;
}

export default function ModuleZipDownloadButton({
  bundleId,
  label = 'Unduh Paket ZIP',
  fileName,
  className = '',
  onResult,
}: ModuleZipDownloadButtonProps) {
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const res = await fetch(`/api/download/modul/${encodeURIComponent(bundleId)}`, {
        credentials: 'include',
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName || `${bundleId}-bundle.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onResult?.({ ok: true, message: `${a.download} berhasil diunduh.` });
    } catch (err: any) {
      onResult?.({
        ok: false,
        message: `Gagal mengunduh paket ZIP: ${err?.message || String(err)}`,
      });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleDownload}
      disabled={downloading}
      className={
        className ||
        'inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition active:scale-95 disabled:opacity-50 cursor-pointer'
      }
    >
      <Download size={13} />
      <span>{downloading ? 'Mengunduh...' : label}</span>
    </button>
  );
}
