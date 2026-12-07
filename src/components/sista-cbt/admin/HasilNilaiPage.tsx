import React, { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Calculator,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileCheck2,
  FileSpreadsheet,
  Printer,
  RotateCcw,
  Search,
  Unlock,
  XCircle,
} from 'lucide-react';
import type { AnswerDetailItem, Exam } from '../../../types/sistaku.ts';
import { apiRequest, formatDateId } from '../api.ts';
import { ConfirmModal, Modal, RichContent, StatusLabel } from '../SharedUI.tsx';

type NotifyFn = (type: 'success' | 'error' | 'info', text: string) => void;

interface ResultRow {
  responseID: string;
  userID: string;
  nama: string;
  kelas: string;
  score: number;
  status: string;
  violationCount: number;
  startTime: string;
  submitTime: string;
  manualEssayScore: number | null;
}

interface DetailResponse {
  responseID: string;
  examID: string;
  examSubject: string;
  kkm: number;
  studentID: string;
  studentName: string;
  studentClass: string;
  score: number;
  status: string;
  submitTime: string;
  violationCount: number;
  manualEssayScore: number;
  maxEssayPoints: number;
  essayQuestions: Array<{
    questionID: string;
    content: string;
    point: number;
    rubric: unknown;
    studentAnswer: unknown;
  }>;
  details: AnswerDetailItem[];
}

