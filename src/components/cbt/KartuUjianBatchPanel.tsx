import React, { useMemo, useRef, useState } from 'react';
import { FileText, Filter, Image as ImageIcon, Printer, Search } from 'lucide-react';
import {
  buildKartuUjianStudentData,
  DEFAULT_KARTU_UJIAN_CONFIG,
  downloadSingleKartuUjianJpg,
  downloadSingleKartuUjianPdf,
} from '../../lib/kartuUjianEngine';
import { KartuUjianPrintableCard } from './KartuUjianStudentWidget';

interface KartuUjianBatchPanelProps {
  students: any[];
  ujianList: any[];
  hasilUjianList?: any[];
  filterKelas: string;
  setFilterKelas: (kelas: string) => void;
  availableClasses: string[];
}

export default function KartuUjianBatchPanel({
  students,
  ujianList,
  hasilUjianList = [],
  filterKelas,
  setFilterKelas,
  availableClasses,
}: KartuUjianBatchPanelProps) {
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');
  const [downloading, setDownloading] = useState<'pdf' | 'jpg' | null>(null);
  const previewCardRef = useRef<HTMLDivElement>(null);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (students || []).filter((s) => {
      const k = String(s.class || s.kelas || '').trim();
      if (filterKelas && k.toLowerCase() !== filterKelas.toLowerCase()) return false;
      if (!q) return true;
      const name = String(s.name || s.nama || '').toLowerCase();
      const id = String(s.nopdkt || s.nisn || s.userID || s.id || '').toLowerCase();
      return name.includes(q) || id.includes(q) || k.toLowerCase().includes(q);
    });
  }, [students, filterKelas, search]);

  const activeStudent = useMemo(() => {
    if (filteredStudents.length === 0) return null;
    if (selectedId) {
      const found = filteredStudents.find(
        (s) => String(s.id || s.userID || s.nisn) === selectedId
      );
      if (found) return found;
    }
    return filteredStudents[0];
  }, [filteredStudents, selectedId]);

  const activeCardData = useMemo(() => {
    if (!activeStudent) return null;
    return buildKartuUjianStudentData(
      activeStudent,
      ujianList,
      undefined,
      DEFAULT_KARTU_UJIAN_CONFIG,
      hasilUjianList
    );
  }, [activeStudent, ujianList, hasilUjianList]);

  const handleDownload = async (mode: 'pdf' | 'jpg') => {
    if (!previewCardRef.current || !activeCardData) return;
    setDownloading(mode);
    try {
      if (mode === 'pdf') {
        await downloadSingleKartuUjianPdf(previewCardRef.current, activeCardData);
      } else {
        await downloadSingleKartuUjianJpg(previewCardRef.current, activeCardData);
      }
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama siswa / No. PDKT / NISN..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <Filter className="w-4 h-4 text-slate-400" />
            <select
              value={filterKelas}
              onChange={(e) => setFilterKelas(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
            >
              <option value="">Semua Kelas ({students.length})</option>
              {availableClasses.map((k) => (
                <option key={k} value={k}>
                  Kelas {k}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!activeCardData || downloading !== null}
            onClick={() => handleDownload('pdf')}
            className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{downloading === 'pdf' ? 'Menyimpan...' : 'PDF'}</span>
          </button>
          <button
            type="button"
            disabled={!activeCardData || downloading !== null}
            onClick={() => handleDownload('jpg')}
            className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>{downloading === 'jpg' ? 'Menyimpan...' : 'JPG'}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-3 max-h-[540px] overflow-y-auto space-y-1.5">
          <p className="text-xs font-bold text-slate-700 px-2 py-1">
            Daftar Peserta ({filteredStudents.length})
          </p>
          {filteredStudents.length === 0 ? (
            <p className="text-xs text-slate-500 p-4 text-center">
              Tidak ada data peserta yang cocok.
            </p>
          ) : (
            filteredStudents.slice(0, 150).map((s, idx) => {
              const sid = String(s.id || s.userID || s.nisn || idx);
              const isSelected = activeStudent && String(activeStudent.id || activeStudent.userID || activeStudent.nisn) === sid;
              return (
                <button
                  key={`${sid}-${idx}`}
                  type="button"
                  onClick={() => setSelectedId(sid)}
                  className={`w-full text-left px-3 py-2 rounded-xl border text-xs transition cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50 border-blue-400 text-blue-900 font-bold'
                      : 'bg-slate-50/70 border-slate-200/70 hover:bg-slate-100 text-slate-800'
                  }`}
                >
                  <div className="truncate">{s.name || s.nama}</div>
                  <div className="text-[10px] text-slate-500 font-mono">
                    {s.nopdkt || s.nisn || sid} &bull; Kelas {s.class || s.kelas || '-'}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-4 overflow-x-auto">
          {activeCardData ? (
            <KartuUjianPrintableCard ref={previewCardRef} data={activeCardData} />
          ) : (
            <div className="p-10 text-center text-xs text-slate-500">
              Pilih peserta untuk menampilkan pratinjau kartu ujian.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
