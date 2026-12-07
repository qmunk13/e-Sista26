import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import type { AppConfig, Exam, MasterData, SafeUser, UserRole } from '../../../types/sistaku.ts';
import { useStore } from '../../../store.ts';
import KartuUjianBatchPanel from '../../cbt/KartuUjianBatchPanel.tsx';
import { apiRequest, formatDateId } from '../api.ts';
import { ConfirmModal, Modal, StatusLabel } from '../SharedUI.tsx';

type NotifyFn = (type: 'success' | 'error' | 'info', text: string) => void;

/* ============================================================================
   1. MONITOR UJIAN REAL-TIME
   ============================================================================ */
interface MonitorResponseRow {
  responseID?: string;
  userID: string;
  nama: string;
  kelas: string;
  examID?: string;
  subject: string;
  status: string;
  score: number;
  violationCount: number;
  violDetail?: string;
  startTime: string;
  submitTime: string;
}

interface MonitorBuckets {
  belumLogin: MonitorResponseRow[];
  sudahLogin: MonitorResponseRow[];
  mengerjakan: MonitorResponseRow[];
  selesai: MonitorResponseRow[];
  curang: MonitorResponseRow[];
}

export const MonitorPage: React.FC<{ notify: NotifyFn }> = ({ notify }) => {
  const [exams, setExams] = useState<Exam[]>([]);
  const [examId, setExamId] = useState('');
  const [filterKelas, setFilterKelas] = useState('');
  const [filterMapel, setFilterMapel] = useState('');
  const [search, setSearch] = useState('');
  const [responses, setResponses] = useState<MonitorResponseRow[]>([]);
  const [buckets, setBuckets] = useState<MonitorBuckets>({
    belumLogin: [],
    sudahLogin: [],
    mengerjakan: [],
    selesai: [],
    curang: [],
  });
  const [dropdownKelas, setDropdownKelas] = useState<string[]>([]);
  const [dropdownMapel, setDropdownMapel] = useState<string[]>([]);
  const [tab, setTab] = useState<'ALL' | 'BELUM_LOGIN' | 'SUDAH_LOGIN' | 'In Progress' | 'Completed' | 'Curang'>('ALL');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [monitorPage, setMonitorPage] = useState(1);
  const [monitorPageSize, setMonitorPageSize] = useState(25);

  const loadMonitor = async (
    targetExamId = examId,
    kelas = filterKelas,
    mapel = filterMapel
  ) => {
    try {
      const params = new URLSearchParams();
      if (targetExamId) params.set('examId', targetExamId);
      if (kelas) params.set('kelas', kelas);
      if (mapel) params.set('mapel', mapel);
      const q = params.toString() ? `?${params.toString()}` : '';
      const res = await apiRequest<{
        responses: MonitorResponseRow[];
        buckets?: MonitorBuckets;
        meta?: { dropdownKelas: string[]; dropdownMapel: string[] };
      }>(`/api/monitor${q}`);
      setResponses(res.responses || []);
      if (res.buckets) setBuckets(res.buckets);
      if (res.meta) {
        setDropdownKelas(res.meta.dropdownKelas || []);
        setDropdownMapel(res.meta.dropdownMapel || []);
      }
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal memuat monitor.');
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const res = await apiRequest<{ data: Exam[] }>('/api/exams');
        setExams(res.data);
        await loadMonitor('', '', '');
      } catch {
        // ignore
      }
    })();
  }, []);

  useEffect(() => {
    if (!autoRefresh) return;
    const t = setInterval(() => void loadMonitor(examId, filterKelas, filterMapel), 10000);
    return () => clearInterval(t);
  }, [autoRefresh, examId, filterKelas, filterMapel]);

  const handleBulkAction = async (action: 'unlock' | 'reset') => {
    if (selectedIds.length === 0) return;
    try {
      const res = await apiRequest<{ message: string }>('/api/monitor/bulk-action', {
        method: 'POST',
        body: { action, responseIds: selectedIds },
      });
      notify('success', res.message);
      setSelectedIds([]);
      await loadMonitor(examId, filterKelas, filterMapel);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Aksi massal gagal.');
    }
  };

  const handleQuickUnlock = async (responseId: string) => {
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/results/${encodeURIComponent(responseId)}/unlock`,
        { method: 'POST' }
      );
      notify('success', res.message);
      await loadMonitor(examId, filterKelas, filterMapel);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal membuka kunci.');
    }
  };

  const handleQuickReset = async (responseId: string) => {
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/results/${encodeURIComponent(responseId)}`,
        { method: 'DELETE' }
      );
      notify('success', res.message);
      await loadMonitor(examId, filterKelas, filterMapel);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal mereset peserta.');
    }
  };

  const activeList: MonitorResponseRow[] = (() => {
    switch (tab) {
      case 'BELUM_LOGIN':
        return buckets.belumLogin;
      case 'SUDAH_LOGIN':
        return buckets.sudahLogin;
      case 'In Progress':
        return buckets.mengerjakan;
      case 'Completed':
        return buckets.selesai;
      case 'Curang':
        return buckets.curang;
      default:
        return responses;
    }
  })();

  const filtered = useMemo(() => {
    if (!search.trim()) return activeList;
    const s = String(search ?? '').toLowerCase();
    return activeList.filter(
      (r) =>
        String(r.nama ?? '').toLowerCase().includes(s) ||
        String(r.userID ?? '').toLowerCase().includes(s) ||
        String(r.kelas ?? '').toLowerCase().includes(s)
    );
  }, [activeList, search]);

  useEffect(() => {
    setMonitorPage(1);
  }, [tab, examId, filterKelas, filterMapel, search, monitorPageSize]);

  const effectiveMonitorSize = monitorPageSize > 0 ? monitorPageSize : Math.max(1, filtered.length);
  const monitorTotalPages = Math.max(1, Math.ceil(filtered.length / effectiveMonitorSize));
  const currentMonitorPage = Math.min(monitorPage, monitorTotalPages);
  const paginatedMonitor = useMemo(() => {
    if (monitorPageSize <= 0) return filtered;
    const start = (currentMonitorPage - 1) * effectiveMonitorSize;
    return filtered.slice(start, start + effectiveMonitorSize);
  }, [filtered, monitorPageSize, currentMonitorPage, effectiveMonitorSize]);

  const selectableIds = filtered.map((r) => r.responseID).filter((id): id is string => Boolean(id));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Monitor Ujian Real-time (5 Status)</h2>
          <p className="text-xs text-slate-500">
            Pantau peserta Belum Login, Standby Online, Sedang Mengerjakan, Selesai, dan Akun Terkunci (Curang).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 bg-white border border-slate-200 px-3 py-2 rounded-lg cursor-pointer">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="rounded text-[#2b369e]"
            />
            <span>Auto-refresh 10d</span>
          </label>
          <button
            type="button"
            onClick={() => void loadMonitor(examId, filterKelas, filterMapel)}
            className="px-3 py-2 rounded-lg bg-[#2b369e] text-white text-xs font-bold flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Muat Ulang
          </button>
        </div>
      </div>

      {/* 5-Bucket Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { id: 'ALL', label: 'Semua Respon', count: responses.length, cls: 'text-slate-900' },
          { id: 'BELUM_LOGIN', label: 'Belum Login', count: buckets.belumLogin.length, cls: 'text-slate-600' },
          { id: 'SUDAH_LOGIN', label: 'Standby Login', count: buckets.sudahLogin.length, cls: 'text-sky-700' },
          { id: 'In Progress', label: 'Mengerjakan', count: buckets.mengerjakan.length, cls: 'text-amber-700' },
          { id: 'Completed', label: 'Selesai', count: buckets.selesai.length, cls: 'text-emerald-700' },
          { id: 'Curang', label: 'Curang / Blokir', count: buckets.curang.length, cls: 'text-rose-700' },
        ].map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={() => {
              setTab(card.id as typeof tab);
              setSelectedIds([]);
            }}
            className={`text-left rounded-xl p-3.5 border transition ${
              tab === card.id
                ? 'bg-indigo-50/70 border-[#2b369e] ring-1 ring-[#2b369e]'
                : 'bg-white border-slate-200 hover:border-slate-300'
            }`}
          >
            <p className="text-[11px] font-bold uppercase text-slate-500 truncate">{card.label}</p>
            <p className={`text-xl font-extrabold tabular-nums mt-1 ${card.cls}`}>{card.count}</p>
          </button>
        ))}
      </div>

      {/* Filters Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 bg-white border border-slate-200 rounded-xl p-3">
        <div className="lg:col-span-4">
          <select
            value={examId}
            onChange={(e) => {
              setExamId(e.target.value);
              void loadMonitor(e.target.value, filterKelas, filterMapel);
            }}
            className="w-full px-3 py-2 text-xs font-semibold border border-slate-200 rounded-lg bg-white"
          >
            <option value="">Semua Sesi Ujian</option>
            {exams.map((ex) => (
              <option key={ex.examID} value={ex.examID}>
                {ex.subject} · Kelas {ex.class}
              </option>
            ))}
          </select>
        </div>
        <div className="lg:col-span-3">
          <select
            value={filterMapel}
            onChange={(e) => {
              setFilterMapel(e.target.value);
              void loadMonitor(examId, filterKelas, e.target.value);
            }}
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
          >
            <option value="">Semua Mapel</option>
            {dropdownMapel.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <div className="lg:col-span-2">
          <select
            value={filterKelas}
            onChange={(e) => {
              setFilterKelas(e.target.value);
              void loadMonitor(examId, e.target.value, filterMapel);
            }}
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
          >
            <option value="">Semua Kelas</option>
            {dropdownKelas.map((k) => (
              <option key={k} value={k}>
                Kelas {k}
              </option>
            ))}
          </select>
        </div>
        <div className="lg:col-span-3 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari siswa atau ID..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-indigo-50 border border-indigo-200 rounded-xl px-4 py-2.5 text-xs">
          <span className="font-bold text-[#2b369e]">{selectedIds.length} peserta dipilih</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void handleBulkAction('unlock')}
              className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold flex items-center gap-1"
            >
              <Unlock className="w-3.5 h-3.5" /> Buka Kunci Massal
            </button>
            <button
              type="button"
              onClick={() => void handleBulkAction('reset')}
              className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Massal
            </button>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-600 tabular-nums">
            Total {filtered.length.toLocaleString('id-ID')} peserta tampil
          </span>
          <select
            value={monitorPageSize}
            onChange={(e) => setMonitorPageSize(Number(e.target.value))}
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white font-semibold"
          >
            <option value={25}>25 per halaman</option>
            <option value={50}>50 per halaman</option>
            <option value={100}>100 per halaman</option>
            <option value={0}>Semua</option>
          </select>
        </div>

        {/* Mobile Cards */}
        <div className="md:hidden divide-y divide-slate-100">
          {paginatedMonitor.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Tidak ada peserta pada kategori status ini.
            </div>
          ) : (
            paginatedMonitor.map((r, idx) => {
              const rowKey = r.responseID || `${r.userID}-${idx}`;
              const checked = Boolean(r.responseID && selectedIds.includes(r.responseID));
              return (
                <div key={rowKey} className="p-3.5 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      {r.responseID && (
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              checked
                                ? prev.filter((id) => id !== r.responseID)
                                : [...prev, r.responseID!]
                            )
                          }
                          className="mt-1 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">{r.nama}</p>
                        <p className="font-mono text-[11px] text-slate-500 truncate">
                          {r.userID} · Kelas {r.kelas} · {r.subject}
                        </p>
                      </div>
                    </div>
                    <StatusLabel status={r.status} />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-600 pt-1">
                    <span className="tabular-nums">
                      Pelanggaran: <strong className="text-rose-700">{r.violationCount}</strong>
                      {r.responseID ? ` · Nilai: ${r.score}` : ''}
                    </span>
                    {r.responseID && (
                      <div className="flex items-center gap-1.5">
                        {r.status === 'Curang' && (
                          <button
                            type="button"
                            onClick={() => void handleQuickUnlock(r.responseID!)}
                            className="min-h-[36px] px-2.5 py-1 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 font-bold"
                          >
                            Buka Kunci
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleQuickReset(r.responseID!)}
                          className="min-h-[36px] px-2.5 py-1 rounded-lg border border-rose-200 text-rose-700 font-bold"
                        >
                          Reset
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-3 px-4 w-10">
                  <input
                    type="checkbox"
                    disabled={selectableIds.length === 0}
                    checked={selectableIds.length > 0 && selectedIds.length === selectableIds.length}
                    onChange={(e) => setSelectedIds(e.target.checked ? selectableIds : [])}
                  />
                </th>
                <th className="py-3 px-4 text-left">Siswa</th>
                <th className="py-3 px-4 text-left">Ujian / Mapel</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Pelanggaran</th>
                <th className="py-3 px-4 text-right">Mulai</th>
                <th className="py-3 px-4 text-right">Nilai</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedMonitor.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-xs text-slate-400">
                    Tidak ada peserta pada kategori status ini.
                  </td>
                </tr>
              ) : (
                paginatedMonitor.map((r, idx) => {
                  const rowKey = r.responseID || `${r.userID}-${idx}`;
                  const checked = Boolean(r.responseID && selectedIds.includes(r.responseID));
                  return (
                    <tr key={rowKey} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4">
                        {r.responseID ? (
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedIds((prev) =>
                                checked
                                  ? prev.filter((id) => id !== r.responseID)
                                  : [...prev, r.responseID!]
                              )
                            }
                          />
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4">
                        <p className="font-bold text-slate-900 text-xs">{r.nama}</p>
                        <p className="font-mono text-[11px] text-slate-400">
                          {r.userID} · Kelas {r.kelas}
                        </p>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-700">{r.subject}</td>
                      <td className="py-2.5 px-4 text-center">
                        <StatusLabel status={r.status} />
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <span className="font-mono text-xs font-bold tabular-nums text-rose-700">
                          {r.violationCount}
                        </span>
                        {r.violDetail && (
                          <p
                            className="text-[10px] text-rose-600 max-w-[180px] truncate mx-auto"
                            title={r.violDetail}
                          >
                            {r.violDetail}
                          </p>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right text-xs text-slate-500 tabular-nums">
                        {r.startTime && r.startTime !== '-' ? formatDateId(r.startTime, true) : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs font-bold tabular-nums text-slate-900">
                        {r.responseID ? r.score : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {r.responseID ? (
                          <div className="inline-flex gap-1">
                            {r.status === 'Curang' && (
                              <button
                                type="button"
                                onClick={() => void handleQuickUnlock(r.responseID!)}
                                className="p-1.5 rounded border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                                title="Buka Blokir"
                              >
                                <Unlock className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleQuickReset(r.responseID!)}
                              className="p-1.5 rounded border border-rose-200 text-rose-600 hover:bg-rose-50"
                              title="Reset Sesi"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">Standby</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {monitorPageSize > 0 && filtered.length > monitorPageSize && (
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
            <span className="tabular-nums">
              Menampilkan {(currentMonitorPage - 1) * effectiveMonitorSize + 1}–
              {Math.min(currentMonitorPage * effectiveMonitorSize, filtered.length)} dari {filtered.length} peserta
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentMonitorPage <= 1}
                onClick={() => setMonitorPage((p) => Math.max(1, p - 1))}
                className="min-h-[36px] p-1.5 rounded border border-slate-200 bg-white disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 font-mono font-semibold tabular-nums">
                {currentMonitorPage} / {monitorTotalPages}
              </span>
              <button
                type="button"
                disabled={currentMonitorPage >= monitorTotalPages}
                onClick={() => setMonitorPage((p) => Math.min(monitorTotalPages, p + 1))}
                className="min-h-[36px] p-1.5 rounded border border-slate-200 bg-white disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   2. MANAJEMEN USER (SISWA / GURU / ADMIN + EXCEL IMPORT)
   ============================================================================ */
export const UsersPage: React.FC<{ notify: NotifyFn }> = ({ notify }) => {
  const [users, setUsers] = useState<SafeUser[]>([]);
  const [master, setMaster] = useState<MasterData>({ listKelas: [], listMapel: [] });
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const [classFilter, setClassFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SafeUser | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SafeUser | null>(null);
  const [pageSize, setPageSize] = useState(25);
  const [page, setPage] = useState(1);

  const [form, setForm] = useState({
    userID: '',
    nama: '',
    password: '',
    role: 'Siswa' as UserRole,
    class: '',
    isActive: true,
  });
  const [guruRules, setGuruRules] = useState<Array<{ mapel: string; kelas: string }>>([]);

  const loadData = async () => {
    try {
      const [uRes, mRes] = await Promise.all([
        apiRequest<{ data: SafeUser[] }>('/api/users'),
        apiRequest<{ data: MasterData }>('/api/master-data'),
      ]);
      setUsers(uRes.data);
      setMaster(mRes.data);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal memuat pengguna.');
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const parseGuruRules = (raw: string) => {
    const parsed = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((pair) => {
        const [m, k] = pair.split(':').map((x) => x.trim());
        return { mapel: m || '', kelas: k || '' };
      })
      .filter((r) => r.mapel || r.kelas);
    return parsed.length > 0
      ? parsed
      : [{ mapel: master.listMapel[0] || '', kelas: master.listKelas[0] || '' }];
  };

  const openCreate = () => {
    setEditing(null);
    setForm({
      userID: '',
      nama: '',
      password: '',
      role: 'Siswa',
      class: master.listKelas[0] || '',
      isActive: true,
    });
    setGuruRules([{ mapel: master.listMapel[0] || '', kelas: master.listKelas[0] || '' }]);
    setModalOpen(true);
  };

  const openEdit = (u: SafeUser) => {
    setEditing(u);
    setForm({
      userID: u.userID,
      nama: u.nama,
      password: '',
      role: u.role,
      class: u.class,
      isActive: u.isActive,
    });
    setGuruRules(u.role === 'Guru' ? parseGuruRules(u.class) : []);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedClass =
      form.role === 'Guru'
        ? guruRules
            .filter((r) => r.mapel.trim() && r.kelas.trim())
            .map((r) => `${r.mapel.trim()}:${r.kelas.trim()}`)
            .join(', ') || form.class
        : form.role === 'Admin'
          ? '-'
          : form.class;
    const payload = { ...form, class: resolvedClass };

    try {
      if (editing) {
        await apiRequest(`/api/users/${encodeURIComponent(editing.userID)}`, {
          method: 'PUT',
          body: payload,
        });
        notify('success', 'Data pengguna diperbarui.');
      } else {
        await apiRequest('/api/users', { method: 'POST', body: payload });
        notify('success', 'Pengguna baru ditambahkan.');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menyimpan pengguna.');
    }
  };

  const handleToggleStatus = async (u: SafeUser) => {
    try {
      await apiRequest(`/api/users/${encodeURIComponent(u.userID)}`, {
        method: 'PUT',
        body: { isActive: !u.isActive },
      });
      notify('success', `${u.nama} kini ${!u.isActive ? 'Aktif' : 'Non-Aktif'}.`);
      await loadData();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal mengubah status.');
    }
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]], {
        defval: '',
        raw: false,
      });
      const mapped = rows.map((r) => {
        const role = (String(r.Role || 'Siswa').trim() as UserRole) || 'Siswa';
        const rawMapel = String(r.Mapel || '').trim();
        const rawKelas = String(r.Class || r.Kelas || '').trim();
        const combinedClass =
          role === 'Guru' && rawMapel && rawKelas && !rawKelas.includes(':')
            ? `${rawMapel}:${rawKelas}`
            : rawKelas;
        return {
          userID: String(r.UserID || r.ID || r['ID (Opsional)'] || r.NISN || '').trim(),
          nama: String(r.Nama || r.Username || '').trim(),
          password: String(r.Password || '123456').trim(),
          role,
          class: combinedClass,
        };
      });
      const res = await apiRequest<{ message: string }>('/api/users/import-bulk', {
        method: 'POST',
        body: { users: mapped },
      });
      notify('success', res.message);
      await loadData();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal impor Excel user.');
    }
  };

  const downloadTemplate = () => {
    const defaultKelas = master.listKelas[0] || '7';
    const defaultMapel = master.listMapel[0] || 'Matematika';
    const sample = [
      { UserID: '', Username: '', Password: '', Role: 'Siswa', Mapel: '', Kelas: defaultKelas },
      { UserID: '', Username: '', Password: '', Role: 'Guru', Mapel: defaultMapel, Kelas: defaultKelas },
    ];
    const ws = XLSX.utils.json_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Users');
    XLSX.writeFile(wb, 'Template_Import_Users_V2.xlsx');
  };

  const filtered = users.filter((u) => {
    const q = String(search ?? '').toLowerCase();
    const matchSearch =
      String(u.nama ?? '').toLowerCase().includes(q) ||
      String(u.userID ?? '').toLowerCase().includes(q) ||
      String(u.class ?? '').toLowerCase().includes(q);
    const matchRole = roleFilter === 'ALL' || u.role === roleFilter;
    const matchClass = classFilter === 'ALL' || u.class === classFilter;
    return matchSearch && matchRole && matchClass;
  });

  const effectiveSize = pageSize === 0 ? Math.max(1, filtered.length) : pageSize;
  const totalPages = Math.max(1, Math.ceil(filtered.length / effectiveSize));
  const currentPage = Math.min(page, totalPages);
  const paginated =
    pageSize === 0
      ? filtered
      : filtered.slice((currentPage - 1) * effectiveSize, currentPage * effectiveSize);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Manajemen User &amp; Siswa</h2>
          <p className="text-xs text-slate-500">
            Total {users.length} akun terdaftar ({users.filter((u) => u.role === 'Siswa').length} Siswa).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={downloadTemplate}
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Template V2
          </button>
          <label className="px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Impor Excel
            <input type="file" accept=".xlsx,.xls" className="hidden" onChange={handleImportExcel} />
          </label>
          <button
            type="button"
            onClick={openCreate}
            className="px-3.5 py-2 rounded-lg bg-[#2b369e] text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Tambah User
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 bg-white border border-slate-200 rounded-xl p-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nama, UserID, atau kelas..."
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value as 'ALL' | UserRole);
            setPage(1);
          }}
          className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
        >
          <option value="ALL">Semua Role</option>
          <option value="Siswa">Siswa</option>
          <option value="Guru">Guru</option>
          <option value="Admin">Admin</option>
        </select>
        <select
          value={classFilter}
          onChange={(e) => {
            setClassFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
        >
          <option value="ALL">Semua Kelas</option>
          {master.listKelas.map((c) => (
            <option key={c} value={c}>
              Kelas {c}
            </option>
          ))}
        </select>
        <select
          value={pageSize}
          onChange={(e) => {
            setPageSize(Number(e.target.value));
            setPage(1);
          }}
          className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white font-semibold"
        >
          <option value={10}>10 baris</option>
          <option value={25}>25 baris</option>
          <option value={50}>50 baris</option>
          <option value={100}>100 baris</option>
          <option value={0}>Semua</option>
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {/* Mobile card list (HP 360px-430px) */}
        <div className="md:hidden divide-y divide-slate-100">
          {paginated.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              Tidak ada akun user sesuai filter.
            </div>
          ) : (
            paginated.map((u) => (
              <div key={`mob-${u.userID}`} className="p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">{u.nama}</p>
                    <p className="text-xs font-mono text-slate-500">ID: {u.userID}</p>
                  </div>
                  <StatusLabel status={u.isActive ? 'Aktif' : 'Non-Aktif'} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <span className="font-semibold text-slate-700">{u.role}</span>
                  <span className="truncate max-w-[200px] text-slate-500">{u.class || '—'}</span>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleToggleStatus(u)}
                    className={`min-h-[44px] px-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                      u.isActive
                        ? 'border-amber-200 text-amber-700 hover:bg-amber-50'
                        : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{u.isActive ? 'Nonaktif' : 'Aktifkan'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(u)}
                    className="min-h-[44px] px-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(u)}
                    className="min-h-[44px] px-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-3 px-4 text-left">User ID</th>
                <th className="py-3 px-4 text-left">Nama</th>
                <th className="py-3 px-4 text-left">Role</th>
                <th className="py-3 px-4 text-left">Kelas / Penugasan</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.map((u) => (
                <tr key={u.userID} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-mono text-xs text-slate-700">{u.userID}</td>
                  <td className="py-2.5 px-4 text-xs font-bold text-slate-900">{u.nama}</td>
                  <td className="py-2.5 px-4 text-xs text-slate-600">{u.role}</td>
                  <td className="py-2.5 px-4 text-xs text-slate-600 max-w-xs truncate">
                    {u.class || '—'}
                  </td>
                  <td className="py-2.5 px-4 text-center">
                    <StatusLabel status={u.isActive ? 'Aktif' : 'Non-Aktif'} />
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <div className="inline-flex gap-1">
                      <button
                        type="button"
                        onClick={() => void handleToggleStatus(u)}
                        className={`p-1.5 rounded border ${
                          u.isActive
                            ? 'border-amber-200 text-amber-700 hover:bg-amber-50'
                            : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                        }`}
                        title={u.isActive ? 'Non-aktifkan Akun' : 'Aktifkan Akun'}
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(u)}
                        className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50"
                        title="Edit User"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(u)}
                        className="p-1.5 rounded border border-rose-200 text-rose-600 hover:bg-rose-50"
                        title="Hapus User"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {pageSize > 0 && filtered.length > pageSize && (
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span className="tabular-nums">
              Menampilkan {(currentPage - 1) * effectiveSize + 1}–
              {Math.min(currentPage * effectiveSize, filtered.length)} dari {filtered.length} akun
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded border border-slate-200 bg-white disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2 font-mono font-semibold tabular-nums">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded border border-slate-200 bg-white disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit User (${editing.userID})` : 'Tambah User Baru'}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          {!editing && (
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">User ID / NISN</label>
              <input
                type="text"
                required
                value={form.userID}
                onChange={(e) => setForm({ ...form, userID: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
          )}
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Nama Lengkap</label>
            <input
              type="text"
              required
              value={form.nama}
              onChange={(e) => setForm({ ...form, nama: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              {editing ? 'Password Baru (Kosongkan jika tidak diubah)' : 'Password'}
            </label>
            <input
              type="text"
              required={!editing}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Role</label>
              <select
                value={form.role}
                onChange={(e) => {
                  const r = e.target.value as UserRole;
                  setForm({ ...form, role: r });
                  if (r === 'Guru' && guruRules.length === 0) {
                    setGuruRules([{ mapel: master.listMapel[0] || '', kelas: master.listKelas[0] || '' }]);
                  }
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Siswa">Siswa</option>
                <option value="Guru">Guru</option>
                <option value="Admin">Admin</option>
              </select>
            </div>
            {form.role === 'Siswa' && (
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Kelas</label>
                {master.listKelas.length > 0 ? (
                  <select
                    value={form.class}
                    onChange={(e) => setForm({ ...form, class: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {!master.listKelas.includes(form.class) && form.class && (
                      <option value={form.class}>{form.class}</option>
                    )}
                    {master.listKelas.map((k) => (
                      <option key={k} value={k}>
                        Kelas {k}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={form.class}
                    onChange={(e) => setForm({ ...form, class: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                )}
              </div>
            )}
          </div>

          {form.role === 'Guru' && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">
                  Penugasan Mapel &amp; Kelas Guru
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setGuruRules((prev) => [
                      ...prev,
                      { mapel: master.listMapel[0] || '', kelas: master.listKelas[0] || '' },
                    ])
                  }
                  className="text-xs font-bold text-[#2b369e] hover:underline"
                >
                  + Tambah Tugas
                </button>
              </div>
              {guruRules.map((rule, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  {master.listMapel.length > 0 ? (
                    <select
                      value={rule.mapel}
                      onChange={(e) =>
                        setGuruRules((p) =>
                          p.map((x, i) => (i === idx ? { ...x, mapel: e.target.value } : x))
                        )
                      }
                      className="col-span-6 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                    >
                      {!master.listMapel.includes(rule.mapel) && rule.mapel && (
                        <option value={rule.mapel}>{rule.mapel}</option>
                      )}
                      {master.listMapel.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      placeholder="Mapel"
                      value={rule.mapel}
                      onChange={(e) =>
                        setGuruRules((p) =>
                          p.map((x, i) => (i === idx ? { ...x, mapel: e.target.value } : x))
                        )
                      }
                      className="col-span-6 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                  )}

                  {master.listKelas.length > 0 ? (
                    <select
                      value={rule.kelas}
                      onChange={(e) =>
                        setGuruRules((p) =>
                          p.map((x, i) => (i === idx ? { ...x, kelas: e.target.value } : x))
                        )
                      }
                      className="col-span-5 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                    >
                      {!master.listKelas.includes(rule.kelas) && rule.kelas && (
                        <option value={rule.kelas}>{rule.kelas}</option>
                      )}
                      {master.listKelas.map((k) => (
                        <option key={k} value={k}>
                          Kelas {k}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      placeholder="Kelas"
                      value={rule.kelas}
                      onChange={(e) =>
                        setGuruRules((p) =>
                          p.map((x, i) => (i === idx ? { ...x, kelas: e.target.value } : x))
                        )
                      }
                      className="col-span-5 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                  )}
                  <button
                    type="button"
                    disabled={guruRules.length <= 1}
                    onClick={() => setGuruRules((p) => p.filter((_, i) => i !== idx))}
                    className="col-span-1 p-1.5 rounded border border-rose-200 text-rose-600 disabled:opacity-30 flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
            <span>Akun Aktif</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold border border-slate-200 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-bold bg-[#2b369e] text-white rounded-lg"
            >
              Simpan
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Pengguna?"
        message={`Akun "${deleteTarget?.nama}" (${deleteTarget?.userID}) akan dihapus permanen.`}
        danger
        onConfirm={async () => {
          if (!deleteTarget) return;
          await apiRequest(`/api/users/${encodeURIComponent(deleteTarget.userID)}`, {
            method: 'DELETE',
          });
          notify('success', 'Pengguna dihapus.');
          setDeleteTarget(null);
          await loadData();
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

/* ============================================================================
   3. KARTU UJIAN SISWA (TEMPLATE RESMI 210x160mm DEPAN & BELAKANG)
   ============================================================================ */
function normalizeCardMatchName(val: unknown): string {
  return String(val ?? '')
    .toUpperCase()
    .replace(/[.,'"()-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const KartuUjianPage: React.FC<{ config: AppConfig }> = ({ config }) => {
  const { students: rombelStudents } = useStore();
  const [cbtStudents, setCbtStudents] = useState<SafeUser[]>([]);
  const [cbtExams, setCbtExams] = useState<Exam[]>([]);
  const [monitorResponses, setMonitorResponses] = useState<any[]>([]);
  const [filterKelas, setFilterKelas] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const [usersRes, examsRes, monitorRes] = await Promise.all([
          apiRequest<{ data: SafeUser[] }>('/api/users?cards=1'),
          apiRequest<{ data: Exam[] }>('/api/exams').catch(() => ({ data: [] as Exam[] })),
          apiRequest<{ responses?: any[] }>('/api/monitor').catch(() => ({ responses: [] as any[] })),
        ]);
        if (!active) return;
        setCbtStudents((usersRes.data || []).filter((u) => u.role === 'Siswa'));
        setCbtExams(examsRes.data || []);
        setMonitorResponses(Array.isArray(monitorRes?.responses) ? monitorRes.responses : []);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const mergedStudents = useMemo(() => {
    const byKey = new Map<string, any>();
    for (const rs of rombelStudents || []) {
      const id = String(rs.nopdkt || rs.nis || rs.nisn || rs.id || '').trim();
      const nisn = String(rs.nisn || '').trim();
      const nameKey = normalizeCardMatchName(rs.name || rs.nama);
      if (id) byKey.set(`id:${id.toLowerCase()}`, rs);
      if (nisn) byKey.set(`nisn:${nisn.replace(/^0+/, '')}`, rs);
      if (nameKey) byKey.set(`name:${nameKey}`, rs);
    }

    const usedRombelIds = new Set<string>();
    const combined: any[] = [];

    for (const stu of cbtStudents) {
      const uid = String(stu.userID || '').trim();
      const uidStripped = uid.replace(/^0+/, '');
      const nameKey = normalizeCardMatchName(stu.nama);
      const matched =
        byKey.get(`id:${uid.toLowerCase()}`) ||
        (uidStripped ? byKey.get(`nisn:${uidStripped}`) : undefined) ||
        (stu.nisn ? byKey.get(`nisn:${String(stu.nisn).replace(/^0+/, '')}`) : undefined) ||
        (nameKey ? byKey.get(`name:${nameKey}`) : undefined);

      if (matched?.id) usedRombelIds.add(String(matched.id));

      combined.push({
        ...(matched || {}),
        id: uid || matched?.id || matched?.nopdkt || matched?.nisn,
        userID: uid,
        name: matched?.name || matched?.nama || stu.nama,
        nama: matched?.name || matched?.nama || stu.nama,
        nisn: matched?.nisn || stu.nisn || (uid.length >= 9 ? uid : ''),
        nopdkt: matched?.nopdkt || matched?.nis || uid,
        class: stu.class || matched?.class || matched?.kelas || '',
        kelas: stu.class || matched?.class || matched?.kelas || '',
        jenjang: matched?.jenjang || matched?.paket || '',
        kataSandi: stu.examCardCode || matched?.kataSandi || '',
        fotoUrl: matched?.fotoUrl || matched?.pasFoto || '',
      });
    }

    for (const rs of rombelStudents || []) {
      if (rs.id && usedRombelIds.has(String(rs.id))) continue;
      const nameKey = normalizeCardMatchName(rs.name || rs.nama);
      if (nameKey && combined.some((c) => normalizeCardMatchName(c.nama) === nameKey)) continue;
      combined.push(rs);
    }

    return combined;
  }, [cbtStudents, rombelStudents]);

  const mappedExams = useMemo(() => {
    return (cbtExams || []).map((ex) => ({
      id: ex.examID,
      UjianID: ex.examID,
      mapel: ex.mapel || ex.subject,
      Mapel: ex.mapel || ex.subject,
      namaUjian: ex.subject,
      kelas: ex.class,
      Kelas: ex.class,
      tanggal: ex.date,
      Tanggal: ex.date,
      token: ex.pin,
      Token: ex.pin,
      status: ex.status === 'Non-Aktif' ? 'DRAFT' : ex.status,
      Status: ex.status === 'Non-Aktif' ? 'DRAFT' : ex.status,
    }));
  }, [cbtExams]);

  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    mergedStudents.forEach((s) => {
      const k = String(s.class || s.kelas || '').trim();
      if (k) set.add(k);
    });
    cbtExams.forEach((ex) => {
      String(ex.class || '')
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean)
        .forEach((c) => set.add(c));
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
  }, [mergedStudents, cbtExams]);

  const mappedHasilUjian = useMemo(() => {
    return (monitorResponses || []).map((r) => ({
      responseID: r.responseID,
      HasilUjianID: r.responseID,
      userID: r.userID,
      SiswaID: r.userID,
      NamaSiswa: r.nama,
      Kelas: r.kelas,
      examID: r.examID,
      UjianID: r.examID,
      Mapel: r.subject,
      subject: r.subject,
      Status: r.status,
      Nilai: r.score,
      score: r.score,
      WaktuSelesai: r.submitTime || r.startTime,
    }));
  }, [monitorResponses]);

  if (loading && cbtStudents.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
        Memuat data peserta &amp; jadwal ujian untuk Kartu Ujian ({config.app_name})...
      </div>
    );
  }

  return (
    <KartuUjianBatchPanel
      students={mergedStudents}
      ujianList={mappedExams}
      hasilUjianList={mappedHasilUjian}
      filterKelas={filterKelas}
      setFilterKelas={setFilterKelas}
      availableClasses={availableClasses}
    />
  );
};
