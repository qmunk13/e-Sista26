import React, { useMemo, useRef, useState } from 'react';
import { Download, FileText, IdCard, Image as ImageIcon, Printer } from 'lucide-react';
import {
  buildKartuUjianStudentData,
  DEFAULT_KARTU_UJIAN_CONFIG,
  downloadSingleKartuUjianJpg,
  downloadSingleKartuUjianPdf,
  type KartuUjianStudentData,
} from '../../lib/kartuUjianEngine';

export interface KartuUjianCardSheetProps {
  data: KartuUjianStudentData;
  config?: typeof DEFAULT_KARTU_UJIAN_CONFIG;
}

export const KartuUjianPrintableCard = React.forwardRef<HTMLDivElement, KartuUjianCardSheetProps>(
  ({ data, config = DEFAULT_KARTU_UJIAN_CONFIG }, ref) => {
    const { theme } = data;
    return (
      <div
        ref={ref}
        className="w-[780px] bg-white border-2 rounded-2xl overflow-hidden shadow-xs text-slate-900 select-none"
        style={{ borderColor: theme.primary }}
      >
        <div
          className="px-5 py-3 text-white flex items-center justify-between"
          style={{ backgroundColor: theme.primary }}
        >
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider opacity-90">
              {config.namaLembaga}
            </p>
            <h4 className="text-sm font-extrabold tracking-tight">
              KARTU PESERTA {config.judulKartu} ({config.singkatan})
            </h4>
            <p className="text-[10px] opacity-90">
              Semester {config.semester} &bull; Tahun Pelajaran {config.tahunAjaran}
            </p>
          </div>
          <div className="px-3 py-1 rounded-lg bg-white/15 text-xs font-black tracking-wider">
            {data.jenjangKelasLabel || data.kelasLabel}
          </div>
        </div>

        <div className="p-4 grid grid-cols-12 gap-4 items-start">
          <div className="col-span-4 space-y-2">
            <div className="w-24 h-30 mx-auto rounded-xl overflow-hidden border-2 bg-slate-50 flex items-center justify-center" style={{ borderColor: theme.light }}>
              {data.photoUrl ? (
                <img
                  src={data.photoUrl}
                  alt={data.nama}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-xl font-black text-slate-400">
                  {data.nama.slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>
            <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-200 text-[11px] space-y-1">
              <div>
                <span className="text-slate-500 block text-[10px]">Nama Peserta</span>
                <span className="font-bold text-slate-900 uppercase">{data.nama}</span>
              </div>
              <div className="grid grid-cols-2 gap-1 pt-1 border-t border-slate-200/70">
                <div>
                  <span className="text-slate-500 block text-[10px]">No. PDKT / ID</span>
                  <span className="font-mono font-bold">{data.nopdkt}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">NISN</span>
                  <span className="font-mono font-bold">{data.nisn}</span>
                </div>
              </div>
              <div className="pt-1 border-t border-slate-200/70">
                <span className="text-slate-500 block text-[10px]">Kata Sandi / PIN Kartu</span>
                <span className="font-mono font-black text-blue-700">{data.kataSandi || '-'}</span>
              </div>
            </div>
          </div>

          <div className="col-span-8">
            <table className="w-full text-[10px] border-collapse border border-slate-300">
              <thead>
                <tr style={{ backgroundColor: theme.tableHeaderBg, color: theme.tableHeaderText }}>
                  <th className="border border-slate-300 px-1.5 py-1 text-center w-7">No</th>
                  <th className="border border-slate-300 px-2 py-1 text-left">Mata Pelajaran</th>
                  <th className="border border-slate-300 px-1.5 py-1 text-center w-20">Tanggal</th>
                  <th className="border border-slate-300 px-1.5 py-1 text-center w-16">Token</th>
                  <th className="border border-slate-300 px-1.5 py-1 text-center w-12">Nilai</th>
                  <th className="border border-slate-300 px-1.5 py-1 text-center w-14">Paraf</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.no} className="even:bg-slate-50/70">
                    <td className="border border-slate-300 px-1.5 py-1 text-center tabular-nums">{r.no}</td>
                    <td className="border border-slate-300 px-2 py-1 font-semibold">{r.mapel}</td>
                    <td className="border border-slate-300 px-1.5 py-1 text-center tabular-nums">{r.tanggal || '-'}</td>
                    <td className="border border-slate-300 px-1.5 py-1 text-center font-mono font-bold">{r.token || '-'}</td>
                    <td className="border border-slate-300 px-1.5 py-1 text-center font-bold tabular-nums">{r.nilai || '-'}</td>
                    <td className="border border-slate-300 px-1.5 py-1 text-center text-[9px]">{r.parafLabel || (r.sudahMengerjakan ? '✓' : '')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }
);

KartuUjianPrintableCard.displayName = 'KartuUjianPrintableCard';

interface KartuUjianStudentWidgetProps {
  student: any;
  ujianList: any[];
  hasilUjianList?: any[];
}

export default function KartuUjianStudentWidget({
  student,
  ujianList,
  hasilUjianList = [],
}: KartuUjianStudentWidgetProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState<'pdf' | 'jpg' | null>(null);

  const cardData = useMemo(
    () =>
      buildKartuUjianStudentData(
        student,
        ujianList,
        undefined,
        DEFAULT_KARTU_UJIAN_CONFIG,
        hasilUjianList
      ),
    [student, ujianList, hasilUjianList]
  );

  const handleDownloadPdf = async () => {
    if (!cardRef.current) return;
    setDownloading('pdf');
    try {
      await downloadSingleKartuUjianPdf(cardRef.current, cardData);
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadJpg = async () => {
    if (!cardRef.current) return;
    setDownloading('jpg');
    try {
      await downloadSingleKartuUjianJpg(cardRef.current, cardData);
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <IdCard size={18} className="text-blue-600" />
            <span>Kartu Peserta Ujian CBT</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Unduh atau cetak kartu peserta ujian resmi Anda dalam format PDF atau JPG.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={downloading !== null}
            onClick={handleDownloadPdf}
            className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileText size={14} />
            <span>{downloading === 'pdf' ? 'Memproses...' : 'Unduh PDF'}</span>
          </button>
          <button
            type="button"
            disabled={downloading !== null}
            onClick={handleDownloadJpg}
            className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ImageIcon size={14} />
            <span>{downloading === 'jpg' ? 'Memproses...' : 'Unduh JPG'}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer size={14} />
            <span>Cetak</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto pb-2">
        <KartuUjianPrintableCard ref={cardRef} data={cardData} />
      </div>
    </div>
  );
}
