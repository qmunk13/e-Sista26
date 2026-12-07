import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Download,
  Edit3,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  Save,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  computeKarakterMetrics,
  DEFAULT_KARAKTER_WEIGHTS,
  KARAKTER_ASPEK_LIST,
  KARAKTER_GROUP_META,
  type KarakterGroupKey,
  YANG_INI_CSV_HEADERS,
} from '../../../shared/karakterSpec.ts';
import type { KarakterEvaluation, KarakterWeightConfig, SafeUser } from '../../../types/sistaku.ts';
import { useStore } from '../../../store.ts';
import { db } from '../../../data/db.ts';
import { apiRequest, downloadAuthorizedFile } from '../api.ts';
import { ConfirmModal, Modal } from '../SharedUI.tsx';

interface StudentOption {
  userID: string;
  namaLengkap: string;
  nisn: string;
  kelasSaatIni: string;
  kelurahan: string;
}

interface RealStudentMetrics {
  nilaiKehadiran?: number;
  nilaiTabungan?: number;
  nilaiKeuangan100?: number;
  nilaiAkademik?: number;
  paket?: string;
  keterangan?: string;
}

interface PaketSheetStudentSummary {
  paket: 'PAKET A' | 'PAKET B' | 'PAKET C';
  kelas: string;
  nama: string;
  nilaiUjian?: number;
  nilaiKehadiran?: number;
  nilaiTugas?: number;
  nilaiNonAkademik?: number;
  nilaiKeuangan?: number;
  nilaiBerkas?: number;
  rataRata?: number;
  keterangan?: string;
}

