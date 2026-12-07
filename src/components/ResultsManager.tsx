import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardEdit,
  Clock,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  LockOpen,
  RotateCcw,
  Save,
  Search,
  X
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { Exam, ExamResponse, UserAccount } from '../types/index';
import {
  exportFilteredAnswersExcel,
  exportFilteredResultsExcel,
  exportFilteredResultsPdf,
  exportStudentLjkPdf
} from '../utils/exportUtils';
import {
  getEssayScoresMap,
  gradeExamResponse,
  GradedQuestionDetail,
  hasPendingEssayGrading,
  stripHtml
} from '../utils/scoring';
import { StudentAvatar } from './StudentAvatar';

interface ResultsManagerProps {
  initialMode?: 'rekap' | 'koreksi_esai';
}

type RecapStatusKey = 'Semua' | 'Selesai' | 'Belum' | 'PerluKoreksi';

interface EnrichedResultRow {
  rowKey: string;
  student: UserAccount;
  exam: Exam;
  photoUrl: string;
  response: ExamResponse | null;
  recapStatus: 'Selesai' | 'Belum' | 'Curang';
  needsEssayGrading: boolean;
  statusLabel: string;
  finalScore: number;
  objectivePoints: number;
  essayPoints: number;
  maxPoints: number;
  details: GradedQuestionDetail[];
}