export const HasilNilaiPage: React.FC<{ notify: NotifyFn }> = ({ notify }) => {
  const [exams, setExams] = useState<Exam[]>([]);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  const [rows, setRows] = useState<ResultRow[]>([]);
  const [hasEssay, setHasEssay] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  const [detailModal, setDetailModal] = useState<DetailResponse | null>(null);
  const [essayModal, setEssayModal] = useState<DetailResponse | null>(null);
  const [essayInput, setEssayInput] = useState(0);
  const [resetTarget, setResetTarget] = useState<ResultRow | null>(null);
  const [pageSize, setPageSize] = useState(25);
  const [page, setPage] = useState(1);
  const [exportingLjkId, setExportingLjkId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiRequest<{ data: Exam[] }>('/api/exams');
        setExams(res.data);
        if (res.data.length > 0) {
          const withResponses = res.data.find((e) => (e.responseCount || 0) > 0);
          setSelectedExamId((withResponses || res.data[0]).examID);
        }
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'Gagal memuat daftar ujian.');
      }
    })();
  }, []);

  const loadResults = async (examId: string) => {
    if (!examId) return;
    setLoading(true);
    try {
      const res = await apiRequest<{
        exam: Exam;
        hasEssay: boolean;
        data: ResultRow[];
      }>(`/api/results/${encodeURIComponent(examId)}`);
      setSelectedExam(res.exam);
      setHasEssay(res.hasEssay);
      setRows(res.data);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal memuat hasil ujian.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedExamId) void loadResults(selectedExamId);
  }, [selectedExamId]);

  const openDetail = async (responseId: string, mode: 'detail' | 'essay') => {
    try {
      const res = await apiRequest<DetailResponse>(
        `/api/results/detail/${encodeURIComponent(responseId)}`
      );
      if (mode === 'detail') {
        setDetailModal(res);
      } else {
        setEssayModal(res);
        setEssayInput(res.manualEssayScore || 0);
      }
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal memuat detail LJK.');
    }
  };

  const handleSaveEssayGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!essayModal) return;
    try {
      const res = await apiRequest<{ finalScore: number; message: string }>(
        `/api/results/${encodeURIComponent(essayModal.responseID)}/grade-essay`,
        { method: 'POST', body: { essayScore: essayInput } }
      );
      notify('success', `${res.message} (Skor baru: ${res.finalScore})`);
      setEssayModal(null);
      await loadResults(selectedExamId);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menyimpan nilai esai.');
    }
  };

  const handleUnlock = async (responseId: string) => {
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/results/${encodeURIComponent(responseId)}/unlock`,
        { method: 'POST' }
      );
      notify('success', res.message);
      await loadResults(selectedExamId);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal membuka kunci siswa.');
    }
  };

  const handleReset = async () => {
    if (!resetTarget) return;
    try {
      await apiRequest(`/api/results/${encodeURIComponent(resetTarget.responseID)}`, {
        method: 'DELETE',
      });
      notify('success', 'Data pengerjaan siswa berhasil di-reset.');
      setResetTarget(null);
      await loadResults(selectedExamId);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal mereset data siswa.');
    }
  };

  const handleRecalculate = async () => {
    if (!selectedExamId) return;
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/results/recalculate/${encodeURIComponent(selectedExamId)}`,
        { method: 'POST' }
      );
      notify('success', res.message);
      await loadResults(selectedExamId);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menghitung ulang.');
    }
  };

  const exportExcel = () => {
    if (rows.length === 0) {
      notify('info', 'Belum ada nilai untuk diekspor.');
      return;
    }
    const data = rows.map((r, idx) => ({
      No: idx + 1,
      UserID: r.userID,
      Nama: r.nama,
      Kelas: r.kelas,
      Nilai: r.score,
      Status: r.status,
      Pelanggaran: r.violationCount,
      WaktuKumpul: formatDateId(r.submitTime, true),
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Nilai');
    XLSX.writeFile(wb, `Nilai_${selectedExam?.subject || selectedExamId}.xlsx`);
  };

  const exportStudentLjkExcel = async (responseId: string, studentName: string) => {
    setExportingLjkId(responseId);
    try {
      const res = await apiRequest<DetailResponse>(
        `/api/results/detail/${encodeURIComponent(responseId)}`
      );
      const details = res.details || [];
      if (details.length === 0) {
        notify('info', 'Detail LJK kosong.');
        return;
      }

      const objectivePts = details.reduce(
        (sum, d) => (d.type === 'Esai' ? sum : sum + (Number(d.earnedPoint) || 0)),
        0
      );
      const essayPts = Number(res.manualEssayScore) || 0;
      const totalEarned = Math.round((objectivePts + essayPts) * 100) / 100;
      const totalMax = details.reduce((sum, d) => sum + (Number(d.maxPoint) || 10), 0);
      const calcScore = totalMax > 0 ? Math.round((totalEarned / totalMax) * 100) : 0;
      const stripTag = (s: string) => s.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      const dateStr = new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });

      const sheetData: Array<Array<string | number>> = [
        ['LAPORAN HASIL UJIAN BERBASIS KOMPUTER (LJK)'],
        [`${res.examSubject} · Kelas ${res.studentClass}`],
        [],
        ['Nama Siswa', res.studentName, '', 'Mata Pelajaran', res.examSubject],
        ['ID Peserta', res.studentID, '', 'Tanggal Cetak', dateStr],
        ['Waktu Kumpul', formatDateId(res.submitTime, true), '', 'Nilai Akhir', res.score],
        [],
        ['NO', 'TIPE SOAL', 'PERTANYAAN', 'JAWABAN SISWA', 'KUNCI JAWABAN', 'STATUS', 'POIN'],
        ...details.map((d) => [
          d.no,
          d.type,
          stripTag(d.content),
          d.studentAnswerDisplay,
          d.correctAnswerDisplay,
          d.type === 'Esai'
            ? res.manualEssayScore > 0
              ? 'DIKOREKSI'
              : 'MENUNGGU KOREKSI'
            : d.isCorrect
              ? 'BENAR'
              : d.isPartial
                ? 'SEBAGIAN'
                : 'SALAH',
          d.earnedPoint,
        ]),
        [],
        ['', '', '', '', '', 'POIN OBJEKTIF', Math.round(objectivePts * 100) / 100],
        ['', '', '', '', '', 'POIN ESAI (KOREKSI GURU)', essayPts],
        ['', '', '', '', '', 'TOTAL POIN DIPEROLEH', totalEarned],
        ['', '', '', '', '', 'TOTAL BOBOT MAKSIMAL', totalMax],
        ['', '', '', '', '', 'RUMUS NILAI', '(Skor / Bobot) x 100'],
        ['', '', '', '', '', 'PERHITUNGAN', `(${totalEarned} / ${totalMax}) x 100 = ${calcScore}`],
        ['', '', '', '', '', 'NILAI AKHIR RESMI', res.score],
        [],
        ['', 'Mengetahui,', '', '', `Guru Mata Pelajaran (${dateStr})`],
        ['', 'Orang Tua / Wali', '', '', ''],
        [],
        [],
        ['', '( ........................ )', '', '', '( ........................ )'],
      ];

      const ws = XLSX.utils.aoa_to_sheet(sheetData);
      ws['!cols'] = [
        { wch: 6 },
        { wch: 15 },
        { wch: 45 },
        { wch: 30 },
        { wch: 30 },
        { wch: 24 },
        { wch: 24 },
      ];
      ws['!merges'] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 6 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 6 } },
      ];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Laporan Hasil');
      const cleanName = studentName.replace(/[^a-z0-9]/gi, '_');
      XLSX.writeFile(wb, `LJK_${cleanName}_${selectedExam?.subject || res.examID}.xlsx`);
      notify('success', `Laporan LJK ${studentName} berhasil diunduh.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal membuat file LJK Excel.');
    } finally {
      setExportingLjkId(null);
    }
  };

  const q = String(search ?? '').toLowerCase();
  const filtered = rows.filter(
    (r) =>
      String(r.nama ?? '').toLowerCase().includes(q) ||
      String(r.userID ?? '').toLowerCase().includes(q) ||
      String(r.kelas ?? '').toLowerCase().includes(q)
  );

  const avgScore =
    filtered.length > 0
      ? Math.round(filtered.reduce((acc, r) => acc + r.score, 0) / filtered.length)
      : 0;
  const maxScore = filtered.length > 0 ? Math.max(...filtered.map((r) => r.score)) : 0;
  const minScore = filtered.length > 0 ? Math.min(...filtered.map((r) => r.score)) : 0;
  const kkmValue = selectedExam?.kkm || 75;
  const passedCount = filtered.filter((r) => r.score >= kkmValue).length;

  const effectiveSize = pageSize === 0 ? Math.max(1, filtered.length) : pageSize;
  const totalPages = Math.max(1, Math.ceil(filtered.length / effectiveSize));
  const currentPage = Math.min(page, totalPages);
  const paginated =
    pageSize === 0
      ? filtered
      : filtered.slice((currentPage - 1) * effectiveSize, currentPage * effectiveSize);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Hasil Ujian &amp; Koreksi Nilai</h2>
          <p className="text-xs text-slate-500">
            Rekapitulasi nilai otomatis, koreksi soal esai manual, detail LJK siswa, dan ekspor Excel.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleRecalculate()}
            disabled={!selectedExamId}
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5"
          >
            <Calculator className="w-3.5 h-3.5" /> Hitung Ulang Skor
          </button>
          <button
            type="button"
            onClick={exportExcel}
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Ekspor Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-lg bg-[#2b369e] text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" /> Cetak Rekap
          </button>
        </div>
      </div>

      <div className={`grid grid-cols-1 md:grid-cols-12 gap-3 bg-white border border-slate-200 rounded-xl p-3 no-print`}>
        <div className="md:col-span-5">
          <select
            value={selectedExamId}
            onChange={(e) => {
              setSelectedExamId(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 text-xs font-semibold border border-slate-200 rounded-lg bg-white"
          >
            {exams.map((ex) => (
              <option key={ex.examID} value={ex.examID}>
                {ex.subject} · Kelas {ex.class} ({ex.examID}) — {ex.responseCount ?? 0} hasil
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-4 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nama atau NISN siswa..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
        </div>
        <div className="md:col-span-3 flex items-center justify-end gap-2 text-xs">
          <span className="text-slate-500">Tampilkan:</span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white font-semibold"
          >
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
            <option value={0}>Semua</option>
          </select>
        </div>
      </div>

      {/* KPI Strip */}
      <div className={`grid grid-cols-2 sm:grid-cols-5 gap-3 ${detailModal ? 'no-print' : ''}`}>
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3">
          <p className="text-[11px] font-bold uppercase text-slate-500">Peserta</p>
          <p className="text-lg font-extrabold text-slate-900 tabular-nums mt-0.5">{filtered.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3">
          <p className="text-[11px] font-bold uppercase text-slate-500">Rata-rata</p>
          <p className="text-lg font-extrabold text-[#2b369e] tabular-nums mt-0.5">{avgScore}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3">
          <p className="text-[11px] font-bold uppercase text-slate-500">Tertinggi</p>
          <p className="text-lg font-extrabold text-emerald-700 tabular-nums mt-0.5">{maxScore}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3">
          <p className="text-[11px] font-bold uppercase text-slate-500">Terendah</p>
          <p className="text-lg font-extrabold text-rose-700 tabular-nums mt-0.5">{minScore}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3">
          <p className="text-[11px] font-bold uppercase text-slate-500">Lulus KKM ({kkmValue})</p>
          <p className="text-lg font-extrabold text-slate-900 tabular-nums mt-0.5">
            {passedCount}/{filtered.length}
          </p>
        </div>
      </div>

      <div className={`bg-white border border-slate-200 rounded-xl overflow-hidden ${detailModal ? 'no-print' : ''}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-3 px-4 text-center w-12">No</th>
                <th className="py-3 px-4 text-left">Siswa</th>
                <th className="py-3 px-4 text-left">Kelas</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Pelanggaran</th>
                <th className="py-3 px-4 text-right">Nilai</th>
                <th className="py-3 px-4 text-right no-print">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-400">
                    Memuat data nilai...
                  </td>
                </tr>
              ) : paginated.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-400">
                    Belum ada peserta yang mengerjakan ujian ini.
                  </td>
                </tr>
              ) : (
                paginated.map((r, i) => (
                  <tr key={r.responseID} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 text-center font-mono text-xs text-slate-500 tabular-nums">
                      {(currentPage - 1) * effectiveSize + i + 1}
                    </td>
                    <td className="py-2.5 px-4">
                      <p className="font-bold text-slate-900 text-xs">{r.nama}</p>
                      <p className="font-mono text-[11px] text-slate-400">{r.userID}</p>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-700">{r.kelas}</td>
                    <td className="py-2.5 px-4 text-center">
                      <StatusLabel status={r.status} />
                    </td>
                    <td className="py-2.5 px-4 text-center font-mono text-xs tabular-nums text-slate-600">
                      {r.violationCount}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-sm font-extrabold tabular-nums text-slate-900">
                      {r.score}
                    </td>
                    <td className="py-2.5 px-4 text-right no-print">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void openDetail(r.responseID, 'detail')}
                          className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50"
                          title="Detail LJK"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={exportingLjkId === r.responseID}
                          onClick={() => void exportStudentLjkExcel(r.responseID, r.nama)}
                          className="p-1.5 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                          title="Unduh Laporan LJK (.xlsx)"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5" />
                        </button>
                        {hasEssay && (
                          <button
                            type="button"
                            onClick={() => void openDetail(r.responseID, 'essay')}
                            className="px-2 py-1 rounded border border-indigo-200 bg-indigo-50 text-[#2b369e] text-xs font-semibold hover:bg-indigo-100 inline-flex items-center gap-1"
                            title="Koreksi Esai"
                          >
                            <FileCheck2 className="w-3.5 h-3.5" /> Esai
                          </button>
                        )}
                        {r.status === 'Curang' && (
                          <button
                            type="button"
                            onClick={() => void handleUnlock(r.responseID)}
                            className="p-1.5 rounded border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                            title="Buka Kunci (Unlock)"
                          >
                            <Unlock className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setResetTarget(r)}
                          className="p-1.5 rounded border border-rose-200 text-rose-600 hover:bg-rose-50"
                          title="Reset Ujian Siswa"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {pageSize > 0 && filtered.length > pageSize && (
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-600 no-print">
            <span className="tabular-nums">
              Menampilkan {(currentPage - 1) * effectiveSize + 1}–
              {Math.min(currentPage * effectiveSize, filtered.length)} dari {filtered.length} hasil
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
      </div>

      {/* Detail LJK Modal */}
      <Modal
        open={Boolean(detailModal)}
        onClose={() => setDetailModal(null)}
        title={`Detail LJK — ${detailModal?.studentName || ''}`}
        subtitle={
          detailModal
            ? `${detailModal.examSubject} · Nilai ${detailModal.score} · Kelas ${detailModal.studentClass}`
            : ''
        }
        maxWidth="max-w-4xl"
      >
        {detailModal && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs">
              <div>
                <span className="text-slate-500">ID Siswa:</span>{' '}
                <strong className="font-mono">{detailModal.studentID}</strong> ·{' '}
                <span className="text-slate-500">Waktu Kumpul:</span>{' '}
                <strong>{formatDateId(detailModal.submitTime, true)}</strong>
              </div>
              <div className="flex items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={() =>
                    void exportStudentLjkExcel(detailModal.responseID, detailModal.studentName)
                  }
                  className="px-3 py-1.5 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold flex items-center gap-1"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" /> Excel LJK
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded bg-[#2b369e] text-white font-semibold flex items-center gap-1"
                >
                  <Printer className="w-3.5 h-3.5" /> Cetak LJK
                </button>
              </div>
            </div>
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
                  <tr>
                    <th className="py-2 px-3 text-center">No</th>
                    <th className="py-2 px-3 text-left">Tipe</th>
                    <th className="py-2 px-3 text-left">Soal</th>
                    <th className="py-2 px-3 text-left">Jawaban Siswa</th>
                    <th className="py-2 px-3 text-left">Kunci</th>
                    <th className="py-2 px-3 text-right">Poin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {detailModal.details.map((d) => (
                    <tr key={d.questionID} className="align-top">
                      <td className="py-2.5 px-3 text-center font-mono font-bold">{d.no}</td>
                      <td className="py-2.5 px-3 font-semibold">{d.type}</td>
                      <td className="py-2.5 px-3 max-w-xs">
                        <RichContent html={d.content} />
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="inline-flex items-start gap-1">
                          {d.type !== 'Esai' &&
                            (d.isCorrect ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                            ))}
                          <span>{d.studentAnswerDisplay}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{d.correctAnswerDisplay}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                        {d.earnedPoint}/{d.maxPoint}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {(() => {
              const objPts = detailModal.details.reduce(
                (acc, item) => (item.type === 'Esai' ? acc : acc + (Number(item.earnedPoint) || 0)),
                0
              );
              const esaiPts = Number(detailModal.manualEssayScore) || 0;
              const maxPts = detailModal.details.reduce(
                (acc, item) => acc + (Number(item.maxPoint) || 10),
                0
              );
              return (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs">
                  <div>
                    <p className="text-[11px] font-bold uppercase text-slate-500">Poin Objektif</p>
                    <p className="font-mono font-bold text-slate-900 tabular-nums mt-0.5">
                      {Math.round(objPts * 100) / 100}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase text-slate-500">Poin Esai (Guru)</p>
                    <p className="font-mono font-bold text-indigo-700 tabular-nums mt-0.5">
                      {esaiPts} / {detailModal.maxEssayPoints}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase text-slate-500">Total / Bobot Maks</p>
                    <p className="font-mono font-bold text-slate-900 tabular-nums mt-0.5">
                      {Math.round((objPts + esaiPts) * 100) / 100} / {maxPts}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase text-slate-500">Nilai Akhir Resmi</p>
                    <p className="text-base font-mono font-extrabold text-[#2b369e] tabular-nums">
                      {detailModal.score}
                    </p>
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </Modal>

      {/* Essay Grading Modal */}
      <Modal
        open={Boolean(essayModal)}
        onClose={() => setEssayModal(null)}
        title={`Koreksi Jawaban Esai — ${essayModal?.studentName || ''}`}
        subtitle={`Bobot maksimal seluruh soal esai: ${essayModal?.maxEssayPoints || 0} poin`}
        maxWidth="max-w-2xl"
      >
        {essayModal && (
          <form onSubmit={handleSaveEssayGrade} className="space-y-4">
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {essayModal.essayQuestions.map((eq, idx) => (
                <div key={eq.questionID} className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/70 space-y-2">
                  <div className="flex justify-between text-xs font-bold text-slate-600">
                    <span>Esai #{idx + 1}</span>
                    <span>Bobot {eq.point} poin</span>
                  </div>
                  <div className="text-sm text-slate-900">
                    <RichContent html={eq.content} />
                  </div>
                  <div className="bg-white border border-slate-200 rounded p-2.5 text-xs">
                    <p className="font-bold text-slate-500 mb-1">Jawaban Siswa:</p>
                    <p className="text-slate-800 whitespace-pre-wrap">
                      {String(eq.studentAnswer || '— (Tidak dijawab)')}
                    </p>
                  </div>
                  {Boolean(eq.rubric) && (
                    <p className="text-[11px] text-emerald-700">
                      <strong>Kunci Referensi:</strong> {String(eq.rubric)}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="border-t border-slate-200 pt-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Total Poin Esai (0 – {essayModal.maxEssayPoints})
                </label>
                <input
                  type="number"
                  min={0}
                  max={essayModal.maxEssayPoints}
                  step="0.5"
                  value={essayInput}
                  onChange={(e) => setEssayInput(Number(e.target.value))}
                  className="w-36 px-3 py-2 text-sm font-mono font-bold border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEssayModal(null)}
                  className="px-4 py-2 text-xs font-semibold border border-slate-200 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold bg-[#2b369e] text-white rounded-lg"
                >
                  Simpan &amp; Hitung Skor Akhir
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(resetTarget)}
        title="Reset Ujian Siswa?"
        message={`Seluruh jawaban dan nilai "${resetTarget?.nama}" pada ujian ini akan dihapus agar siswa dapat mengerjakan ulang dari awal.`}
        danger
        onConfirm={() => void handleReset()}
        onCancel={() => setResetTarget(null)}
      />
    </div>
  );
};
