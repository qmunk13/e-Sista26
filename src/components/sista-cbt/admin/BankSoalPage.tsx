import React, { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Bold,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Copy,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  Globe,
  Image as ImageIcon,
  Italic,
  List,
  Plus,
  Search,
  Sigma,
  Subscript,
  Superscript,
  Trash2,
  Underline,
  Upload,
} from 'lucide-react';
import type { Exam, ImageItem, JodohPair, Question, QuestionType } from '../../../types/sistaku.ts';
import { apiRequest } from '../api.ts';
import { ConfirmModal, Modal, RichContent } from '../SharedUI.tsx';

type NotifyFn = (type: 'success' | 'error' | 'info', text: string) => void;

function parseBatchText(rawText: string) {
  const results: Partial<Question>[] = [];
  const errors: string[] = [];
  const blocks = rawText.trim().split(/\n\s*\n/);

  blocks.forEach((block, blockIdx) => {
    const lines = block
      .trim()
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length === 0) return;

    let questionText = '';
    const options: string[] = [];
    let answerLetter = '';
    const optionMap: Record<string, string> = {};

    lines.forEach((line) => {
      if (/^(jawaban|kunci|answer|jawab)\s*:/i.test(line)) {
        const match = line.match(/:\s*([A-Ea-e])/);
        if (match) answerLetter = match[1].toUpperCase();
        return;
      }
      const optMatch = line.match(/^([A-Ea-e])[.)]\s+(.+)/);
      if (optMatch) {
        const letter = optMatch[1].toUpperCase();
        const text = optMatch[2].trim();
        optionMap[letter] = text;
        options.push(text);
        return;
      }
      const numMatch = line.match(/^(?:No\.?\s*)?\d+[.)]\s+(.+)/);
      if (numMatch) {
        questionText = numMatch[1].trim();
        return;
      }
      if (questionText && options.length === 0) {
        questionText += '\n' + line;
      } else if (!questionText) {
        questionText = line;
      }
    });

    if (!questionText) {
      errors.push(`Blok ${blockIdx + 1}: Teks soal kosong.`);
      return;
    }
    if (options.length < 2) {
      errors.push(`Blok ${blockIdx + 1}: Minimal 2 opsi jawaban.`);
      return;
    }
    const correctText = answerLetter && optionMap[answerLetter] ? optionMap[answerLetter] : '';
    if (!correctText) {
      errors.push(`Blok ${blockIdx + 1}: Kunci jawaban belum ditemukan.`);
      return;
    }

    results.push({
      type: 'PG',
      content: questionText,
      options,
      correctAnswer: correctText,
      isRequired: true,
      point: 5,
      imageURL: '',
    });
  });

  return { results, errors };
}

