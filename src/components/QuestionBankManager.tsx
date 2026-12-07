import React, { useMemo, useRef, useState } from 'react';
import {
  Copy,
  Download,
  Edit3,
  Eye,
  FileText,
  Plus,
  Search,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { JodohPair, Question, QuestionType } from '../types/index';
import {
  downloadQuestionTemplateExcel,
  exportQuestionsToExcel,
  importExcelRows
} from '../utils/exportUtils';
import { stripHtml } from '../utils/scoring';
import { ConfirmModal } from './ConfirmModal';

export const QuestionBankManager: React.FC = () => {
  const {
    currentUser,
    exams,
    questions,
    images,
    getAllClasses,
    getAllSubjects,
    getTeacherAssignments,
    saveQuestion,
    deleteQuestion,
    deleteBulkQuestions,
    importQuestions,
    copyQuestionsToExam,
    notify
  } = useAppStore();

  const [filterSubject, setFilterSubject] = useState<string>('Semua');
  const [filterClass, setFilterClass] = useState<string>('Semua');
  const [filterExamId, setFilterExamId] = useState<string>('Semua');
  const [filterType, setFilterType] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Modals
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [copyModalOpen, setCopyModalOpen] = useState(false);
  const [previewQuestion, setPreviewQuestion] = useState<Question | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Question | null>(null);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);

  const [batchText, setBatchText] = useState('');
  const [batchExamId, setBatchExamId] = useState(exams[0]?.id || '');
  const [copySourceExam, setCopySourceExam] = useState(exams[0]?.id || '');
  const [copyTargetExam, setCopyTargetExam] = useState(exams[1]?.id || exams[0]?.id || '');

  const fileRef = useRef<HTMLInputElement>(null);

  const allClasses = getAllClasses();
  const allSubjects = getAllSubjects();
  const teacherScope = getTeacherAssignments(currentUser);

  const scopedExams = useMemo(() => {
    if (!teacherScope) return exams;
    return exams.filter(
      e =>
        teacherScope.subjects.includes(e.subject) ||
        e.class.split(',').some(c => teacherScope.classes.includes(c.trim()))
    );
  }, [exams, teacherScope]);

  const examMap = useMemo(() => {
    const map = new Map(exams.map(e => [e.id, e]));
    return map;
  }, [exams]);

  const filteredQuestions = useMemo(() => {
    return questions.filter(q => {
      const ex = examMap.get(q.examId);
      if (teacherScope && ex) {
        const subOk = teacherScope.subjects.includes(ex.subject);
        const clsOk = ex.class.split(',').some(c => teacherScope.classes.includes(c.trim()));
        if (!subOk && !clsOk) return false;
      }
      if (filterSubject !== 'Semua') {
        if (!ex || ex.subject.toLowerCase() !== filterSubject.toLowerCase()) return false;
      }
      if (filterClass !== 'Semua') {
        if (!ex) return false;
        const clsList = ex.class.split(',').map(c => c.trim().toLowerCase());
        if (!clsList.includes(filterClass.toLowerCase())) return false;
      }
      if (filterExamId !== 'Semua' && q.examId !== filterExamId) return false;
      if (filterType !== 'Semua' && q.type !== filterType) return false;
      if (searchQuery.trim()) {
        const term = searchQuery.toLowerCase();
        if (
          !stripHtml(q.content).includes(term) &&
          !(ex?.subject || '').toLowerCase().includes(term) &&
          !q.id.toLowerCase().includes(term)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [questions, examMap, teacherScope, filterSubject, filterClass, filterExamId, filterType, searchQuery]);

  // Question Editor Form
  const [qForm, setQForm] = useState<{
    id: string;
    examId: string;
    type: QuestionType;
    content: string;
    image: string;
    optionsText: string[];
    bsAnswers: Record<string, string>;
    jodohPairs: JodohPair[];
    pgComplexKeys: string[];
    key: string;
    point: number;
    isRequired: boolean;
  }>({
    id: '',
    examId: exams[0]?.id || '',
    type: 'PG',
    content: '',
    image: '',
    optionsText: ['', '', '', ''],
    bsAnswers: { '0': 'Benar', '1': 'Salah' },
    jodohPairs: [
      { q: '', a: '' },
      { q: '', a: '' }
    ],
    pgComplexKeys: [],
    key: 'A',
    point: 10,
    isRequired: true
  });

  const openAddModal = () => {
    const defaultExam =
      filterExamId !== 'Semua'
        ? filterExamId
        : scopedExams.find(
            e =>
              (filterSubject === 'Semua' || e.subject === filterSubject) &&
              (filterClass === 'Semua' ||
                e.class
                  .split(',')
                  .map(c => c.trim())
                  .includes(filterClass))
          )?.id ||
          scopedExams[0]?.id ||
          '';

    setQForm({
      id: `Q-${Date.now().toString().slice(-6)}`,
      examId: defaultExam,
      type: 'PG',
      content: '',
      image: '',
      optionsText: ['', '', '', ''],
      bsAnswers: { '0': 'Benar', '1': 'Salah', '2': 'Benar' },
      jodohPairs: [
        { q: '', a: '' },
        { q: '', a: '' },
        { q: '', a: '' }
      ],
      pgComplexKeys: [],
      key: 'A',
      point: 10,
      isRequired: true
    });
    setEditModalOpen(true);
  };

  const openEditModal = (q: Question) => {
    let optsText = ['', '', '', ''];
    let bsMap: Record<string, string> = { '0': 'Benar', '1': 'Salah' };
    let jodoh: JodohPair[] = [{ q: '', a: '' }];
    let pgComplex: string[] = [];

    if (q.type === 'JODOH' && Array.isArray(q.options)) {
      jodoh = (q.options as JodohPair[]).map(p => ({ ...p }));
    } else if (Array.isArray(q.options)) {
      optsText = (q.options as string[]).map(String);
    }

    if (q.type === 'BS') {
      try {
        bsMap = JSON.parse(q.key || '{}');
      } catch {
        bsMap = {};
      }
    } else if (q.type === 'PG_KOMPLEKS') {
      try {
        const arr = JSON.parse(q.key || '[]');
        pgComplex = Array.isArray(arr) ? arr : [];
      } catch {
        pgComplex = [];
      }
    }

    setQForm({
      id: q.id,
      examId: q.examId,
      type: q.type,
      content: q.content,
      image: q.image || '',
      optionsText: optsText.length > 0 ? optsText : ['', '', '', ''],
      bsAnswers: bsMap,
      jodohPairs: jodoh,
      pgComplexKeys: pgComplex,
      key: q.key,
      point: q.point,
      isRequired: q.isRequired
    });
    setEditModalOpen(true);
  };

  const handleSaveQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qForm.examId || !qForm.content.trim()) return;
    let finalOptions: string[] | JodohPair[] = [];
    let finalKey = qForm.key;

    if (qForm.type === 'PG') {
      finalOptions = qForm.optionsText.filter(o => o.trim() !== '');
      finalKey = qForm.key;
    } else if (qForm.type === 'PG_KOMPLEKS') {
      finalOptions = qForm.optionsText.filter(o => o.trim() !== '');
      finalKey = JSON.stringify(qForm.pgComplexKeys);
    } else if (qForm.type === 'BS') {
      finalOptions = qForm.optionsText.filter(o => o.trim() !== '');
      finalKey = JSON.stringify(qForm.bsAnswers);
    } else if (qForm.type === 'JODOH') {
      finalOptions = qForm.jodohPairs.filter(p => p.q.trim() !== '' && p.a.trim() !== '');
      finalKey = 'Auto-Check';
    } else {
      finalOptions = [];
      finalKey = qForm.key || 'Penilaian Guru';
    }

    saveQuestion({
      id: qForm.id,
      examId: qForm.examId,
      type: qForm.type,
      content: qForm.content,
      image: qForm.image || undefined,
      options: finalOptions,
      key: finalKey,
      isRequired: qForm.isRequired,
      point: Number(qForm.point) || 10
    });
    setEditModalOpen(false);
  };

  const handleBatchParse = () => {
    if (!batchText.trim() || !batchExamId) return;
    const blocks = batchText.split(/\n(?=\d+[.)]\s)/).filter(Boolean);
    const parsed: Question[] = [];
    blocks.forEach((blk, idx) => {
      const lines = blk
        .split('\n')
        .map(l => l.trim())
        .filter(Boolean);
      if (lines.length === 0) return;
      const content = lines[0].replace(/^\d+[.)]\s*/, '').trim();
      const opts: string[] = [];
      let key = 'A';
      lines.slice(1).forEach(line => {
        const optMatch = line.match(/^([A-E])[.)]\s*(.+)$/i);
        const keyMatch = line.match(/^(?:Kunci|Jawaban)\s*[:=]\s*([A-E])/i);
        if (keyMatch) key = keyMatch[1].toUpperCase();
        else if (optMatch) opts.push(optMatch[2].trim());
      });
      if (content) {
        parsed.push({
          id: `Q-BTH-${Date.now()}-${idx}`,
          examId: batchExamId,
          type: opts.length >= 2 ? 'PG' : 'Esai',
          content,
          options: opts,
          key,
          isRequired: true,
          point: 10
        });
      }
    });

    if (parsed.length === 0) {
      notify('Format soal batch tidak dikenali. Gunakan nomor "1. Pertanyaan" dan opsi "A. ...".', 'error');
      return;
    }
    importQuestions(parsed);
    setBatchText('');
    setBatchModalOpen(false);
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const targetExam = filterExamId !== 'Semua' ? filterExamId : scopedExams[0]?.id || '';
      const cols = ['Tipe', 'Pertanyaan', 'Opsi A', 'Opsi B', 'Opsi C', 'Opsi D', 'Opsi E', 'Kunci', 'Bobot'];
      const rows = await importExcelRows(file, cols);
      const parsed: Question[] = rows
        .filter(r => r.Pertanyaan)
        .map((r, idx) => {
          const type = (['PG', 'PG_KOMPLEKS', 'BS', 'JODOH', 'Esai'].includes(r.Tipe)
            ? r.Tipe
            : 'PG') as QuestionType;
          const opts = [r['Opsi A'], r['Opsi B'], r['Opsi C'], r['Opsi D'], r['Opsi E']].filter(
            Boolean
          );
          return {
            id: `Q-IMP-${Date.now()}-${idx}`,
            examId: targetExam,
            type,
            content: r.Pertanyaan,
            options: opts,
            key: r.Kunci || 'A',
            isRequired: true,
            point: Number(r.Bobot) || 10
          };
        });
      importQuestions(parsed);
    } catch {
      notify('Gagal membaca file Excel bank soal.', 'error');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Bank Soal (5 Tipe AKM)</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Kelola soal Pilihan Ganda, PG Kompleks, Benar/Salah, Menjodohkan, dan Esai dengan filter Mapel & Kelas.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setBatchModalOpen(true)}
            className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-indigo-600" />
            Input Batch
          </button>
          <button
            type="button"
            onClick={() => setCopyModalOpen(true)}
            className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center gap-1.5 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5 text-slate-600" />
            Salin Soal
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-blue-700 hover:bg-blue-800 text-white flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Soal
          </button>
        </div>
      </div>

      {/* Filters: Mata Pelajaran, Kelas, Semua, Paket Ujian, Tipe, Search, Excel */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Cari teks soal..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl"
            />
          </div>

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

          <select
            value={filterExamId}
            onChange={e => setFilterExamId(e.target.value)}
            className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50"
          >
            <option value="Semua">Semua Paket Ujian</option>
            {scopedExams.map(ex => (
              <option key={ex.id} value={ex.id}>
                {ex.subject} ({ex.class})
              </option>
            ))}
          </select>

          <select
            value={filterType}
            onChange={e => setFilterType(e.target.value)}
            className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50"
          >
            <option value="Semua">Semua Tipe Soal</option>
            <option value="PG">Pilihan Ganda (PG)</option>
            <option value="PG_KOMPLEKS">PG Kompleks</option>
            <option value="BS">Benar / Salah (AKM)</option>
            <option value="JODOH">Menjodohkan</option>
            <option value="Esai">Esai / Uraian</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="text-xs text-slate-600">
            Menampilkan <span className="font-bold text-slate-900">{filteredQuestions.length}</span> butir
            soal · Filter: <span className="font-semibold">{filterSubject}</span> ·{' '}
            <span className="font-semibold">{filterClass}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setBulkDeleteConfirm(true)}
                className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 cursor-pointer"
              >
                Hapus Terpilih ({selectedIds.length})
              </button>
            )}
            <button
              type="button"
              onClick={downloadQuestionTemplateExcel}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
            >
              Template Excel
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-blue-600" />
              Import Excel
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleImportExcel}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => exportQuestionsToExcel(filteredQuestions, `${filterSubject}_${filterClass}`)}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              Download Excel
            </button>
          </div>
        </div>
      </div>

      {/* Question List */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-4 w-8">
                  <input
                    type="checkbox"
                    onChange={e =>
                      setSelectedIds(e.target.checked ? filteredQuestions.map(q => q.id) : [])
                    }
                  />
                </th>
                <th className="py-3 px-4 font-semibold">No</th>
                <th className="py-3 px-4 font-semibold">Mapel & Kelas</th>
                <th className="py-3 px-4 font-semibold">Tipe</th>
                <th className="py-3 px-4 font-semibold">Pertanyaan</th>
                <th className="py-3 px-4 font-semibold">Kunci</th>
                <th className="py-3 px-4 font-semibold">Bobot</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredQuestions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    Tidak ada soal pada filter Mata Pelajaran ({filterSubject}) & Kelas ({filterClass}).
                  </td>
                </tr>
              ) : (
                filteredQuestions.map((q, idx) => {
                  const ex = examMap.get(q.examId);
                  return (
                    <tr key={q.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(q.id)}
                          onChange={e =>
                            setSelectedIds(prev =>
                              e.target.checked ? [...prev, q.id] : prev.filter(id => id !== q.id)
                            )
                          }
                        />
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-500">{idx + 1}</td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{ex?.subject || q.examId}</p>
                        <p className="text-[11px] text-slate-500">{ex?.class || '-'}</p>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-blue-800">{q.type}</td>
                      <td className="py-3 px-4 max-w-md">
                        <p className="text-slate-800 line-clamp-2">{stripHtml(q.content)}</p>
                      </td>
                      <td className="py-3 px-4 max-w-[140px] truncate font-mono text-[11px] text-slate-600">
                        {q.key}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-800">{q.point}</td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setPreviewQuestion(q)}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                            title="Pratinjau Soal"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(q)}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
                            title="Edit Soal"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(q)}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                            title="Hapus Soal"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Question Modal */}
      {editModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900">Editor Butir Soal</h2>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveQuestion} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Paket Ujian</label>
                  <select
                    value={qForm.examId}
                    onChange={e => setQForm({ ...qForm, examId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    {scopedExams.map(ex => (
                      <option key={ex.id} value={ex.id}>
                        {ex.subject} ({ex.class})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tipe Soal</label>
                  <select
                    value={qForm.type}
                    onChange={e => setQForm({ ...qForm, type: e.target.value as QuestionType })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="PG">Pilihan Ganda (PG)</option>
                    <option value="PG_KOMPLEKS">PG Kompleks</option>
                    <option value="BS">Benar / Salah (AKM)</option>
                    <option value="JODOH">Menjodohkan</option>
                    <option value="Esai">Esai / Uraian</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Bobot Poin</label>
                  <input
                    type="number"
                    min={1}
                    value={qForm.point}
                    onChange={e => setQForm({ ...qForm, point: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Pertanyaan</label>
                <textarea
                  rows={3}
                  required
                  value={qForm.content}
                  onChange={e => setQForm({ ...qForm, content: e.target.value })}
                  placeholder="Tuliskan naskah soal..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Gambar Soal (Opsional — pilih aset atau isi URL)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={qForm.image}
                    onChange={e => setQForm({ ...qForm, image: e.target.value })}
                    placeholder="URL gambar..."
                    className="flex-1 px-3 py-2 border border-slate-200 rounded-xl"
                  />
                  <select
                    value=""
                    onChange={e => {
                      if (e.target.value) setQForm({ ...qForm, image: e.target.value });
                    }}
                    className="px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  >
                    <option value="">Pilih dari Folder Gambar</option>
                    {images.map(img => (
                      <option key={img.id} value={img.link}>
                        {img.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {qForm.type === 'PG' && (
                <div className="space-y-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="font-semibold text-slate-700">Opsi Pilihan Ganda & Kunci</p>
                  {qForm.optionsText.map((opt, i) => {
                    const letter = ['A', 'B', 'C', 'D', 'E'][i] || String(i + 1);
                    return (
                      <div key={i} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="pgKey"
                          checked={qForm.key === letter}
                          onChange={() => setQForm({ ...qForm, key: letter })}
                        />
                        <span className="w-5 font-bold text-slate-700">{letter}.</span>
                        <input
                          type="text"
                          value={opt}
                          onChange={e => {
                            const next = [...qForm.optionsText];
                            next[i] = e.target.value;
                            setQForm({ ...qForm, optionsText: next });
                          }}
                          placeholder={`Isi pilihan ${letter}`}
                          className="flex-1 px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              {qForm.type === 'PG_KOMPLEKS' && (
                <div className="space-y-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="font-semibold text-slate-700">Opsi PG Kompleks (Centang semua kunci benar)</p>
                  {qForm.optionsText.map((opt, i) => {
                    const checked = qForm.pgComplexKeys.includes(opt) && opt !== '';
                    return (
                      <div key={i} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={e => {
                            if (!opt.trim()) return;
                            const next = e.target.checked
                              ? [...qForm.pgComplexKeys, opt]
                              : qForm.pgComplexKeys.filter(k => k !== opt);
                            setQForm({ ...qForm, pgComplexKeys: next });
                          }}
                        />
                        <input
                          type="text"
                          value={opt}
                          onChange={e => {
                            const next = [...qForm.optionsText];
                            next[i] = e.target.value;
                            setQForm({ ...qForm, optionsText: next });
                          }}
                          placeholder={`Pernyataan ${i + 1}`}
                          className="flex-1 px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              {qForm.type === 'BS' && (
                <div className="space-y-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-slate-700">Pernyataan Benar / Salah (AKM)</p>
                    <button
                      type="button"
                      onClick={() =>
                        setQForm({ ...qForm, optionsText: [...qForm.optionsText, ''] })
                      }
                      className="text-blue-700 font-semibold"
                    >
                      + Baris
                    </button>
                  </div>
                  {qForm.optionsText.map((stmt, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="w-5 font-mono text-slate-500">{i + 1}.</span>
                      <input
                        type="text"
                        value={stmt}
                        onChange={e => {
                          const next = [...qForm.optionsText];
                          next[i] = e.target.value;
                          setQForm({ ...qForm, optionsText: next });
                        }}
                        placeholder={`Pernyataan ${i + 1}`}
                        className="flex-1 px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
                      />
                      <select
                        value={qForm.bsAnswers[String(i)] || 'Benar'}
                        onChange={e =>
                          setQForm({
                            ...qForm,
                            bsAnswers: { ...qForm.bsAnswers, [String(i)]: e.target.value }
                          })
                        }
                        className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white font-semibold"
                      >
                        <option value="Benar">Benar</option>
                        <option value="Salah">Salah</option>
                      </select>
                    </div>
                  ))}
                </div>
              )}

              {qForm.type === 'JODOH' && (
                <div className="space-y-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-slate-700">Pasangan Menjodohkan</p>
                    <button
                      type="button"
                      onClick={() =>
                        setQForm({
                          ...qForm,
                          jodohPairs: [...qForm.jodohPairs, { q: '', a: '' }]
                        })
                      }
                      className="text-blue-700 font-semibold"
                    >
                      + Pasangan
                    </button>
                  </div>
                  {qForm.jodohPairs.map((pair, i) => (
                    <div key={i} className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={pair.q}
                        onChange={e => {
                          const next = [...qForm.jodohPairs];
                          next[i] = { ...next[i], q: e.target.value };
                          setQForm({ ...qForm, jodohPairs: next });
                        }}
                        placeholder={`Premis Kiri ${i + 1}`}
                        className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
                      />
                      <input
                        type="text"
                        value={pair.a}
                        onChange={e => {
                          const next = [...qForm.jodohPairs];
                          next[i] = { ...next[i], a: e.target.value };
                          setQForm({ ...qForm, jodohPairs: next });
                        }}
                        placeholder={`Pasangan Kanan ${i + 1}`}
                        className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
                      />
                    </div>
                  ))}
                </div>
              )}

              {qForm.type === 'Esai' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Rubrik / Pedoman Jawaban Esai
                  </label>
                  <textarea
                    rows={2}
                    value={qForm.key}
                    onChange={e => setQForm({ ...qForm, key: e.target.value })}
                    placeholder="Kata kunci atau pedoman penskoran esai..."
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-700 text-white font-semibold hover:bg-blue-800 cursor-pointer"
                >
                  Simpan Soal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Batch Modal */}
      {batchModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-xl w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-slate-900">Input Soal Batch (Copy-Paste)</h2>
              <button type="button" onClick={() => setBatchModalOpen(false)} className="p-1.5 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <select
                value={batchExamId}
                onChange={e => setBatchExamId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-semibold"
              >
                {scopedExams.map(ex => (
                  <option key={ex.id} value={ex.id}>
                    {ex.subject} ({ex.class})
                  </option>
                ))}
              </select>
              <textarea
                rows={9}
                value={batchText}
                onChange={e => setBatchText(e.target.value)}
                placeholder={'1. Berapakah hasil 12 x 5?\nA. 50\nB. 60\nC. 70\nD. 80\nKunci: B'}
                className="w-full p-3 border border-slate-200 rounded-xl font-mono"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBatchModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleBatchParse}
                  className="px-4 py-2 rounded-xl bg-blue-700 text-white font-semibold hover:bg-blue-800 cursor-pointer"
                >
                  Proses & Simpan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Copy Soal Modal */}
      {copyModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl text-xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Salin Soal Antar Paket Ujian</h2>
              <button type="button" onClick={() => setCopyModalOpen(false)} className="p-1.5 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Dari Paket Ujian</label>
              <select
                value={copySourceExam}
                onChange={e => setCopySourceExam(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
              >
                {scopedExams.map(ex => (
                  <option key={ex.id} value={ex.id}>
                    {ex.subject} ({ex.class}) — {questions.filter(q => q.examId === ex.id).length} soal
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Ke Paket Ujian Tujuan</label>
              <select
                value={copyTargetExam}
                onChange={e => setCopyTargetExam(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
              >
                {scopedExams.map(ex => (
                  <option key={ex.id} value={ex.id}>
                    {ex.subject} ({ex.class})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCopyModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  copyQuestionsToExam(copySourceExam, copyTargetExam, []);
                  setCopyModalOpen(false);
                }}
                className="px-4 py-2 rounded-xl bg-blue-700 text-white font-semibold hover:bg-blue-800 cursor-pointer"
              >
                Salin Semua Soal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewQuestion && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-blue-700">
                Pratinjau · {previewQuestion.type} · Bobot {previewQuestion.point}
              </span>
              <button
                type="button"
                onClick={() => setPreviewQuestion(null)}
                className="p-1.5 text-slate-400 hover:bg-slate-100 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {previewQuestion.image && (
              <img
                src={previewQuestion.image}
                alt="Lampiran Soal"
                referrerPolicy="no-referrer"
                className="max-h-48 rounded-xl border border-slate-200 object-contain"
              />
            )}
            <p className="text-sm font-medium text-slate-900">{stripHtml(previewQuestion.content)}</p>
            {Array.isArray(previewQuestion.options) && previewQuestion.options.length > 0 && (
              <div className="space-y-1.5 text-xs text-slate-700">
                {previewQuestion.options.map((opt, idx) => (
                  <div key={idx} className="p-2 rounded-lg bg-slate-50 border border-slate-200">
                    {typeof opt === 'string' ? `${idx + 1}. ${opt}` : `${opt.q} → ${opt.a}`}
                  </div>
                ))}
              </div>
            )}
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
              <span className="font-bold">Kunci / Rubrik:</span> {previewQuestion.key}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Butir Soal"
        message={`Hapus soal "${stripHtml(deleteTarget?.content || '').slice(0, 60)}..."?`}
        confirmLabel="Hapus"
        onConfirm={() => {
          if (deleteTarget) deleteQuestion(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmModal
        open={bulkDeleteConfirm}
        title="Hapus Soal Terpilih"
        message={`Hapus ${selectedIds.length} butir soal yang dicentang dari Bank Soal?`}
        confirmLabel="Ya, Hapus"
        onConfirm={() => {
          deleteBulkQuestions(selectedIds);
          setSelectedIds([]);
          setBulkDeleteConfirm(false);
        }}
        onCancel={() => setBulkDeleteConfirm(false)}
      />
    </div>
  );
};