export const ResultsManager: React.FC<ResultsManagerProps> = ({ initialMode = 'rekap' }) => {
  const {
    currentUser,
    config,
    users,
    exams,
    questions,
    responses,
    getStudentPhoto,
    getAllClasses,
    getAllSubjects,
    getTeacherAssignments,
    saveEssayGrades,
    unlockResponse,
    resetResponse
  } = useAppStore();

  const [mode, setMode] = useState<'rekap' | 'koreksi_esai'>(initialMode);
  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  // Independent multi-filters (Semua Mapel + Semua Kelas supported)
  const [filterSubject, setFilterSubject] = useState<string>('Semua');
  const [filterClass, setFilterClass] = useState<string>('Semua');
  const [activeRecapCard, setActiveRecapCard] = useState<RecapStatusKey>('Semua');
  const [searchQuery, setSearchQuery] = useState('');

  // Koreksi Esai filter
  const [essayStatusFilter, setEssayStatusFilter] = useState<'Semua' | 'Menunggu' | 'Selesai'>('Semua');
  const [essayDraftScores, setEssayDraftScores] = useState<Record<string, Record<string, number>>>({});

  // Detail LJK modal
  const [ljkRow, setLjkRow] = useState<EnrichedResultRow | null>(null);

  const allClasses = getAllClasses();
  const allSubjects = getAllSubjects();
  const teacherScope = getTeacherAssignments(currentUser);

  // Build comprehensive rows for every Student x Assigned Exam matching Subject & Class filters
  const baseScopedRows = useMemo<EnrichedResultRow[]>(() => {
    const siswaList = users.filter(u => u.role === 'Siswa');
    const result: EnrichedResultRow[] = [];

    exams.forEach(ex => {
      if (teacherScope) {
        const subOk = teacherScope.subjects.includes(ex.subject);
        const clsOk = ex.class.split(',').some(c => teacherScope.classes.includes(c.trim()));
        if (!subOk && !clsOk) return;
      }
      if (filterSubject !== 'Semua' && ex.subject.toLowerCase() !== filterSubject.toLowerCase()) {
        return;
      }

      const exQuestions = questions.filter(q => q.examId === ex.id);
      const exClasses = ex.class.split(',').map(c => c.trim().toLowerCase());

      siswaList.forEach(stu => {
        if (!exClasses.includes(stu.class.trim().toLowerCase())) return;
        if (filterClass !== 'Semua' && stu.class.toLowerCase() !== filterClass.toLowerCase()) {
          return;
        }
        if (teacherScope && !teacherScope.classes.includes(stu.class)) return;

        if (searchQuery.trim()) {
          const term = searchQuery.toLowerCase();
          if (
            !stu.username.toLowerCase().includes(term) &&
            !stu.id.toLowerCase().includes(term) &&
            !(stu.nisn || '').toLowerCase().includes(term) &&
            !ex.subject.toLowerCase().includes(term)
          ) {
            return;
          }
        }

        const resp = responses.find(r => r.studentId === stu.id && r.examId === ex.id) || null;
        const photoUrl = getStudentPhoto(stu.id, stu.nisn, stu.username);

        if (resp && resp.status === 'Completed') {
          const graded = gradeExamResponse(resp.answers, exQuestions);
          const pendingEssay = hasPendingEssayGrading(resp, exQuestions);
          result.push({
            rowKey: `${ex.id}-${stu.id}`,
            student: stu,
            exam: ex,
            photoUrl,
            response: resp,
            recapStatus: 'Selesai',
            needsEssayGrading: pendingEssay,
            statusLabel: pendingEssay ? 'Selesai (Perlu Koreksi Esai)' : 'Selesai',
            finalScore: graded.finalScore,
            objectivePoints: graded.objectivePoints,
            essayPoints: graded.essayPoints,
            maxPoints: graded.maxPoints,
            details: graded.details
          });
        } else {
          const isCurang = resp?.status === 'Curang';
          const isInProgress = resp?.status === 'In Progress';
          result.push({
            rowKey: `${ex.id}-${stu.id}`,
            student: stu,
            exam: ex,
            photoUrl,
            response: resp,
            recapStatus: isCurang ? 'Curang' : 'Belum',
            needsEssayGrading: false,
            statusLabel: isCurang
              ? 'Terkunci (Pelanggaran)'
              : isInProgress
              ? 'Sedang Mengerjakan'
              : 'Belum Mengerjakan',
            finalScore: 0,
            objectivePoints: 0,
            essayPoints: 0,
            maxPoints: exQuestions.reduce((a, b) => a + (b.point || 10), 0),
            details: resp ? gradeExamResponse(resp.answers, exQuestions).details : []
          });
        }
      });
    });

    return result;
  }, [exams, users, questions, responses, teacherScope, filterSubject, filterClass, searchQuery, getStudentPhoto]);

  // Dynamic recap card totals responding to active Mapel & Kelas filters
  const recapCounts = useMemo(() => {
    const semua = baseScopedRows.length;
    const selesai = baseScopedRows.filter(r => r.recapStatus === 'Selesai').length;
    const belum = baseScopedRows.filter(r => r.recapStatus !== 'Selesai').length;
    const perluKoreksi = baseScopedRows.filter(r => r.needsEssayGrading).length;
    return { semua, selesai, belum, perluKoreksi };
  }, [baseScopedRows]);

  // Filtered table rows according to clicked recap card
  const filteredTableRows = useMemo(() => {
    if (activeRecapCard === 'Semua') return baseScopedRows;
    if (activeRecapCard === 'Selesai') return baseScopedRows.filter(r => r.recapStatus === 'Selesai');
    if (activeRecapCard === 'Belum') return baseScopedRows.filter(r => r.recapStatus !== 'Selesai');
    if (activeRecapCard === 'PerluKoreksi') return baseScopedRows.filter(r => r.needsEssayGrading);
    return baseScopedRows;
  }, [baseScopedRows, activeRecapCard]);

  const filterSummaryLabel = `${filterSubject === 'Semua' ? 'Semua Mapel' : filterSubject}_${
    filterClass === 'Semua' ? 'Semua Kelas' : filterClass
  }_${activeRecapCard}`;

  // Download handlers strictly exporting ONLY the currently filtered rows
  const handleDownloadFilteredExcel = () => {
    const exportRows = filteredTableRows.map((r, idx) => ({
      no: idx + 1,
      studentId: r.student.id,
      nisn: r.student.nisn || '-',
      studentName: r.student.username,
      studentClass: r.student.class,
      subject: r.exam.subject,
      jenisUjian: r.exam.jenisUjian || '-',
      statusLabel: r.statusLabel,
      submitTime: r.response?.submitTime || '-',
      score: r.recapStatus === 'Selesai' ? r.finalScore : '-',
      violationCount: r.response?.violationCount || 0
    }));
    exportFilteredResultsExcel(exportRows, filterSummaryLabel);
  };

  const handleDownloadFilteredPdf = () => {
    const exportRows = filteredTableRows.map((r, idx) => ({
      no: idx + 1,
      studentId: r.student.id,
      nisn: r.student.nisn || '-',
      studentName: r.student.username,
      studentClass: r.student.class,
      subject: r.exam.subject,
      jenisUjian: r.exam.jenisUjian || '-',
      statusLabel: r.statusLabel,
      submitTime: r.response?.submitTime || '-',
      score: r.recapStatus === 'Selesai' ? r.finalScore : '-',
      violationCount: r.response?.violationCount || 0
    }));
    exportFilteredResultsPdf(
      exportRows,
      config.appName,
      `Mapel: ${filterSubject} | Kelas: ${filterClass} | Rekap: ${activeRecapCard}`
    );
  };

  const handleDownloadFilteredAnswersExcel = () => {
    const items = filteredTableRows.map(r => ({
      studentId: r.student.id,
      nisn: r.student.nisn || '-',
      studentName: r.student.username,
      studentClass: r.student.class,
      subject: r.exam.subject,
      statusLabel: r.statusLabel,
      finalScore: r.finalScore,
      details: r.details
    }));
    exportFilteredAnswersExcel(items, filterSummaryLabel);
  };

  // Essay Grading rows (only Completed exams that actually have Esai questions)
  const essayGradingRows = useMemo(() => {
    return baseScopedRows
      .filter(r => {
        if (!r.response || r.response.status !== 'Completed') return false;
        const hasEssayQ = questions.some(q => q.examId === r.exam.id && q.type === 'Esai');
        if (!hasEssayQ) return false;
        if (essayStatusFilter === 'Menunggu' && !r.needsEssayGrading) return false;
        if (essayStatusFilter === 'Selesai' && r.needsEssayGrading) return false;
        return true;
      });
  }, [baseScopedRows, questions, essayStatusFilter]);

  const getDraftScore = (row: EnrichedResultRow, qId: string): number => {
    const resp = row.response!;
    if (essayDraftScores[resp.responseId]?.[qId] !== undefined) {
      return essayDraftScores[resp.responseId][qId];
    }
    const exQs = questions.filter(q => q.examId === row.exam.id);
    const existing = getEssayScoresMap(resp, exQs);
    return existing[qId] ?? 0;
  };

  const updateDraftScore = (responseId: string, qId: string, val: number) => {
    setEssayDraftScores(prev => ({
      ...prev,
      [responseId]: {
        ...(prev[responseId] || {}),
        [qId]: val
      }
    }));
  };

  const handleSaveEssayRow = (row: EnrichedResultRow) => {
    if (!row.response) return;
    const exQs = questions.filter(q => q.examId === row.exam.id && q.type === 'Esai');
    const scoreMap: Record<string, number> = {};
    let totalEssay = 0;
    exQs.forEach(q => {
      const s = getDraftScore(row, q.id);
      scoreMap[q.id] = s;
      totalEssay += s;
    });
    saveEssayGrades(row.response.responseId, scoreMap, totalEssay);
  };

  return (
    <div className="space-y-5">
      {/* Header & Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {mode === 'rekap' ? 'Laporan, Hasil & Nilai Ujian' : 'Koreksi Esai Saja'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {mode === 'rekap'
              ? 'Filter bebas berdasarkan Mata Pelajaran & Kelas (atau Semua), klik kartu rekap, dan ekspor sesuai filter aktif.'
              : 'Penilaian khusus soal uraian/esai per siswa dilengkapi foto profil dan kalkulasi nilai otomatis.'}
          </p>
        </div>
        <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200 self-start">
          <button
            type="button"
            onClick={() => setMode('rekap')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'rekap' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Laporan & Hasil Nilai
          </button>
          <button
            type="button"
            onClick={() => setMode('koreksi_esai')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
              mode === 'koreksi_esai'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ClipboardEdit className="w-3.5 h-3.5" />
            Koreksi Esai Saja ({recapCounts.perluKoreksi})
          </button>
        </div>
      </div>

      {/* Filter Bar (Mata Pelajaran + Kelas + Semua + Search) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[200px] relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Cari nama siswa, ID, NISN, atau mapel..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-600">Mata Pelajaran:</span>
          <select
            value={filterSubject}
            onChange={e => setFilterSubject(e.target.value)}
            className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50"
          >
            <option value="Semua">Semua Mata Pelajaran</option>
            {allSubjects.map(sub => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-600">Kelas:</span>
          <select
            value={filterClass}
            onChange={e => setFilterClass(e.target.value)}
            className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50"
          >
            <option value="Semua">Semua Kelas</option>
            {allClasses.map(cls => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>
        </div>

        {mode === 'koreksi_esai' && (
          <select
            value={essayStatusFilter}
            onChange={e => setEssayStatusFilter(e.target.value as 'Semua' | 'Menunggu' | 'Selesai')}
            className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50"
          >
            <option value="Semua">Semua Status Koreksi</option>
            <option value="Menunggu">Menunggu Koreksi</option>
            <option value="Selesai">Sudah Dikoreksi</option>
          </select>
        )}
      </div>

      {mode === 'rekap' ? (
        <>
          {/* Integrated Clickable Recap Cards above Table */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <button
              type="button"
              onClick={() => setActiveRecapCard('Semua')}
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                activeRecapCard === 'Semua'
                  ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                  : 'bg-white text-slate-900 border-slate-200 hover:border-blue-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-xs font-semibold ${activeRecapCard === 'Semua' ? 'text-slate-300' : 'text-slate-500'}`}>
                  Semua Peserta Terfilter
                </span>
                <FileText className="w-4 h-4 opacity-75" />
              </div>
              <p className="mt-2 text-2xl font-extrabold font-mono tabular-nums">{recapCounts.semua}</p>
              <p className={`mt-1 text-[11px] ${activeRecapCard === 'Semua' ? 'text-slate-300' : 'text-slate-500'}`}>
                {filterSubject} · {filterClass}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveRecapCard('Selesai')}
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                activeRecapCard === 'Selesai'
                  ? 'bg-emerald-800 text-white border-emerald-800 shadow-sm'
                  : 'bg-white text-slate-900 border-slate-200 hover:border-emerald-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-xs font-semibold ${activeRecapCard === 'Selesai' ? 'text-emerald-100' : 'text-emerald-700'}`}>
                  Selesai Mengerjakan
                </span>
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              </div>
              <p className="mt-2 text-2xl font-extrabold font-mono tabular-nums">{recapCounts.selesai}</p>
              <p className={`mt-1 text-[11px] ${activeRecapCard === 'Selesai' ? 'text-emerald-100' : 'text-slate-500'}`}>
                Klik untuk tampilkan Selesai saja
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveRecapCard('Belum')}
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                activeRecapCard === 'Belum'
                  ? 'bg-rose-800 text-white border-rose-800 shadow-sm'
                  : 'bg-white text-slate-900 border-slate-200 hover:border-rose-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-xs font-semibold ${activeRecapCard === 'Belum' ? 'text-rose-100' : 'text-rose-700'}`}>
                  Belum Selesai / Belum Ujian
                </span>
                <Clock className="w-4 h-4 text-rose-500" />
              </div>
              <p className="mt-2 text-2xl font-extrabold font-mono tabular-nums">{recapCounts.belum}</p>
              <p className={`mt-1 text-[11px] ${activeRecapCard === 'Belum' ? 'text-rose-100' : 'text-slate-500'}`}>
                Klik untuk tampilkan Belum saja
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveRecapCard('PerluKoreksi')}
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                activeRecapCard === 'PerluKoreksi'
                  ? 'bg-amber-700 text-white border-amber-700 shadow-sm'
                  : 'bg-white text-slate-900 border-slate-200 hover:border-amber-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-xs font-semibold ${activeRecapCard === 'PerluKoreksi' ? 'text-amber-100' : 'text-amber-700'}`}>
                  Perlu Koreksi Esai
                </span>
                <ClipboardEdit className="w-4 h-4 text-amber-500" />
              </div>
              <p className="mt-2 text-2xl font-extrabold font-mono tabular-nums">
                {recapCounts.perluKoreksi}
              </p>
              <p className={`mt-1 text-[11px] ${activeRecapCard === 'PerluKoreksi' ? 'text-amber-100' : 'text-slate-500'}`}>
                Klik untuk filter menunggu esai
              </p>
            </button>
          </div>

          {/* Filtered Export Action Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-slate-600">
              Menampilkan <span className="font-bold text-slate-900">{filteredTableRows.length}</span> baris
              sesuai filter: <span className="font-semibold text-blue-800">{filterSubject}</span> ·{' '}
              <span className="font-semibold text-blue-800">{filterClass}</span> ·{' '}
              <span className="font-semibold text-blue-800">Rekap: {activeRecapCard}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadFilteredExcel}
                className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-emerald-50 hover:border-emerald-300 text-slate-700 flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600" />
                Download Rekap Excel (Terfilter)
              </button>
              <button
                type="button"
                onClick={handleDownloadFilteredPdf}
                className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-300 text-slate-700 flex items-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-rose-600" />
                Download Rekap PDF (Terfilter)
              </button>
              <button
                type="button"
                onClick={handleDownloadFilteredAnswersExcel}
                className="px-3 py-2 text-xs font-semibold rounded-xl bg-blue-700 hover:bg-blue-800 text-white flex items-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Download Jawaban Excel (Terfilter)
              </button>
            </div>
          </div>

          {/* Results Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-semibold">No</th>
                    <th className="py-3 px-4 font-semibold">Foto & Siswa</th>
                    <th className="py-3 px-4 font-semibold">Kelas</th>
                    <th className="py-3 px-4 font-semibold">Mata Pelajaran</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Waktu Submit</th>
                    <th className="py-3 px-4 font-semibold">Nilai Akhir</th>
                    <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTableRows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-slate-500">
                        Tidak ada data hasil & nilai untuk filter saat ini.
                      </td>
                    </tr>
                  ) : (
                    filteredTableRows.map((row, idx) => (
                      <tr key={row.rowKey} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4 font-mono text-slate-500">{idx + 1}</td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <StudentAvatar name={row.student.username} photoUrl={row.photoUrl} size="sm" />
                            <div>
                              <p className="font-bold text-slate-900">{row.student.username}</p>
                              <p className="text-[11px] font-mono text-slate-500">
                                {row.student.id} {row.student.nisn ? `· ${row.student.nisn}` : ''}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-700">{row.student.class}</td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-900">{row.exam.subject}</p>
                          <p className="text-[11px] text-slate-500">{row.exam.jenisUjian || 'Ujian'}</p>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                              row.needsEssayGrading
                                ? 'bg-amber-50 text-amber-800'
                                : row.recapStatus === 'Selesai'
                                ? 'bg-emerald-50 text-emerald-700'
                                : row.recapStatus === 'Curang'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {row.statusLabel}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                          {row.response?.submitTime || '—'}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums font-extrabold text-sm text-slate-900">
                          {row.recapStatus === 'Selesai' ? row.finalScore : '—'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {row.response ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setLjkRow(row)}
                                className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                LJK
                              </button>
                              <button
                                type="button"
                                onClick={() => unlockResponse(row.response!.responseId)}
                                className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-50 cursor-pointer"
                                title="Unlock"
                              >
                                <LockOpen className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => resetResponse(row.response!.responseId)}
                                className="p-1.5 rounded-lg text-rose-700 hover:bg-rose-50 cursor-pointer"
                                title="Reset"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Dedicated KOREKSI ESAI SAJA View with Student Photos */
        <div className="space-y-4">
          {essayGradingRows.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              Tidak ada lembar jawaban esai siswa yang sesuai filter Kelas ({filterClass}) & Mapel ({filterSubject}).
            </div>
          ) : (
            essayGradingRows.map(row => {
              const essayQuestions = questions.filter(
                q => q.examId === row.exam.id && q.type === 'Esai'
              );
              return (
                <div
                  key={row.rowKey}
                  className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
                >
                  {/* Student Header with Photo */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                    <div className="flex items-center gap-3.5">
                      <StudentAvatar name={row.student.username} photoUrl={row.photoUrl} size="lg" />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900">{row.student.username}</h3>
                          <span className="text-xs font-mono text-slate-500">
                            {row.student.id} · {row.student.class}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Mapel: <span className="font-semibold text-blue-800">{row.exam.subject}</span> ·
                          Submit: <span className="font-mono">{row.response?.submitTime || '-'}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="text-[11px] font-semibold text-slate-500">Nilai Akhir Saat Ini</p>
                        <p className="text-xl font-extrabold font-mono text-slate-900 tabular-nums">
                          {row.finalScore}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSaveEssayRow(row)}
                        className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        Simpan & Hitung Ulang
                      </button>
                    </div>
                  </div>

                  {/* Essay Question Items */}
                  <div className="space-y-3">
                    {essayQuestions.map((eq, idx) => {
                      const stuAns = String(row.response?.answers[eq.id] || '');
                      const currentScore = getDraftScore(row, eq.id);
                      return (
                        <div
                          key={eq.id}
                          className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 lg:grid-cols-12 gap-4"
                        >
                          <div className="lg:col-span-9 space-y-2">
                            <p className="text-xs font-bold text-slate-800">
                              Soal Esai #{idx + 1} (Maks Bobot: {eq.point})
                            </p>
                            <p className="text-xs text-slate-700">{stripHtml(eq.content)}</p>
                            <div className="p-3 rounded-lg bg-white border border-slate-200">
                              <p className="text-[11px] font-semibold text-slate-400 uppercase mb-1">
                                Jawaban Siswa:
                              </p>
                              <p className="text-xs text-slate-900 whitespace-pre-wrap">
                                {stuAns || '(Siswa tidak mengisi jawaban)'}
                              </p>
                            </div>
                            <p className="text-[11px] text-emerald-800">
                              <span className="font-semibold">Pedoman / Rubrik:</span> {eq.key}
                            </p>
                          </div>
                          <div className="lg:col-span-3 flex flex-col justify-center">
                            <label className="text-xs font-semibold text-slate-700 mb-1">
                              Skor Esai (0 – {eq.point})
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={eq.point}
                              step="0.5"
                              value={currentScore}
                              onChange={e =>
                                updateDraftScore(
                                  row.response!.responseId,
                                  eq.id,
                                  Math.min(eq.point, Math.max(0, Number(e.target.value)))
                                )
                              }
                              className="w-full px-3 py-2.5 text-sm font-mono font-bold border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-blue-600"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* LJK Detail Modal */}
      {ljkRow && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-4xl w-full p-6 max-h-[90vh] flex flex-col shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
              <div className="flex items-center gap-3">
                <StudentAvatar name={ljkRow.student.username} photoUrl={ljkRow.photoUrl} size="md" />
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    LJK Digital — {ljkRow.student.username}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {ljkRow.student.class} · {ljkRow.exam.subject} · Nilai Akhir:{' '}
                    <span className="font-mono font-bold text-blue-800">{ljkRow.finalScore}</span>
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    exportStudentLjkPdf(
                      ljkRow.student.username,
                      ljkRow.student.id,
                      ljkRow.student.class,
                      ljkRow.exam.subject,
                      ljkRow.finalScore,
                      ljkRow.response?.submitTime || '-',
                      ljkRow.details,
                      config.appName
                    )
                  }
                  className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
                >
                  Download LJK PDF
                </button>
                <button
                  type="button"
                  onClick={() => setLjkRow(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto mt-4 space-y-2.5 pr-1">
              {ljkRow.details.map(d => (
                <div key={d.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 text-xs">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="font-bold text-slate-900">
                      Soal #{d.no} · {d.type}
                    </span>
                    <span
                      className={`font-semibold px-2 py-0.5 rounded-md ${
                        d.isCorrect
                          ? 'bg-emerald-50 text-emerald-700'
                          : d.isPartial
                          ? 'bg-amber-50 text-amber-800'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {d.statusText} ({d.point}/{d.maxPoint})
                    </span>
                  </div>
                  <p className="text-slate-800 mb-2">{stripHtml(d.question)}</p>
                  <div className="grid sm:grid-cols-2 gap-2">
                    <div className="p-2 rounded-lg bg-white border border-slate-200">
                      <span className="font-semibold text-slate-500 block">Jawaban Siswa:</span>
                      <span className="text-slate-900">{d.studentAnsDisplay}</span>
                    </div>
                    <div className="p-2 rounded-lg bg-white border border-slate-200">
                      <span className="font-semibold text-slate-500 block">Kunci / Rubrik:</span>
                      <span className="text-emerald-800">{d.keyDisplay}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