function normalizeStudentNameKey(name: unknown): string {
  return String(name ?? '')
    .toUpperCase()
    .replace(/[.,'"()-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

type NotifyFn = (type: 'success' | 'error' | 'info', text: string) => void;

const GROUP_ORDER: KarakterGroupKey[] = [
  'karakter_etika',
  'disiplin_kemandirian',
  'sosial_kepemimpinan',
  'kreativitas_pengembangan',
];

function buildDefaultAspek(fillValue = 0): Record<string, number> {
  const rec: Record<string, number> = {};
  for (const a of KARAKTER_ASPEK_LIST) rec[a.key] = fillValue;
  return rec;
}

export const KarakterPage: React.FC<{
  isAdmin: boolean;
  notify: NotifyFn;
}> = ({ isAdmin, notify }) => {
  const { students: rombelStudents } = useStore();
  const [evaluations, setEvaluations] = useState<KarakterEvaluation[]>([]);
  const [cbtStudents, setCbtStudents] = useState<StudentOption[]>([]);
  const [weights, setWeights] = useState<KarakterWeightConfig>(DEFAULT_KARAKTER_WEIGHTS);
  const [weightDraft, setWeightDraft] = useState<KarakterWeightConfig>(DEFAULT_KARAKTER_WEIGHTS);
  const [studentCbtAverages, setStudentCbtAverages] = useState<Record<string, number>>({});
  const [studentRealMetrics, setStudentRealMetrics] = useState<Record<string, RealStudentMetrics>>({});
  const [paketRecaps, setPaketRecaps] = useState<PaketSheetStudentSummary[]>([]);
  const [showPaketRecap, setShowPaketRecap] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingWeights, setSavingWeights] = useState(false);

  const [search, setSearch] = useState('');
  const [kelasFilter, setKelasFilter] = useState('ALL');
  const [kelurahanFilter, setKelurahanFilter] = useState('ALL');
  const [semesterFilter, setSemesterFilter] = useState('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [savingEval, setSavingEval] = useState(false);
  const [evalForm, setEvalForm] = useState<{
    evalID?: string;
    userID: string;
    namaSiswa: string;
    nisn: string;
    kelas: string;
    kelurahan: string;
    namaPengisi: string;
    tahunAjaran: string;
    semester: 'Ganjil' | 'Genap';
    skalaMax: 4 | 5 | 100;
    status: 'Final' | 'Draft';
    aspek: Record<string, number>;
    nilaiKehadiran: number;
    nilaiTabungan: number;
    nilaiKeuangan100: number;
    nilaiAkademik: number;
    catatanTambahan: string;
  }>({
    userID: '',
    namaSiswa: '',
    nisn: '',
    kelas: '',
    kelurahan: '',
    namaPengisi: '',
    tahunAjaran: '2026/2027',
    semester: 'Ganjil',
    skalaMax: 5,
    status: 'Final',
    aspek: buildDefaultAspek(0),
    nilaiKehadiran: 0,
    nilaiTabungan: 0,
    nilaiKeuangan100: 0,
    nilaiAkademik: 0,
    catatanTambahan: '',
  });

  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [importMeta, setImportMeta] = useState<{
    tahunAjaran: string;
    semester: 'Ganjil' | 'Genap';
    skalaMax: 4 | 5 | 100;
  }>({ tahunAjaran: '2026/2027', semester: 'Ganjil', skalaMax: 5 });
  const [importing, setImporting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<KarakterEvaluation | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [karRes, usersRes] = await Promise.all([
        apiRequest<{
          data: KarakterEvaluation[];
          weights: KarakterWeightConfig;
          studentCbtAverages: Record<string, number>;
          studentRealMetrics?: Record<string, RealStudentMetrics>;
          paketRecaps?: PaketSheetStudentSummary[];
        }>('/api/sista/karakter'),
        apiRequest<{ data: SafeUser[] }>('/api/users').catch(() => ({
          data: [] as SafeUser[],
        })),
      ]);
      setEvaluations(karRes.data || []);
      const w = karRes.weights || DEFAULT_KARAKTER_WEIGHTS;
      setWeights(w);
      setWeightDraft(w);
      setStudentCbtAverages(karRes.studentCbtAverages || {});
      setStudentRealMetrics(karRes.studentRealMetrics || {});
      setPaketRecaps(karRes.paketRecaps || []);
      const userList = usersRes.data || [];
      setCbtStudents(
        userList
          .filter((u) => u.role === 'Siswa')
          .map((u) => ({
            userID: u.userID,
            namaLengkap: u.nama,
            nisn: u.nisn || '',
            kelasSaatIni: u.class || '',
            kelurahan: '',
          }))
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal memuat penilaian karakter.');
    } finally {
      setLoading(false);
    }
  };

  const resolveRealMetricsForStudent = (
    userID: string,
    namaSiswa: string
  ): RealStudentMetrics => {
    const serverM = studentRealMetrics[userID];
    const nameKey = normalizeStudentNameKey(namaSiswa);
    const paketMatch = paketRecaps.find((p) => normalizeStudentNameKey(p.nama) === nameKey);

    let localAttendancePct: number | undefined;
    const absensiRows = (db.get('absensi') as any[]) || [];
    if (absensiRows.length > 0) {
      const uidLow = String(userID || '').toLowerCase();
      const matchedAbs = absensiRows.filter((a) => {
        const sid = String(a?.studentId || a?.siswaId || a?.nisn || a?.nopdkt || '').toLowerCase();
        const aname = normalizeStudentNameKey(a?.nama || a?.studentName);
        return (uidLow && sid === uidLow) || (nameKey && aname === nameKey);
      });
      if (matchedAbs.length > 0) {
        const present = matchedAbs.filter((a) => {
          const st = String(a?.status || '').toUpperCase();
          return st === 'H' || st === 'HADIR' || st === 'T' || st === 'TERLAMBAT';
        }).length;
        localAttendancePct = Math.round((present / matchedAbs.length) * 100);
      }
    }

    let localTabunganScore: number | undefined;
    const tabRows = (db.get('keuangan_tabungan') as any[]) || [];
    if (tabRows.length > 0) {
      const uidLow = String(userID || '').toLowerCase();
      const matchedTab = tabRows.filter((t) => {
        const sid = String(t?.studentId || t?.siswaId || t?.nisn || t?.nopdkt || '').toLowerCase();
        const tname = normalizeStudentNameKey(t?.nama || t?.studentName);
        return (uidLow && sid === uidLow) || (nameKey && tname === nameKey);
      });
      if (matchedTab.length > 0) {
        localTabunganScore = Math.min(
          100,
          Math.round(matchedTab.length >= 10 ? 100 : Math.max(40, matchedTab.length * 10))
        );
      }
    }

    const nilaiKehadiran =
      serverM?.nilaiKehadiran ??
      paketMatch?.nilaiKehadiran ??
      localAttendancePct ??
      0;
    const nilaiTabungan = serverM?.nilaiTabungan ?? localTabunganScore ?? 0;
    const nilaiKeuangan100 =
      serverM?.nilaiKeuangan100 ??
      paketMatch?.nilaiKeuangan ??
      localTabunganScore ??
      0;
    const nilaiAkademik =
      serverM?.nilaiAkademik ??
      studentCbtAverages[userID] ??
      paketMatch?.nilaiUjian ??
      0;

    return {
      nilaiKehadiran,
      nilaiTabungan,
      nilaiKeuangan100,
      nilaiAkademik,
      paket: serverM?.paket || paketMatch?.paket,
      keterangan: serverM?.keterangan || paketMatch?.keterangan,
    };
  };

  const profiles = useMemo<StudentOption[]>(() => {
    const map = new Map<string, StudentOption>();
    for (const s of rombelStudents || []) {
      const id = String(s.nis || s.nisn || s.id || '').trim();
      if (!id) continue;
      map.set(id, {
        userID: id,
        namaLengkap: String(s.nama || s.name || id),
        nisn: String(s.nisn || ''),
        kelasSaatIni: String(s.rombel || s.kelas || s.className || ''),
        kelurahan: String(s.kelurahan || ''),
      });
    }
    for (const c of cbtStudents) {
      const existing = map.get(c.userID);
      if (existing) {
        map.set(c.userID, {
          ...existing,
          namaLengkap: existing.namaLengkap || c.namaLengkap,
          nisn: existing.nisn || c.nisn,
          kelasSaatIni: existing.kelasSaatIni || c.kelasSaatIni,
        });
      } else {
        map.set(c.userID, c);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.namaLengkap.localeCompare(b.namaLengkap, 'id'));
  }, [rombelStudents, cbtStudents]);

  useEffect(() => {
    void loadData();
  }, []);

  const draftWeightSum = useMemo(() => {
    return (
      Math.round(
        (Number(weightDraft.bobotKehadiran || 0) +
          Number(weightDraft.bobotKeuangan || 0) +
          Number(weightDraft.bobotAkademik || 0)) *
          100
      ) / 100
    );
  }, [weightDraft]);

  const handleSaveWeights = async () => {
    if (Math.abs(draftWeightSum - 65) > 0.01) {
      notify('error', `Total bobot 3 komponen (Kehadiran + Keuangan + Akademik) harus tepat 65% (saat ini ${draftWeightSum}%).`);
      return;
    }
    setSavingWeights(true);
    try {
      const res = await apiRequest<{
        weights: KarakterWeightConfig;
        data: KarakterEvaluation[];
        message: string;
      }>('/api/sista/karakter/weights', { method: 'PUT', body: weightDraft });
      setWeights(res.weights);
      setWeightDraft(res.weights);
      setEvaluations(res.data || []);
      notify('success', res.message);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menyimpan bobot.');
    } finally {
      setSavingWeights(false);
    }
  };

  const kelasOptions = useMemo(() => {
    const set = new Set<string>();
    profiles.forEach((p) => p.kelasSaatIni && set.add(p.kelasSaatIni));
    evaluations.forEach((e) => e.kelas && set.add(e.kelas));
    return Array.from(set).sort();
  }, [profiles, evaluations]);

  const kelurahanOptions = useMemo(() => {
    const set = new Set<string>();
    evaluations.forEach((e) => e.kelurahan && set.add(e.kelurahan));
    return Array.from(set).sort();
  }, [evaluations]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return evaluations
      .filter((ev) => {
        if (kelasFilter !== 'ALL' && ev.kelas !== kelasFilter) return false;
        if (kelurahanFilter !== 'ALL' && ev.kelurahan !== kelurahanFilter) return false;
        if (semesterFilter !== 'ALL' && ev.semester !== semesterFilter) return false;
        if (q) {
          const hay = [ev.namaSiswa, ev.userID, ev.nisn, ev.kelas, ev.kelurahan, ev.namaPengisi]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.rangking - b.rangking || b.nilaiKeseluruhan - a.nilaiKeseluruhan);
  }, [evaluations, search, kelasFilter, kelurahanFilter, semesterFilter]);

  const stats = useMemo(() => {
    const count = filtered.length;
    if (count === 0) return { count: 0, avgAspek: 0, avgTotal: 0, countA: 0 };
    const avgAspek =
      Math.round((filtered.reduce((acc, e) => acc + e.nilaiAspek100, 0) / count) * 100) / 100;
    const avgTotal =
      Math.round((filtered.reduce((acc, e) => acc + e.nilaiKeseluruhan, 0) / count) * 100) / 100;
    const countA = filtered.filter((e) => e.nilaiKeseluruhan >= 90).length;
    return { count, avgAspek, avgTotal, countA };
  }, [filtered]);

  const livePreview = useMemo(() => {
    return computeKarakterMetrics({
      aspek: evalForm.aspek,
      skalaMax: evalForm.skalaMax,
      nilaiKehadiran: evalForm.nilaiKehadiran,
      nilaiTabungan: evalForm.nilaiTabungan,
      nilaiKeuangan100: evalForm.nilaiKeuangan100,
      nilaiAkademik: evalForm.nilaiAkademik,
      weights,
    });
  }, [evalForm, weights]);

  const openCreateModal = () => {
    const first = profiles[0];
    const real = first
      ? resolveRealMetricsForStudent(first.userID, first.namaLengkap)
      : { nilaiKehadiran: 0, nilaiTabungan: 0, nilaiKeuangan100: 0, nilaiAkademik: 0 };
    setEvalForm({
      userID: first?.userID || '',
      namaSiswa: first?.namaLengkap || '',
      nisn: first?.nisn || '',
      kelas: first?.kelasSaatIni || '',
      kelurahan: first?.kelurahan || '',
      namaPengisi: '',
      tahunAjaran: '2026/2027',
      semester: 'Ganjil',
      skalaMax: 5,
      status: 'Final',
      aspek: buildDefaultAspek(0),
      nilaiKehadiran: real.nilaiKehadiran ?? 0,
      nilaiTabungan: real.nilaiTabungan ?? 0,
      nilaiKeuangan100: real.nilaiKeuangan100 ?? 0,
      nilaiAkademik: real.nilaiAkademik ?? 0,
      catatanTambahan: '',
    });
    setFormOpen(true);
  };

  const openEditModal = (ev: KarakterEvaluation) => {
    setEvalForm({
      evalID: ev.evalID,
      userID: ev.userID,
      namaSiswa: ev.namaSiswa,
      nisn: ev.nisn,
      kelas: ev.kelas,
      kelurahan: ev.kelurahan,
      namaPengisi: ev.namaPengisi,
      tahunAjaran: ev.tahunAjaran,
      semester: ev.semester,
      skalaMax: ev.skalaMax,
      status: ev.status,
      aspek: { ...buildDefaultAspek(0), ...(ev.aspek || {}) },
      nilaiKehadiran: ev.nilaiKehadiran,
      nilaiTabungan: ev.nilaiTabungan,
      nilaiKeuangan100: ev.nilaiKeuangan100,
      nilaiAkademik: ev.nilaiAkademik,
      catatanTambahan: ev.catatanTambahan,
    });
    setFormOpen(true);
  };

  const handleSelectStudent = (userID: string) => {
    const p = profiles.find((pr) => pr.userID === userID);
    if (!p) return;
    const real = resolveRealMetricsForStudent(p.userID, p.namaLengkap);
    setEvalForm((prev) => ({
      ...prev,
      userID: p.userID,
      namaSiswa: p.namaLengkap,
      nisn: p.nisn,
      kelas: p.kelasSaatIni,
      kelurahan: p.kelurahan,
      nilaiKehadiran: real.nilaiKehadiran ?? 0,
      nilaiTabungan: real.nilaiTabungan ?? 0,
      nilaiKeuangan100: real.nilaiKeuangan100 ?? 0,
      nilaiAkademik: real.nilaiAkademik ?? 0,
    }));
  };

  const handleSaveEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evalForm.userID) {
      notify('error', 'Pilih siswa terlebih dahulu.');
      return;
    }
    setSavingEval(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/sista/karakter', {
        method: 'POST',
        body: evalForm,
      });
      notify('success', res.message);
      setFormOpen(false);
      await loadData();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menyimpan penilaian karakter.');
    } finally {
      setSavingEval(false);
    }
  };

  const handleDeleteEval = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/sista/karakter/${encodeURIComponent(deleteTarget.evalID)}`, {
        method: 'DELETE',
      });
      notify('success', 'Penilaian karakter dihapus.');
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menghapus penilaian.');
    } finally {
      setDeleting(false);
    }
  };

  const handleDownloadTemplateCsv = () => {
    const rows: string[] = [YANG_INI_CSV_HEADERS.join(';')];
    if (profiles.length > 0) {
      const nowIso = new Date().toISOString();
      for (const stu of profiles) {
        const real = resolveRealMetricsForStudent(stu.userID, stu.namaLengkap);
        rows.push(
          [
            nowIso,
            '',
            stu.kelasSaatIni,
            stu.namaLengkap,
            stu.nisn || stu.userID,
            ...KARAKTER_ASPEK_LIST.map(() => '0'),
            real.keterangan || '',
            stu.kelurahan || '',
            'Draft',
            '',
            '',
            '',
            '',
            '',
            '',
            String(real.nilaiKehadiran ?? 0),
            String(real.nilaiTabungan ?? 0),
            String(real.nilaiKeuangan100 ?? 0),
            '',
            '',
            '',
          ].join(';')
        );
      }
    }
    const content = '\uFEFF' + rows.join('\r\n');
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'TEMPLATE_PENILAIAN_KARAKTER_YANG_INI.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = async () => {
    try {
      await downloadAuthorizedFile('/api/sista/karakter/export-csv', 'SISTA_PENILAIAN_KARAKTER.csv');
      notify('success', 'File CSV penilaian karakter berhasil diunduh.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal mengunduh CSV.');
    }
  };

  const handleCsvFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCsvText(String(reader.result || ''));
    reader.readAsText(file, 'utf-8');
  };

  const handleImportCsv = async () => {
    if (!csvText.trim()) {
      notify('error', 'Pilih file CSV terlebih dahulu.');
      return;
    }
    setImporting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/sista/karakter/import-csv', {
        method: 'POST',
        body: { csvText, ...importMeta },
      });
      notify('success', res.message);
      setImportOpen(false);
      setCsvText('');
      await loadData();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal mengimpor CSV.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Penilaian Karakter &amp; Rapor Terpadu (50 Kolom)
          </h2>
          <p className="text-xs text-slate-500">
            35% Aspek Karakter / Non-Akademik (15% + 10% + 5% + 5%) + 65% dari Kehadiran (40%), Keuangan (10%) &amp; Akademik (15%).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Segarkan</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadTemplateCsv}
            className="px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Template CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import CSV</span>
          </button>
          <button
            type="button"
            onClick={() => void handleExportCsv()}
            className="px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-3.5 py-2 rounded-lg bg-[#2b369e] text-white text-xs font-bold hover:bg-indigo-900 inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Penilaian</span>
          </button>
        </div>
      </div>

      {/* Bobot 65% Configurator */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#2b369e]" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Komposisi Bobot Nilai Keseluruhan (35% Aspek + 65% Komponen = 100%)
            </h3>
          </div>
          <span
            className={`text-xs font-bold tabular-nums px-2.5 py-0.5 rounded border ${
              Math.abs(draftWeightSum - 65) <= 0.01
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            Total Bobot 65%: {draftWeightSum}% / 65%
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 items-end text-xs">
          <div className="p-2.5 rounded-lg bg-indigo-50/70 border border-indigo-200">
            <p className="text-[11px] font-bold text-[#2b369e]">Karakter / Non-Akad</p>
            <p className="text-base font-extrabold text-[#2b369e] tabular-nums">35%</p>
            <p className="text-[10px] text-indigo-700">15% + 10% + 5% + 5%</p>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Kehadiran (%)</label>
            <input
              type="number"
              min={0}
              max={65}
              step={1}
              disabled={!isAdmin}
              value={weightDraft.bobotKehadiran}
              onChange={(e) =>
                setWeightDraft({ ...weightDraft, bobotKehadiran: Number(e.target.value) })
              }
              className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono font-bold tabular-nums disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Keuangan (%)</label>
            <input
              type="number"
              min={0}
              max={65}
              step={1}
              disabled={!isAdmin}
              value={weightDraft.bobotKeuangan}
              onChange={(e) =>
                setWeightDraft({ ...weightDraft, bobotKeuangan: Number(e.target.value) })
              }
              className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono font-bold tabular-nums disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Akademik (%)</label>
            <input
              type="number"
              min={0}
              max={65}
              step={1}
              disabled={!isAdmin}
              value={weightDraft.bobotAkademik}
              onChange={(e) =>
                setWeightDraft({ ...weightDraft, bobotAkademik: Number(e.target.value) })
              }
              className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono font-bold tabular-nums disabled:bg-slate-100"
            />
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => void handleSaveWeights()}
              disabled={savingWeights || Math.abs(draftWeightSum - 65) > 0.01}
              className="px-3 py-2.5 rounded-lg bg-[#2b369e] text-white font-bold hover:bg-indigo-900 disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingWeights ? 'Menghitung...' : 'Simpan Bobot'}</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-bold uppercase text-slate-500">Total Penilaian</p>
          <p className="text-xl font-extrabold text-slate-900 tabular-nums mt-1">{stats.count}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-bold uppercase text-slate-500">Rata-rata Aspek (100)</p>
          <p className="text-xl font-extrabold text-slate-900 tabular-nums mt-1">{stats.avgAspek}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-bold uppercase text-slate-500">Rata-rata Nilai Akhir</p>
          <p className="text-xl font-extrabold text-[#2b369e] tabular-nums mt-1">{stats.avgTotal}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-500">Predikat A (≥ 90)</p>
            <p className="text-xl font-extrabold text-emerald-700 tabular-nums mt-1">{stats.countA}</p>
          </div>
          <Award className="w-7 h-7 text-emerald-600/80" />
        </div>
      </div>

      {/* Paket A / B / C Worksheets Recap Strip */}
      {paketRecaps.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-slate-50 border-b border-slate-200">
            <div>
              <h3 className="text-xs font-bold text-slate-900">
                Rekap Nilai Asli Worksheets (PAKET A / B / C — {paketRecaps.length} Siswa)
              </h3>
              <p className="text-[11px] text-slate-500">
                Sumber langsung dari sheet PAKET A, PAKET B, PAKET C, CBT Responses, dan Book1SS Tabungan.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPaketRecap((v) => !v)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-[#2b369e]"
            >
              {showPaketRecap ? 'Sembunyikan Tabel Rekap' : `Lihat Rekap (${paketRecaps.length} Siswa)`}
            </button>
          </div>
          {showPaketRecap && (
            <div className="max-h-72 overflow-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500 sticky top-0">
                  <tr>
                    <th className="py-2 px-3 text-left">Paket / Kelas</th>
                    <th className="py-2 px-3 text-left">Nama Siswa</th>
                    <th className="py-2 px-3 text-right">Ujian</th>
                    <th className="py-2 px-3 text-right">Hadir</th>
                    <th className="py-2 px-3 text-right">Tugas</th>
                    <th className="py-2 px-3 text-right">Non-Aka</th>
                    <th className="py-2 px-3 text-right">Keuangan</th>
                    <th className="py-2 px-3 text-right">Rata-rata</th>
                    <th className="py-2 px-3 text-left">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paketRecaps.map((row, idx) => (
                    <tr key={`${row.paket}-${row.nama}-${idx}`} className="hover:bg-slate-50">
                      <td className="py-2 px-3 text-slate-700 font-semibold whitespace-nowrap">
                        {row.paket} · {row.kelas}
                      </td>
                      <td className="py-2 px-3 font-bold text-slate-900">{row.nama}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{row.nilaiUjian ?? '-'}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{row.nilaiKehadiran ?? '-'}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{row.nilaiTugas ?? '-'}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{row.nilaiNonAkademik ?? '-'}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{row.nilaiKeuangan ?? '-'}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-[#2b369e] tabular-nums">
                        {row.rataRata ?? '-'}
                      </td>
                      <td className="py-2 px-3 text-slate-600">{row.keterangan || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama siswa, ID/NIS, pengisi, kelurahan..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#2b369e]"
          />
        </div>
        <select
          value={kelasFilter}
          onChange={(e) => setKelasFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
        >
          <option value="ALL">Semua Kelas</option>
          {kelasOptions.map((k) => (
            <option key={k} value={k}>
              Kelas {k}
            </option>
          ))}
        </select>
        <select
          value={kelurahanFilter}
          onChange={(e) => setKelurahanFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
        >
          <option value="ALL">Semua Kelurahan</option>
          {kelurahanOptions.map((kel) => (
            <option key={kel} value={kel}>
              Kel. {kel}
            </option>
          ))}
        </select>
        <select
          value={semesterFilter}
          onChange={(e) => setSemesterFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
        >
          <option value="ALL">Semua Semester</option>
          <option value="Ganjil">Ganjil</option>
          <option value="Genap">Genap</option>
        </select>
      </div>

      {/* Evaluations Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
            <tr>
              <th className="py-3 px-3 text-center">Rank</th>
              <th className="py-3 px-3 text-left">Siswa &amp; Kelas</th>
              <th className="py-3 px-3 text-left">Kelurahan</th>
              <th className="py-3 px-3 text-right">Aspek (35%)</th>
              <th className="py-3 px-3 text-right">Aspek (100)</th>
              <th className="py-3 px-3 text-right">Hadir</th>
              <th className="py-3 px-3 text-right">Keu</th>
              <th className="py-3 px-3 text-right">Akad</th>
              <th className="py-3 px-3 text-right">Nilai Akhir</th>
              <th className="py-3 px-3 text-left">Predikat</th>
              <th className="py-3 px-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={11} className="py-10 text-center text-slate-400">
                  Memuat data penilaian karakter...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={11} className="py-10 text-center text-slate-400">
                  Belum ada data penilaian karakter. Klik "Tambah Penilaian" atau "Import CSV".
                </td>
              </tr>
            ) : (
              filtered.map((ev) => {
                const aspek35 =
                  Math.round(
                    (ev.karakterEtika15 +
                      ev.disiplinKemandirian10 +
                      ev.sosialKepemimpinan5 +
                      ev.kreativitasPengembangan5) *
                      100
                  ) / 100;
                return (
                  <tr key={ev.evalID} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-3 text-center">
                      <span className="inline-flex items-center justify-center min-w-[26px] h-6 px-1.5 rounded bg-indigo-50 border border-indigo-200 text-[#2b369e] font-extrabold tabular-nums">
                        #{ev.rangking || '-'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <p className="font-bold text-slate-900">{ev.namaSiswa}</p>
                      <p className="text-[11px] text-slate-500">
                        Kelas {ev.kelas} · {ev.semester} {ev.tahunAjaran}
                      </p>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">{ev.kelurahan || '—'}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {aspek35.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {ev.nilaiAspek100.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {ev.nilaiKehadiran}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {ev.nilaiKeuangan100}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {ev.nilaiAkademik}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-extrabold text-[#2b369e] tabular-nums">
                      {ev.nilaiKeseluruhan.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold border whitespace-nowrap ${
                          ev.nilaiKeseluruhan >= 90
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : ev.nilaiKeseluruhan >= 80
                              ? 'bg-sky-50 border-sky-200 text-sky-700'
                              : ev.nilaiKeseluruhan >= 70
                                ? 'bg-amber-50 border-amber-200 text-amber-800'
                                : 'bg-rose-50 border-rose-200 text-rose-700'
                        }`}
                      >
                        {ev.predikatAkhir}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(ev)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                          title="Edit Penilaian"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(ev)}
                          className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                          title="Hapus"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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

      {/* Add / Edit Evaluation Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={evalForm.evalID ? 'Edit Penilaian Karakter Siswa' : 'Tambah Penilaian Karakter Siswa'}
        subtitle="30 Aspek Karakter / Non-Akademik (35%) + Kehadiran, Keuangan & Akademik (65%)"
        maxWidth="max-w-4xl"
      >
        <form onSubmit={handleSaveEvaluation} className="space-y-4 text-xs">
          {/* Student & Meta */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-600 mb-1">Pilih Siswa *</label>
              <select
                value={evalForm.userID}
                onChange={(e) => handleSelectStudent(e.target.value)}
                required
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="">— Pilih Siswa —</option>
                {profiles.map((p) => (
                  <option key={p.userID} value={p.userID}>
                    {p.namaLengkap} ({p.userID} · Kelas {p.kelasSaatIni})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">Skala Input Aspek</label>
              <select
                value={evalForm.skalaMax}
                onChange={(e) =>
                  setEvalForm({ ...evalForm, skalaMax: Number(e.target.value) as 4 | 5 | 100 })
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value={5}>Skala 1 – 5</option>
                <option value={4}>Skala 1 – 4</option>
                <option value={100}>Skala 0 – 100</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">Kelurahan</label>
              <input
                type="text"
                value={evalForm.kelurahan}
                onChange={(e) => setEvalForm({ ...evalForm, kelurahan: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">Semester &amp; Tahun Ajaran</label>
              <div className="grid grid-cols-2 gap-1.5">
                <select
                  value={evalForm.semester}
                  onChange={(e) =>
                    setEvalForm({ ...evalForm, semester: e.target.value as 'Ganjil' | 'Genap' })
                  }
                  className="px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </select>
                <input
                  type="text"
                  value={evalForm.tahunAjaran}
                  onChange={(e) => setEvalForm({ ...evalForm, tahunAjaran: e.target.value })}
                  className="px-2.5 py-2 border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">Status &amp; Pengisi</label>
              <div className="grid grid-cols-2 gap-1.5">
                <select
                  value={evalForm.status}
                  onChange={(e) =>
                    setEvalForm({ ...evalForm, status: e.target.value as 'Final' | 'Draft' })
                  }
                  className="px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Final">Final</option>
                  <option value="Draft">Draft</option>
                </select>
                <input
                  type="text"
                  placeholder="Pengisi"
                  value={evalForm.namaPengisi}
                  onChange={(e) => setEvalForm({ ...evalForm, namaPengisi: e.target.value })}
                  className="px-2.5 py-2 border border-slate-200 rounded-lg"
                />
              </div>
            </div>
          </div>

          {/* 30 Aspek grouped by 4 weighted domains */}
          <div className="space-y-3 border border-slate-200 rounded-xl p-3.5 bg-slate-50/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold text-slate-800">30 Aspek Karakter (Total Bobot 35%)</p>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-500">Isi cepat semua aspek:</span>
                {[3, 4, 5].map((preset) => {
                  const val = evalForm.skalaMax === 100 ? preset * 20 : Math.min(preset, evalForm.skalaMax);
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setEvalForm({ ...evalForm, aspek: buildDefaultAspek(val) })}
                      className="px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 font-semibold tabular-nums"
                    >
                      {val}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {GROUP_ORDER.map((grpKey) => {
                const meta = KARAKTER_GROUP_META[grpKey];
                const items = KARAKTER_ASPEK_LIST.filter((a) => a.group === grpKey);
                return (
                  <div key={grpKey} className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                      <span className="font-bold text-slate-800">{meta.title}</span>
                      <span className="px-2 py-0.5 rounded bg-indigo-50 text-[#2b369e] font-bold text-[11px]">
                        Bobot {meta.weightPct}%
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {items.map((aspek) => (
                        <label key={aspek.key} className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-700 truncate">{aspek.label}</span>
                          <input
                            type="number"
                            min={0}
                            max={evalForm.skalaMax}
                            step="any"
                            value={evalForm.aspek[aspek.key] ?? 0}
                            onChange={(e) =>
                              setEvalForm({
                                ...evalForm,
                                aspek: { ...evalForm.aspek, [aspek.key]: Number(e.target.value) },
                              })
                            }
                            className="w-16 px-2 py-1 border border-slate-200 rounded text-right font-mono tabular-nums"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 65% Components */}
          <div className="border border-slate-200 rounded-xl p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold text-slate-800">Komponen 65% (Skala 0 – 100)</p>
              {evalForm.userID && (
                <button
                  type="button"
                  onClick={() => {
                    const real = resolveRealMetricsForStudent(evalForm.userID, evalForm.namaSiswa);
                    setEvalForm((prev) => ({
                      ...prev,
                      nilaiKehadiran: real.nilaiKehadiran ?? prev.nilaiKehadiran,
                      nilaiTabungan: real.nilaiTabungan ?? prev.nilaiTabungan,
                      nilaiKeuangan100: real.nilaiKeuangan100 ?? prev.nilaiKeuangan100,
                      nilaiAkademik: real.nilaiAkademik ?? prev.nilaiAkademik,
                    }));
                  }}
                  className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-[#2b369e] text-[11px] font-bold hover:bg-indigo-100 inline-flex items-center gap-1"
                >
                  <Sparkles className="w-3 h-3" /> Isi Otomatis Nilai Nyata (Worksheets/Tabungan/CBT)
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Nilai Kehadiran ({weights.bobotKehadiran}%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  value={evalForm.nilaiKehadiran}
                  onChange={(e) => setEvalForm({ ...evalForm, nilaiKehadiran: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Nilai Tabungan</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  value={evalForm.nilaiTabungan}
                  onChange={(e) => setEvalForm({ ...evalForm, nilaiTabungan: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Nilai Keuangan ({weights.bobotKeuangan}%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  value={evalForm.nilaiKeuangan100}
                  onChange={(e) => setEvalForm({ ...evalForm, nilaiKeuangan100: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono tabular-nums"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-slate-600">
                    Akademik ({weights.bobotAkademik}%)
                  </label>
                  {evalForm.userID && studentCbtAverages[evalForm.userID] !== undefined && (
                    <button
                      type="button"
                      onClick={() =>
                        setEvalForm({ ...evalForm, nilaiAkademik: studentCbtAverages[evalForm.userID] })
                      }
                      className="text-[10px] font-bold text-[#2b369e] hover:underline inline-flex items-center gap-0.5"
                      title="Ambil dari rata-rata ujian CBT siswa"
                    >
                      <Sparkles className="w-2.5 h-2.5" />
                      CBT: {studentCbtAverages[evalForm.userID]}
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  value={evalForm.nilaiAkademik}
                  onChange={(e) => setEvalForm({ ...evalForm, nilaiAkademik: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Catatan Tambahan</label>
              <input
                type="text"
                value={evalForm.catatanTambahan}
                onChange={(e) => setEvalForm({ ...evalForm, catatanTambahan: e.target.value })}
                placeholder="Catatan pembinaan karakter atau prestasi siswa..."
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          {/* Live Calculation Preview */}
          <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3.5 grid grid-cols-2 sm:grid-cols-5 gap-3 items-center">
            <div>
              <p className="text-[10px] font-bold uppercase text-indigo-700">Skor Mentah</p>
              <p className="text-sm font-extrabold text-slate-900 tabular-nums">
                {livePreview.skorMentahAspek}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-indigo-700">Nilai Aspek (100)</p>
              <p className="text-sm font-extrabold text-slate-900 tabular-nums">
                {livePreview.nilaiAspek100}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-indigo-700">Kontribusi 35%</p>
              <p className="text-sm font-extrabold text-slate-900 tabular-nums">
                {(
                  livePreview.karakterEtika15 +
                  livePreview.disiplinKemandirian10 +
                  livePreview.sosialKepemimpinan5 +
                  livePreview.kreativitasPengembangan5
                ).toFixed(2)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-indigo-700">Nilai Keseluruhan</p>
              <p className="text-lg font-extrabold text-[#2b369e] tabular-nums">
                {livePreview.nilaiKeseluruhan.toFixed(2)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-indigo-700">Predikat Akhir</p>
              <p className="text-xs font-extrabold text-slate-900">{livePreview.predikatAkhir}</p>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 font-semibold text-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingEval}
              className="px-4 py-2 rounded-lg bg-[#2b369e] text-white font-bold hover:bg-indigo-900 disabled:opacity-60"
            >
              {savingEval ? 'Menyimpan...' : 'Simpan & Hitung Peringkat'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Import CSV Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import Penilaian Karakter dari CSV (Format YANG_INI)"
        subtitle="Mendukung pemisah titik koma (;) atau koma (,) dengan 30 kolom aspek + komponen nilai"
        maxWidth="max-w-lg"
      >
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block font-bold text-slate-600 mb-1">Tahun Ajaran</label>
              <input
                type="text"
                value={importMeta.tahunAjaran}
                onChange={(e) => setImportMeta({ ...importMeta, tahunAjaran: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">Semester</label>
              <select
                value={importMeta.semester}
                onChange={(e) =>
                  setImportMeta({ ...importMeta, semester: e.target.value as 'Ganjil' | 'Genap' })
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">Skala Default</label>
              <select
                value={importMeta.skalaMax}
                onChange={(e) =>
                  setImportMeta({ ...importMeta, skalaMax: Number(e.target.value) as 4 | 5 | 100 })
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value={5}>1 – 5</option>
                <option value={4}>1 – 4</option>
                <option value={100}>0 – 100</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-600 mb-1.5">Pilih File CSV</label>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvFileChange}
              className="w-full text-xs file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:text-[#2b369e] file:font-bold"
            />
          </div>

          {csvText && (
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-mono text-slate-600">
              File siap diimpor ({csvText.split(/\r?\n/).filter((l) => l.trim()).length - 1} baris data terdeteksi).
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setImportOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 font-semibold text-slate-700"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => void handleImportCsv()}
              disabled={importing || !csvText.trim()}
              className="px-4 py-2 rounded-lg bg-[#2b369e] text-white font-bold hover:bg-indigo-900 disabled:opacity-50"
            >
              {importing ? 'Mengimpor...' : 'Proses Import CSV'}
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Penilaian Karakter?"
        message={`Data penilaian untuk "${deleteTarget?.namaSiswa}" akan dihapus dan peringkat kelas akan dihitung ulang.`}
        danger
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDeleteEval()}
      />
    </div>
  );
};