export const BankSoalPage: React.FC<{
  initialExamId?: string;
  notify: NotifyFn;
}> = ({ initialExamId, notify }) => {
  const [exams, setExams] = useState<Exam[]>([]);
  const [selectedExamId, setSelectedExamId] = useState(initialExamId || '');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [typeFilter, setTypeFilter] = useState<'ALL' | QuestionType>('ALL');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  // Modals
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingQ, setEditingQ] = useState<Question | null>(null);
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchText, setBatchText] = useState('');
  const [batchShowPreview, setBatchShowPreview] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const [copySourceId, setCopySourceId] = useState('');
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [gformOpen, setGformOpen] = useState(false);
  const [gformUrl, setGformUrl] = useState('');
  const [gformLoading, setGformLoading] = useState(false);
  const [previewQuestions, setPreviewQuestions] = useState<Question[] | null>(null);

  // Pagination & Media Gallery
  const [pageSize, setPageSize] = useState(25);
  const [page, setPage] = useState(1);
  const [gallery, setGallery] = useState<ImageItem[]>([]);
  const [imgSizeWidth, setImgSizeWidth] = useState<'300px' | '600px' | '1000px'>('600px');
  const [showEditorPreview, setShowEditorPreview] = useState(false);

  // Question Editor Form State
  const [qType, setQType] = useState<QuestionType>('PG');
  const [qContent, setQContent] = useState('');
  const [qImage, setQImage] = useState('');
  const [qPoint, setQPoint] = useState(5);
  const [qRequired, setQRequired] = useState(true);
  const [pgOptions, setPgOptions] = useState<string[]>(['', '', '', '']);
  const [pgCorrectIdx, setPgCorrectIdx] = useState(0);
  const [pgkCorrectIndices, setPgkCorrectIndices] = useState<number[]>([0]);
  const [bsRows, setBsRows] = useState<{ text: string; key: 'Benar' | 'Salah' }[]>([
    { text: '', key: 'Benar' },
    { text: '', key: 'Salah' },
  ]);
  const [jodohRows, setJodohRows] = useState<JodohPair[]>([
    { q: '', a: '' },
    { q: '', a: '' },
  ]);
  const [textAnswer, setTextAnswer] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const res = await apiRequest<{ data: ImageItem[] }>('/api/images');
        setGallery(res.data || []);
      } catch {
        // ignore if media empty
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiRequest<{ data: Exam[] }>('/api/exams');
        setExams(res.data);
        if (initialExamId && res.data.some((e) => e.examID === initialExamId)) {
          setSelectedExamId(initialExamId);
        } else if (res.data.length > 0 && !selectedExamId) {
          setSelectedExamId(res.data[0].examID);
        }
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'Gagal memuat daftar ujian.');
      }
    })();
  }, [initialExamId]);

  const loadQuestions = async (examId: string) => {
    if (!examId) return;
    setLoading(true);
    setSelectedIds([]);
    try {
      const res = await apiRequest<{ data: Question[] }>(
        `/api/questions/${encodeURIComponent(examId)}`
      );
      setQuestions(res.data);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal memuat soal.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedExamId) void loadQuestions(selectedExamId);
  }, [selectedExamId]);

  const openCreateModal = () => {
    setEditingQ(null);
    setQType('PG');
    setQContent('');
    setQImage('');
    setQPoint(5);
    setQRequired(true);
    setPgOptions(['', '', '', '']);
    setPgCorrectIdx(0);
    setPgkCorrectIndices([0]);
    setBsRows([
      { text: '', key: 'Benar' },
      { text: '', key: 'Salah' },
    ]);
    setJodohRows([
      { q: '', a: '' },
      { q: '', a: '' },
    ]);
    setTextAnswer('');
    setEditorOpen(true);
  };

  const openEditModal = (q: Question) => {
    setEditingQ(q);
    setQType(q.type);
    setQContent(q.content);
    setQImage(q.imageURL || '');
    setQPoint(q.point || 5);
    setQRequired(q.isRequired);

    if (q.type === 'PG') {
      const opts = Array.isArray(q.options) ? (q.options as string[]) : ['', '', '', ''];
      setPgOptions(opts.length >= 2 ? opts : ['', '', '', '']);
      const keyStr = String(q.correctAnswer || '');
      const letterIdx = ['A', 'B', 'C', 'D', 'E'].indexOf(keyStr.trim().toUpperCase());
      if (letterIdx !== -1) setPgCorrectIdx(letterIdx);
      else {
        const matchIdx = opts.findIndex((o) => o === keyStr);
        setPgCorrectIdx(matchIdx >= 0 ? matchIdx : 0);
      }
    } else if (q.type === 'PG_KOMPLEKS') {
      const opts = Array.isArray(q.options) ? (q.options as string[]) : ['', '', '', ''];
      setPgOptions(opts);
      const keys = Array.isArray(q.correctAnswer) ? (q.correctAnswer as string[]) : [];
      const indices: number[] = [];
      keys.forEach((k) => {
        const lIdx = ['A', 'B', 'C', 'D', 'E'].indexOf(String(k).trim().toUpperCase());
        if (lIdx !== -1) indices.push(lIdx);
        else {
          const tIdx = opts.findIndex((o) => o.replace(/<[^>]*>/g, '').trim() === String(k).replace(/<[^>]*>/g, '').trim());
          if (tIdx !== -1) indices.push(tIdx);
        }
      });
      setPgkCorrectIndices(indices);
    } else if (q.type === 'BS') {
      const stmts = Array.isArray(q.options) ? (q.options as string[]) : [];
      const keyObj = (q.correctAnswer as Record<string, string>) || {};
      setBsRows(
        stmts.map((s, idx) => ({
          text: s,
          key: String(keyObj[String(idx)] || 'Benar').toLowerCase() === 'salah' ? 'Salah' : 'Benar',
        }))
      );
    } else if (q.type === 'JODOH') {
      const pairs = Array.isArray(q.options) ? (q.options as JodohPair[]) : [];
      setJodohRows(pairs.length > 0 ? pairs : [{ q: '', a: '' }]);
    } else {
      setTextAnswer(String(q.correctAnswer || ''));
    }

    setEditorOpen(true);
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExamId) return;

    let options: unknown = [];
    let correctAnswer: unknown = '';

    if (qType === 'PG') {
      const cleanOpts = pgOptions.map((o) => o.trim()).filter(Boolean);
      options = cleanOpts;
      correctAnswer = cleanOpts[pgCorrectIdx] || cleanOpts[0] || '';
    } else if (qType === 'PG_KOMPLEKS') {
      const cleanOpts = pgOptions.map((o) => o.trim()).filter(Boolean);
      options = cleanOpts;
      correctAnswer = pgkCorrectIndices
        .map((idx) => cleanOpts[idx])
        .filter(Boolean);
    } else if (qType === 'BS') {
      const cleanRows = bsRows.filter((r) => r.text.trim());
      options = cleanRows.map((r) => r.text.trim());
      const keyObj: Record<string, string> = {};
      cleanRows.forEach((r, idx) => {
        keyObj[String(idx)] = r.key;
      });
      correctAnswer = keyObj;
    } else if (qType === 'JODOH') {
      const cleanPairs = jodohRows
        .filter((r) => r.a.trim())
        .map((r) => ({ q: r.q.trim(), a: r.a.trim() }));
      options = cleanPairs;
      correctAnswer = 'Auto-Check';
    } else {
      options = [];
      correctAnswer = textAnswer;
    }

    const payload = {
      examID: selectedExamId,
      type: qType,
      content: qContent,
      imageURL: qImage,
      options,
      correctAnswer,
      isRequired: qRequired,
      point: qPoint,
    };

    try {
      if (editingQ) {
        await apiRequest(`/api/questions/${encodeURIComponent(editingQ.questionID)}`, {
          method: 'PUT',
          body: payload,
        });
        notify('success', 'Soal berhasil diperbarui.');
      } else {
        await apiRequest('/api/questions', { method: 'POST', body: payload });
        notify('success', 'Soal berhasil ditambahkan.');
      }
      setEditorOpen(false);
      await loadQuestions(selectedExamId);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menyimpan soal.');
    }
  };

  const handleBatchSave = async () => {
    const { results, errors } = parseBatchText(batchText);
    if (results.length === 0) {
      notify('error', errors[0] || 'Tidak ada soal PG valid yang terbaca.');
      return;
    }
    try {
      const res = await apiRequest<{ message: string }>('/api/questions/import-bulk', {
        method: 'POST',
        body: { examID: selectedExamId, questions: results },
      });
      notify('success', res.message);
      setBatchOpen(false);
      setBatchText('');
      await loadQuestions(selectedExamId);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menyimpan soal batch.');
    }
  };

  const downloadTemplateExcel = () => {
    const headers = [
      'Tipe',
      'Pertanyaan',
      'Opsi_A',
      'Opsi_B',
      'Opsi_C',
      'Opsi_D',
      'Opsi_E',
      'Kunci_Jawaban',
      'Wajib',
      'Point',
    ];
    const sample = [
      ['PG', 'Apa warna langit cerah?', 'Merah', 'Biru', 'Hijau', 'Kuning', 'Hitam', 'Biru', 'TRUE', 5],
      ['PG_KOMPLEKS', 'Pilih 2 bilangan prima:', '2', '3', '4', '6', '', '["2","3"]', 'TRUE', 10],
      ['BS', 'Bumi berbentuk bulat.', 'Benar', 'Salah', '', '', '', 'Benar', 'TRUE', 5],
      ['JODOH', 'Pasangkan Negara dan Ibu Kota', 'Indonesia=Jakarta', 'Jepang=Tokyo', 'Inggris=London', '=Paris', '', 'Auto-Check', 'TRUE', 10],
      ['Isian', 'Ibu kota Jawa Barat adalah...', '', '', '', '', '', 'Bandung', 'TRUE', 5],
      ['Esai', 'Jelaskan proses fotosintesis secara singkat.', '', '', '', '', '', '', 'FALSE', 20],
    ];
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([headers, ...sample]);
    ws['!cols'] = [
      { wch: 14 },
      { wch: 42 },
      { wch: 22 },
      { wch: 22 },
      { wch: 22 },
      { wch: 22 },
      { wch: 22 },
      { wch: 22 },
      { wch: 10 },
      { wch: 10 },
    ];
    XLSX.utils.book_append_sheet(wb, ws, 'Template');
    XLSX.writeFile(wb, 'Template_Soal_Lengkap.xlsx');
  };

  const handleExcelFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedExamId) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
      const parsed: Partial<Question>[] = rows
        .filter((r) => String(r.Content || r.Pertanyaan || '').trim())
        .map((r) => {
          const rawType = String(r.Type || r.Tipe || 'PG').trim() as QuestionType;
          let opts: unknown = [];
          const colOpts = [
            r.Opsi_A ?? r.OpsiA,
            r.Opsi_B ?? r.OpsiB,
            r.Opsi_C ?? r.OpsiC,
            r.Opsi_D ?? r.OpsiD,
            r.Opsi_E ?? r.OpsiE,
          ]
            .map((v) => String(v || '').trim())
            .filter(Boolean);

          if (r.Options) {
            try {
              opts = JSON.parse(String(r.Options));
            } catch {
              opts = colOpts;
            }
          } else if (rawType === 'JODOH') {
            opts = colOpts
              .map((s) => {
                const idx = s.indexOf('=');
                if (idx === -1) return null;
                return { q: s.slice(0, idx).trim(), a: s.slice(idx + 1).trim() };
              })
              .filter((p): p is JodohPair => Boolean(p && p.a));
          } else if (rawType === 'BS') {
            opts = colOpts.length > 0 ? colOpts : ['Benar', 'Salah'];
          } else {
            opts = colOpts;
          }

          let correctVal: unknown = r.CorrectAnswer ?? r.Kunci_Jawaban ?? r.Kunci ?? '';
          if (rawType === 'BS' && typeof correctVal === 'string' && !correctVal.trim().startsWith('{')) {
            correctVal = { '0': correctVal.trim() || 'Benar' };
          }
          if (rawType === 'PG_KOMPLEKS' && typeof correctVal === 'string' && correctVal.trim().startsWith('[')) {
            try {
              correctVal = JSON.parse(correctVal);
            } catch {
              // fallback handled by server grading
            }
          }

          return {
            type: rawType,
            content: String(r.Content || r.Pertanyaan || ''),
            imageURL: String(r.ImageURL || ''),
            options: Array.isArray(opts) ? opts : [],
            correctAnswer: correctVal,
            isRequired: String(r.IsRequired ?? r.Wajib ?? 'TRUE').toUpperCase() !== 'FALSE',
            point: Number(r.Point || r.Bobot || 10) || 10,
          };
        });
      if (parsed.length === 0) {
        notify('error', 'Tidak ada soal valid yang ditemukan pada sheet Excel.');
        return;
      }
      const res = await apiRequest<{ message: string }>('/api/questions/import-bulk', {
        method: 'POST',
        body: { examID: selectedExamId, questions: parsed },
      });
      notify('success', res.message);
      await loadQuestions(selectedExamId);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal membaca file Excel soal.');
    }
  };

  const handleImportGform = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExamId || !gformUrl.trim()) return;
    setGformLoading(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/questions/import-form', {
        method: 'POST',
        body: { examID: selectedExamId, formUrl: gformUrl.trim() },
      });
      notify('success', res.message);
      setGformOpen(false);
      setGformUrl('');
      await loadQuestions(selectedExamId);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal mengimpor Google Form.');
    } finally {
      setGformLoading(false);
    }
  };

  const downloadExamQuestionsExcel = () => {
    if (questions.length === 0) {
      notify('info', 'Belum ada soal untuk diekspor.');
      return;
    }
    const rows = questions.map((q) => ({
      QuestionID: q.questionID,
      ExamID: q.examID,
      Type: q.type,
      Content: q.content,
      ImageURL: q.imageURL,
      Options: JSON.stringify(q.options),
      CorrectAnswer:
        typeof q.correctAnswer === 'string' ? q.correctAnswer : JSON.stringify(q.correctAnswer),
      Point: q.point,
      IsRequired: q.isRequired ? 'TRUE' : 'FALSE',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Questions');
    XLSX.writeFile(wb, `BankSoal_${selectedExamId}.xlsx`);
  };

  const handleCopyExam = async () => {
    if (!copySourceId || !selectedExamId || copySourceId === selectedExamId) {
      notify('error', 'Pilih ujian sumber yang berbeda dengan ujian tujuan.');
      return;
    }
    try {
      const res = await apiRequest<{ message: string }>('/api/questions/copy', {
        method: 'POST',
        body: { sourceExamId: copySourceId, destinationExamId: selectedExamId },
      });
      notify('success', res.message);
      setCopyOpen(false);
      await loadQuestions(selectedExamId);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menyalin soal.');
    }
  };

  const handleBulkDelete = async () => {
    try {
      const res = await apiRequest<{ message: string }>('/api/questions/bulk-delete', {
        method: 'POST',
        body: { ids: selectedIds },
      });
      notify('success', res.message);
      setBulkDeleteOpen(false);
      await loadQuestions(selectedExamId);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menghapus soal.');
    }
  };

  const filtered = questions.filter((q) => {
    const matchType = typeFilter === 'ALL' || q.type === typeFilter;
    const matchSearch = String(q.content ?? '').toLowerCase().includes(String(search ?? '').toLowerCase());
    return matchType && matchSearch;
  });

  const effectiveSize = pageSize === 0 ? Math.max(1, filtered.length) : pageSize;
  const totalPages = Math.max(1, Math.ceil(filtered.length / effectiveSize));
  const currentPage = Math.min(page, totalPages);
  const paginated =
    pageSize === 0
      ? filtered
      : filtered.slice((currentPage - 1) * effectiveSize, currentPage * effectiveSize);

  const batchPreview = batchText.trim() ? parseBatchText(batchText) : { results: [], errors: [] };

  const appendHtmlFormat = (snippet: string) => {
    setQContent((prev) => `${prev}${prev && !prev.endsWith(' ') && !prev.endsWith('\n') ? ' ' : ''}${snippet}`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Bank Soal CBT</h2>
          <p className="text-xs text-slate-500">
            Mendukung 6 tipe soal (PG, PG Kompleks, Benar/Salah, Menjodohkan + Pengacoh, Isian, Esai) &amp; formula KaTeX ($...$).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openCreateModal}
            disabled={!selectedExamId}
            className="px-3.5 py-2 rounded-lg bg-[#2b369e] hover:bg-indigo-900 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" /> Tambah Soal
          </button>
          <button
            type="button"
            onClick={() => setBatchOpen(true)}
            disabled={!selectedExamId}
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
          >
            <ClipboardPaste className="w-3.5 h-3.5" /> Paste Cepat
          </button>
          <button
            type="button"
            onClick={() => setGformOpen(true)}
            disabled={!selectedExamId}
            className="px-3 py-2 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5" /> G-Form
          </button>
          <button
            type="button"
            onClick={downloadTemplateExcel}
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Template
          </button>
          <label className="px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
            <Upload className="w-3.5 h-3.5" /> Impor Excel
            <input type="file" accept=".xlsx,.xls" className="hidden" onChange={handleExcelFile} />
          </label>
          <button
            type="button"
            onClick={downloadExamQuestionsExcel}
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" /> Ekspor
          </button>
          <button
            type="button"
            onClick={() => {
              setCopySourceId(exams.find((e) => e.examID !== selectedExamId)?.examID || '');
              setCopyOpen(true);
            }}
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
          >
            <Copy className="w-3.5 h-3.5" /> Salin Ujian
          </button>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => setPreviewQuestions(filtered)}
            className="px-3 py-2 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-[#2b369e] text-xs font-bold flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
          >
            <Eye className="w-3.5 h-3.5" /> Pratinjau Mapel
          </button>
        </div>
      </div>

      {/* Exam & Filter Bar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-white border border-slate-200 rounded-xl p-3">
        <div className="md:col-span-4">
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
                {ex.subject} · Kelas {ex.class} ({ex.questionCount ?? 0} soal)
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-3">
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as 'ALL' | QuestionType);
              setPage(1);
            }}
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
          >
            <option value="ALL">Semua Tipe ({questions.length})</option>
            <option value="PG">Pilihan Ganda (PG)</option>
            <option value="PG_KOMPLEKS">PG Kompleks</option>
            <option value="BS">Benar / Salah (BS)</option>
            <option value="JODOH">Menjodohkan</option>
            <option value="Isian">Isian Singkat</option>
            <option value="Esai">Esai / Uraian</option>
          </select>
        </div>
        <div className="md:col-span-3 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari isi soal..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
        </div>
        <div className="md:col-span-2 flex items-center justify-end gap-1.5 text-xs">
          <span className="text-slate-500">Baris:</span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            className="px-2 py-1.5 border border-slate-200 rounded-lg bg-white font-semibold"
          >
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
            <option value={0}>Semua</option>
          </select>
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div className="flex items-center justify-between bg-rose-50 border border-rose-200 rounded-xl px-4 py-2.5 text-xs">
          <span className="font-bold text-rose-800">{selectedIds.length} soal dipilih</span>
          <button
            type="button"
            onClick={() => setBulkDeleteOpen(true)}
            className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold flex items-center gap-1"
          >
            <Trash2 className="w-3.5 h-3.5" /> Hapus Terpilih
          </button>
        </div>
      )}

      {/* Question List */}
      <div className="space-y-3">
        {loading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-400">
            Memuat daftar soal...
          </div>
        ) : paginated.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
            <FileSpreadsheet className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-700">Belum ada soal pada filter ini</p>
            <p className="text-xs text-slate-400">
              Tambahkan soal manual, gunakan Paste Cepat, impor G-Form, atau unggah Excel.
            </p>
          </div>
        ) : (
          paginated.map((q, idx) => {
            const checked = selectedIds.includes(q.questionID);
            const globalIndex = (currentPage - 1) * effectiveSize + idx + 1;
            return (
              <div
                key={q.questionID}
                className="bg-white border border-slate-200 rounded-xl p-4 flex items-start gap-3 hover:border-slate-300 transition"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    setSelectedIds((prev) =>
                      checked ? prev.filter((id) => id !== q.questionID) : [...prev, q.questionID]
                    )
                  }
                  className="mt-1 rounded border-slate-300 text-[#2b369e]"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-slate-500 tabular-nums">#{globalIndex}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-bold text-slate-700">
                        {q.type}
                      </span>
                      <span className="text-slate-500 tabular-nums">Bobot {q.point} poin</span>
                      <span className="font-mono text-[11px] text-slate-400">{q.questionID}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setPreviewQuestions([q])}
                        className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50"
                        title="Pratinjau Tampilan Siswa"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(q)}
                        className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50"
                        title="Edit Soal"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/api/questions/${encodeURIComponent(q.questionID)}`, {
                            method: 'DELETE',
                          });
                          notify('success', 'Soal dihapus.');
                          await loadQuestions(selectedExamId);
                        }}
                        className="p-1.5 rounded border border-rose-200 text-rose-600 hover:bg-rose-50"
                        title="Hapus Soal"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="text-sm text-slate-800">
                    <RichContent html={q.content} />
                  </div>

                  {q.imageURL && (
                    <img
                      src={q.imageURL}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="mt-2 max-h-36 rounded border border-slate-200 object-contain"
                    />
                  )}

                  {Array.isArray(q.options) && q.options.length > 0 && (
                    <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-600">
                      {q.type === 'JODOH'
                        ? (q.options as JodohPair[]).map((p, i) => (
                            <div key={i} className="px-2.5 py-1 rounded bg-slate-50 border border-slate-100">
                              {p.q.trim() ? (
                                <>
                                  {p.q} → <strong>{p.a}</strong>
                                </>
                              ) : (
                                <span className="text-amber-700 font-medium">
                                  (Pengacoh): <strong>{p.a}</strong>
                                </span>
                              )}
                            </div>
                          ))
                        : (q.options as string[]).map((opt, i) => (
                            <div key={i} className="px-2.5 py-1 rounded bg-slate-50 border border-slate-100 flex gap-1.5">
                              <span className="font-bold">{String.fromCharCode(65 + i)}.</span>
                              <RichContent html={opt} />
                            </div>
                          ))}
                    </div>
                  )}

                  <p className="mt-2 text-xs text-emerald-700 font-semibold">
                    Kunci:{' '}
                    <span className="font-normal">
                      {typeof q.correctAnswer === 'string'
                        ? q.correctAnswer || '(Manual / Kosong)'
                        : JSON.stringify(q.correctAnswer)}
                    </span>
                  </p>
                </div>
              </div>
            );
          })
        )}

        {pageSize > 0 && filtered.length > pageSize && (
          <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex items-center justify-between text-xs text-slate-600">
            <span className="tabular-nums">
              Menampilkan {(currentPage - 1) * effectiveSize + 1}–
              {Math.min(currentPage * effectiveSize, filtered.length)} dari {filtered.length} soal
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

      {/* Editor Modal */}
      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingQ ? 'Edit Soal' : 'Tambah Soal Baru'}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSaveQuestion} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Tipe Soal</label>
              <select
                value={qType}
                onChange={(e) => setQType(e.target.value as QuestionType)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="PG">Pilihan Ganda (PG)</option>
                <option value="PG_KOMPLEKS">PG Kompleks</option>
                <option value="BS">Benar / Salah (BS)</option>
                <option value="JODOH">Menjodohkan (JODOH)</option>
                <option value="Isian">Isian Singkat</option>
                <option value="Esai">Esai / Uraian</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Bobot Poin</label>
              <input
                type="number"
                min={1}
                value={qPoint}
                onChange={(e) => setQPoint(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={qRequired}
                  onChange={(e) => setQRequired(e.target.checked)}
                  className="rounded border-slate-300 text-[#2b369e]"
                />
                <span>Wajib Dijawab</span>
              </label>
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <label className="block text-xs font-bold text-slate-600">
                Pertanyaan (Mendukung HTML &amp; KaTeX $...$)
              </label>
              <button
                type="button"
                onClick={() => setShowEditorPreview((v) => !v)}
                className="text-[11px] font-semibold text-[#2b369e] hover:underline"
              >
                {showEditorPreview ? 'Tutup Pratinjau' : 'Pratinjau Rumus / HTML'}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1 p-1.5 bg-slate-50 border border-b-0 border-slate-300 rounded-t-lg text-xs">
              <button
                type="button"
                onClick={() => appendHtmlFormat('<b>teks</b>')}
                className="p-1.5 rounded hover:bg-slate-200 text-slate-700"
                title="Tebal (Bold)"
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => appendHtmlFormat('<i>teks</i>')}
                className="p-1.5 rounded hover:bg-slate-200 text-slate-700"
                title="Miring (Italic)"
              >
                <Italic className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => appendHtmlFormat('<u>teks</u>')}
                className="p-1.5 rounded hover:bg-slate-200 text-slate-700"
                title="Garis Bawah"
              >
                <Underline className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => appendHtmlFormat('<sub>2</sub>')}
                className="p-1.5 rounded hover:bg-slate-200 text-slate-700"
                title="Subscript (misal H2O)"
              >
                <Subscript className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => appendHtmlFormat('<sup>2</sup>')}
                className="p-1.5 rounded hover:bg-slate-200 text-slate-700"
                title="Superscript (misal x²)"
              >
                <Superscript className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => appendHtmlFormat('<ul><li>Butir 1</li><li>Butir 2</li></ul>')}
                className="p-1.5 rounded hover:bg-slate-200 text-slate-700"
                title="Daftar Poin"
              >
                <List className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => appendHtmlFormat('$\\frac{a}{b}$')}
                className="px-2 py-1 rounded hover:bg-slate-200 text-slate-700 inline-flex items-center gap-1 font-semibold"
                title="Sisipkan Rumus Matematika KaTeX"
              >
                <Sigma className="w-3.5 h-3.5" /> Rumus
              </button>
              {gallery.length > 0 && (
                <div className="ml-auto flex items-center gap-1.5">
                  <select
                    value={imgSizeWidth}
                    onChange={(e) => setImgSizeWidth(e.target.value as '300px' | '600px' | '1000px')}
                    className="px-1.5 py-1 text-[11px] bg-white border border-slate-200 rounded"
                    title="Ukuran gambar sisipan"
                  >
                    <option value="300px">Kecil (300px)</option>
                    <option value="600px">Sedang (600px)</option>
                    <option value="1000px">Besar (1000px)</option>
                  </select>
                  <select
                    value=""
                    onChange={(e) => {
                      if (!e.target.value) return;
                      appendHtmlFormat(
                        `<br><img src="${e.target.value}" style="width:${imgSizeWidth};max-width:100%" /><br>`
                      );
                    }}
                    className="px-2 py-1 text-[11px] bg-white border border-slate-200 rounded max-w-[160px]"
                  >
                    <option value="">+ Sisip Gambar ke Teks</option>
                    {gallery.map((g) => (
                      <option key={g.imageID} value={g.directLink}>
                        {g.fileName}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <textarea
              rows={3}
              required
              value={qContent}
              onChange={(e) => setQContent(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-b-lg"
            />
            {showEditorPreview && qContent && (
              <div className="mt-2 p-3 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-800">
                <p className="text-[10px] font-bold uppercase text-slate-400 mb-1">Pratinjau Soal</p>
                <RichContent html={qContent} />
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-bold text-slate-600">
                URL Gambar Utama Soal (Opsional)
              </label>
              {gallery.length > 0 && (
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) setQImage(e.target.value);
                  }}
                  className="px-2 py-1 text-[11px] font-semibold border border-slate-200 rounded-lg bg-slate-50 text-slate-700"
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
              {qImage ? (
                <img
                  src={qImage}
                  alt="Preview"
                  referrerPolicy="no-referrer"
                  className="w-14 h-12 rounded border border-slate-200 object-cover shrink-0 bg-slate-50"
                />
              ) : (
                <div className="w-14 h-12 rounded border border-slate-200 bg-slate-50 flex items-center justify-center shrink-0">
                  <ImageIcon className="w-4 h-4 text-slate-300" />
                </div>
              )}
              <input
                type="url"
                value={qImage}
                onChange={(e) => setQImage(e.target.value)}
                placeholder="https://... atau pilih dari Folder Gambar di kanan atas"
                className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {(qType === 'PG' || qType === 'PG_KOMPLEKS') && (
            <div className="space-y-2 border border-slate-200 rounded-lg p-3 bg-slate-50">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">
                  Opsi Jawaban ({qType === 'PG' ? 'Pilih 1 Kunci' : 'Centang >=1 Kunci'})
                </span>
                <button
                  type="button"
                  onClick={() => setPgOptions((p) => [...p, ''])}
                  className="text-xs font-semibold text-[#2b369e] hover:underline"
                >
                  + Tambah Opsi
                </button>
              </div>
              {pgOptions.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  {qType === 'PG' ? (
                    <input
                      type="radio"
                      name="pg-key"
                      checked={pgCorrectIdx === idx}
                      onChange={() => setPgCorrectIdx(idx)}
                    />
                  ) : (
                    <input
                      type="checkbox"
                      checked={pgkCorrectIndices.includes(idx)}
                      onChange={() =>
                        setPgkCorrectIndices((prev) =>
                          prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
                        )
                      }
                    />
                  )}
                  <span className="text-xs font-bold w-5">{String.fromCharCode(65 + idx)}.</span>
                  <input
                    type="text"
                    value={opt}
                    onChange={(e) =>
                      setPgOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                    }
                    className="flex-1 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              ))}
            </div>
          )}

          {qType === 'BS' && (
            <div className="space-y-2 border border-slate-200 rounded-lg p-3 bg-slate-50">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">Daftar Pernyataan &amp; Kunci</span>
                <button
                  type="button"
                  onClick={() => setBsRows((p) => [...p, { text: '', key: 'Benar' }])}
                  className="text-xs font-semibold text-[#2b369e] hover:underline"
                >
                  + Baris
                </button>
              </div>
              {bsRows.map((row, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder={`Pernyataan ${idx + 1}`}
                    value={row.text}
                    onChange={(e) =>
                      setBsRows((p) =>
                        p.map((r, i) => (i === idx ? { ...r, text: e.target.value } : r))
                      )
                    }
                    className="flex-1 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                  />
                  <select
                    value={row.key}
                    onChange={(e) =>
                      setBsRows((p) =>
                        p.map((r, i) =>
                          i === idx ? { ...r, key: e.target.value as 'Benar' | 'Salah' } : r
                        )
                      )
                    }
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="Benar">Benar</option>
                    <option value="Salah">Salah</option>
                  </select>
                </div>
              ))}
            </div>
          )}

          {qType === 'JODOH' && (
            <div className="space-y-2 border border-slate-200 rounded-lg p-3 bg-slate-50">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-slate-700">
                    Pasangan Kiri → Kanan (Kosongkan Kiri untuk Opsi Pengacoh)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setJodohRows((p) => [...p, { q: '', a: '' }])}
                    className="text-xs font-semibold text-[#2b369e] hover:underline"
                  >
                    + Pasangan / Pengacoh
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-12 gap-2 text-[11px] font-bold uppercase text-slate-500 px-1">
                <span className="col-span-5">Pernyataan Kiri</span>
                <span className="col-span-6">Pasangan / Pilihan Kanan</span>
                <span className="col-span-1 text-center">Hapus</span>
              </div>
              {jodohRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    placeholder="Kosongkan jika pengacoh"
                    value={row.q}
                    onChange={(e) =>
                      setJodohRows((p) =>
                        p.map((r, i) => (i === idx ? { ...r, q: e.target.value } : r))
                      )
                    }
                    className="col-span-5 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Pasangan Benar / Opsi Pengacoh"
                    value={row.a}
                    onChange={(e) =>
                      setJodohRows((p) =>
                        p.map((r, i) => (i === idx ? { ...r, a: e.target.value } : r))
                      )
                    }
                    className="col-span-6 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                  />
                  <button
                    type="button"
                    disabled={jodohRows.length <= 1}
                    onClick={() => setJodohRows((p) => p.filter((_, i) => i !== idx))}
                    className="col-span-1 p-1.5 rounded border border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-30 flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {(qType === 'Isian' || qType === 'Esai') && (
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {qType === 'Isian' ? 'Kunci Jawaban Singkat' : 'Rubrik / Kunci Jawaban Referensi'}
              </label>
              <textarea
                rows={2}
                value={textAnswer}
                onChange={(e) => setTextAnswer(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="px-4 py-2 text-xs font-semibold border border-slate-200 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-bold bg-[#2b369e] text-white rounded-lg"
            >
              Simpan Soal
            </button>
          </div>
        </form>
      </Modal>

      {/* Batch Paste Modal */}
      <Modal
        open={batchOpen}
        onClose={() => {
          setBatchOpen(false);
          setBatchShowPreview(false);
        }}
        title="Input Soal Cepat (Copy-Paste PG)"
        subtitle="Pisahkan antar soal dengan 1 baris kosong. Format opsi: A. / B. dan Kunci: Jawaban: A"
        maxWidth="max-w-3xl"
      >
        <div className="space-y-3">
          {!batchShowPreview ? (
            <textarea
              rows={10}
              value={batchText}
              onChange={(e) => setBatchText(e.target.value)}
              placeholder={`1. Hasil dari 5 x 5 adalah...\nA. 10\nB. 20\nC. 25\nD. 30\nJawaban: C\n\n2. Ibu kota Indonesia adalah...\nA. Bandung\nB. Jakarta\nJawaban: B`}
              className="w-full p-3 text-xs font-mono border border-slate-300 rounded-lg"
            />
          ) : (
            <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
              {batchPreview.results.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-emerald-700">
                    {batchPreview.results.length} Soal Terdeteksi:
                  </p>
                  {batchPreview.results.map((item, i) => (
                    <div key={i} className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs space-y-1">
                      <p className="font-bold text-slate-800">
                        {i + 1}. {item.content}
                      </p>
                      <p className="text-slate-600">
                        Opsi:{' '}
                        {(item.options as string[])
                          .map((o, idx) => `${String.fromCharCode(65 + idx)}. ${o}`)
                          .join(' | ')}
                      </p>
                      <p className="text-emerald-700 font-semibold">
                        Kunci: {String(item.correctAnswer)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
              {batchPreview.errors.length > 0 && (
                <div className="bg-rose-50 border border-rose-200 rounded-lg p-3 text-xs text-rose-700 space-y-1">
                  <p className="font-bold">Blok Bermasalah:</p>
                  <ul className="list-disc pl-4">
                    {batchPreview.errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {batchText.trim() && (
            <div className="text-xs flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="text-emerald-700 font-bold">
                  {batchPreview.results.length} soal valid terdeteksi
                </span>
                {batchPreview.errors.length > 0 && (
                  <span className="text-rose-600 font-semibold">
                    {batchPreview.errors.length} blok bermasalah
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setBatchShowPreview((v) => !v)}
                className="text-xs font-bold text-[#2b369e] hover:underline"
              >
                {batchShowPreview ? 'Kembali ke Editor Teks' : 'Pratinjau Hasil Parsing'}
              </button>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setBatchOpen(false);
                setBatchShowPreview(false);
              }}
              className="px-4 py-2 text-xs font-semibold border border-slate-200 rounded-lg"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => void handleBatchSave()}
              className="px-4 py-2 text-xs font-bold bg-[#2b369e] text-white rounded-lg"
            >
              Simpan {batchPreview.results.length} Soal
            </button>
          </div>
        </div>
      </Modal>

      {/* Google Form Import Modal */}
      <Modal
        open={gformOpen}
        onClose={() => setGformOpen(false)}
        title="Impor Soal dari Google Form Publik"
        subtitle="Pastikan setelan Form publik ('Siapa saja yang memiliki link') dan masukkan URL /viewform."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleImportGform} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">URL Google Form</label>
            <input
              type="url"
              required
              value={gformUrl}
              onChange={(e) => setGformUrl(e.target.value)}
              placeholder="https://docs.google.com/forms/d/e/.../viewform"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Mendukung Pilihan Ganda, Kotak Centang (PG Kompleks), Isian Singkat, dan Paragraf (Esai).
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setGformOpen(false)}
              className="px-4 py-2 text-xs font-semibold border border-slate-200 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={gformLoading}
              className="px-4 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg disabled:opacity-50"
            >
              {gformLoading ? 'Mengambil Soal...' : 'Impor dari G-Form'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Question Preview Modal (Single or Full Exam) */}
      <Modal
        open={Boolean(previewQuestions)}
        onClose={() => setPreviewQuestions(null)}
        title={
          previewQuestions && previewQuestions.length === 1
            ? 'Pratinjau Soal (Tampilan Siswa)'
            : `Pratinjau Seluruh Soal (${previewQuestions?.length || 0} Butir)`
        }
        maxWidth="max-w-4xl"
      >
        {previewQuestions && (
          <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
            {previewQuestions.map((pq, idx) => (
              <div key={pq.questionID} className="border border-slate-200 rounded-xl p-4 bg-white space-y-3">
                <div className="flex items-center justify-between text-xs border-b border-slate-100 pb-2">
                  <span className="font-bold text-[#2b369e]">
                    Soal #{idx + 1} · {pq.type}
                  </span>
                  <span className="text-slate-500 tabular-nums">Bobot {pq.point} poin</span>
                </div>
                <div className="text-sm text-slate-900">
                  <RichContent html={pq.content} />
                </div>
                {pq.imageURL && (
                  <img
                    src={pq.imageURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="max-h-60 rounded border border-slate-200 object-contain"
                  />
                )}
                {(pq.type === 'PG' || pq.type === 'PG_KOMPLEKS') && (
                  <div className="space-y-1.5">
                    {(pq.options as string[]).map((opt, i) => (
                      <div
                        key={i}
                        className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs"
                      >
                        <span className="font-bold text-slate-700">{String.fromCharCode(65 + i)}.</span>
                        <RichContent html={opt} />
                      </div>
                    ))}
                  </div>
                )}
                {pq.type === 'BS' && (
                  <div className="border border-slate-200 rounded-lg overflow-hidden text-xs">
                    {(pq.options as string[]).map((stmt, i) => (
                      <div key={i} className="flex items-center justify-between px-3 py-2 border-b last:border-b-0 border-slate-100">
                        <RichContent html={stmt} />
                        <span className="text-slate-400 font-semibold">[ Benar / Salah ]</span>
                      </div>
                    ))}
                  </div>
                )}
                {pq.type === 'JODOH' && (
                  <div className="space-y-1.5 text-xs">
                    {(pq.options as JodohPair[])
                      .filter((p) => p.q.trim())
                      .map((p, i) => (
                        <div key={i} className="flex items-center justify-between p-2 rounded border border-slate-200 bg-slate-50">
                          <span>{p.q}</span>
                          <span className="text-emerald-700 font-semibold">→ {p.a}</span>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Copy Exam Questions Modal */}
      <Modal
        open={copyOpen}
        onClose={() => setCopyOpen(false)}
        title="Salin Soal dari Ujian Lain"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Pilih Ujian Sumber</label>
            <select
              value={copySourceId}
              onChange={(e) => setCopySourceId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              {exams
                .filter((e) => e.examID !== selectedExamId)
                .map((e) => (
                  <option key={e.examID} value={e.examID}>
                    {e.subject} · Kelas {e.class} ({e.questionCount ?? 0} soal)
                  </option>
                ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCopyOpen(false)}
              className="px-4 py-2 text-xs font-semibold border border-slate-200 rounded-lg"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => void handleCopyExam()}
              className="px-4 py-2 text-xs font-bold bg-[#2b369e] text-white rounded-lg"
            >
              Salin Soal
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmModal
        open={bulkDeleteOpen}
        title="Hapus Soal Terpilih?"
        message={`${selectedIds.length} soal yang dipilih akan dihapus permanen dari bank soal.`}
        danger
        onConfirm={() => void handleBulkDelete()}
        onCancel={() => setBulkDeleteOpen(false)}
      />
    </div>
  );
};
