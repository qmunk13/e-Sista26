import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  Check,
  Edit3,
  Plus,
  RefreshCw,
  Search,
  Shuffle,
  Trash2,
} from 'lucide-react';
import type { Exam, MasterData, ShuffleConfig } from '../../../types/sistaku.ts';
import { apiRequest, formatDateId } from '../api.ts';
import { ConfirmModal, Modal, StatusLabel } from '../SharedUI.tsx';

type NotifyFn = (type: 'success' | 'error' | 'info', text: string) => void;

const DEFAULT_SHUFFLE: ShuffleConfig = {
  PG: true,
  PG_KOMPLEKS: true,
  BS: true,
  JODOH: true,
  Isian: true,
  Esai: true,
};

export const ExamsPage: React.FC<{
  notify: NotifyFn;
  onOpenBankSoal: (examId: string) => void;
}> = ({ notify, onOpenBankSoal }) => {
  const [exams, setExams] = useState<Exam[]>([]);
  const [master, setMaster] = useState<MasterData>({ listKelas: [], listMapel: [] });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Aktif' | 'Non-Aktif' | 'Selesai'>('ALL');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Exam | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Exam | null>(null);

  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);
  const [form, setForm] = useState<Partial<Exam>>({
    subject: '',
    duration: 60,
    pin: '',
    status: 'Aktif',
    kkm: 75,
    batasPelanggaran: 3,
    jenisUjian: 'Sumatif Akhir Semester (SAS)',
    jenjang: 'Paket C',
    semester: 'Ganjil',
    tahunAjaran: '2026/2027',
    date: new Date().toISOString().slice(0, 16),
    endDate: new Date(Date.now() + 7 * 86400 * 1000).toISOString().slice(0, 16),
    shuffleConfig: { ...DEFAULT_SHUFFLE },
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [eRes, mRes] = await Promise.all([
        apiRequest<{ data: Exam[] }>('/api/exams'),
        apiRequest<{ data: MasterData }>('/api/master-data'),
      ]);
      setExams(eRes.data);
      setMaster(mRes.data);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal memuat jadwal ujian.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const generatePin = () => {
    const code = Math.floor(100000 + Math.random() * 900000);
    setForm((p) => ({ ...p, pin: String(code) }));
  };

  const openCreate = () => {
    setEditing(null);
    setSelectedClasses([]);
    setForm({
      subject: master.listMapel[0] || '',
      duration: 60,
      pin: String(Math.floor(100000 + Math.random() * 900000)),
      status: 'Aktif',
      kkm: 75,
      batasPelanggaran: 3,
      jenisUjian: 'Sumatif Akhir Semester (SAS)',
      jenjang: 'Paket C',
      semester: 'Ganjil',
      tahunAjaran: '2026/2027',
      date: new Date().toISOString().slice(0, 16),
      endDate: new Date(Date.now() + 7 * 86400 * 1000).toISOString().slice(0, 16),
      shuffleConfig: { ...DEFAULT_SHUFFLE },
    });
    setModalOpen(true);
  };

  const openEdit = (ex: Exam) => {
    setEditing(ex);
    setSelectedClasses(
      ex.class
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    );
    setForm({
      ...ex,
      date: ex.date ? ex.date.slice(0, 16) : '',
      endDate: ex.endDate ? ex.endDate.slice(0, 16) : '',
    });
    setModalOpen(true);
  };

  const toggleClass = (cls: string) => {
    setSelectedClasses((prev) =>
      prev.includes(cls) ? prev.filter((c) => c !== cls) : [...prev, cls]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedClasses.length === 0) {
      notify('error', 'Pilih minimal 1 kelas peserta ujian.');
      return;
    }
    const payload = {
      ...form,
      class: selectedClasses.join(', '),
      date: form.date ? new Date(form.date).toISOString() : new Date().toISOString(),
      endDate: form.endDate ? new Date(form.endDate).toISOString() : '',
    };
    try {
      if (editing) {
        await apiRequest(`/api/exams/${encodeURIComponent(editing.examID)}`, {
          method: 'PUT',
          body: payload,
        });
        notify('success', 'Jadwal ujian berhasil diperbarui.');
      } else {
        await apiRequest('/api/exams', { method: 'POST', body: payload });
        notify('success', 'Jadwal ujian baru berhasil dibuat.');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menyimpan ujian.');
    }
  };

  const toggleStatus = async (ex: Exam) => {
    const nextStatus: Exam['status'] = ex.status === 'Aktif' ? 'Non-Aktif' : 'Aktif';
    try {
      await apiRequest(`/api/exams/${encodeURIComponent(ex.examID)}`, {
        method: 'PUT',
        body: { status: nextStatus },
      });
      notify('success', `Status ujian diubah menjadi ${nextStatus}.`);
      await loadData();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal mengubah status.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/exams/${encodeURIComponent(deleteTarget.examID)}`, {
        method: 'DELETE',
      });
      notify('success', 'Jadwal ujian dan soal terkait dihapus.');
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menghapus ujian.');
    }
  };

  const filtered = exams.filter((e) => {
    const q = String(search ?? '').toLowerCase();
    const matchSearch =
      String(e.subject ?? '').toLowerCase().includes(q) ||
      String(e.class ?? '').toLowerCase().includes(q) ||
      String(e.pin ?? '').toLowerCase().includes(q) ||
      String(e.examID ?? '').toLowerCase().includes(q);
    const matchStatus = statusFilter === 'ALL' || e.status === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Jadwal &amp; Sesi Ujian CBT</h2>
          <p className="text-xs text-slate-500">
            Atur jadwal ujian, kelas peserta, PIN masuk, pengacakan soal per tipe, dan status aktif.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="px-4 py-2 rounded-lg bg-[#2b369e] hover:bg-indigo-900 text-white text-xs font-bold flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Buat Jadwal Ujian
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-xl p-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari mapel, kelas, PIN, atau ExamID..."
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
        >
          <option value="ALL">Semua Status ({exams.length})</option>
          <option value="Aktif">Aktif</option>
          <option value="Non-Aktif">Non-Aktif</option>
          <option value="Selesai">Selesai</option>
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-3 px-4 text-left">Mata Pelajaran</th>
                <th className="py-3 px-4 text-left">Kelas</th>
                <th className="py-3 px-4 text-left">PIN Sesi</th>
                <th className="py-3 px-4 text-left">Jadwal &amp; Durasi</th>
                <th className="py-3 px-4 text-center">Soal</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-400">
                    Memuat jadwal ujian...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-400">
                    Tidak ada ujian sesuai filter.
                  </td>
                </tr>
              ) : (
                filtered.map((ex) => (
                  <tr key={ex.examID} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900 text-xs">{ex.subject}</p>
                      <p className="font-mono text-[11px] text-slate-400">{ex.examID}</p>
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-slate-700">{ex.class}</td>
                    <td className="py-3 px-4">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-800">
                        {ex.pin}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      <p className="flex items-center gap-1">
                        <CalendarDays className="w-3.5 h-3.5 text-slate-400" />
                        {formatDateId(ex.date)} – {formatDateId(ex.endDate)}
                      </p>
                      <p className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                        {ex.duration} menit · KKM {ex.kkm ?? 75} · Max {ex.batasPelanggaran ?? 3}x pelanggaran
                      </p>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => onOpenBankSoal(ex.examID)}
                        className="px-2.5 py-1 rounded border border-indigo-200 bg-indigo-50 text-[#2b369e] text-xs font-bold tabular-nums hover:bg-indigo-100 inline-flex items-center gap-1"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        {ex.questionCount ?? 0}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => void toggleStatus(ex)}
                        title="Klik untuk ubah Aktif / Non-Aktif"
                      >
                        <StatusLabel status={ex.status} />
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(ex)}
                          className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50"
                          title="Edit Ujian"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(ex)}
                          className="p-1.5 rounded border border-rose-200 text-rose-600 hover:bg-rose-50"
                          title="Hapus Ujian"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Exam Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Jadwal Ujian' : 'Buat Jadwal Ujian Baru'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Mata Pelajaran</label>
              <input
                type="text"
                list="master-mapel-list"
                required
                value={form.subject || ''}
                onChange={(e) => setForm({ ...form, subject: e.target.value, mapel: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <datalist id="master-mapel-list">
                {master.listMapel.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">PIN Sesi Ujian</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  required
                  value={form.pin || ''}
                  onChange={(e) => setForm({ ...form, pin: e.target.value })}
                  className="flex-1 px-3 py-2 text-sm font-mono font-bold border border-slate-300 rounded-lg"
                />
                <button
                  type="button"
                  onClick={generatePin}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold flex items-center gap-1"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Acak
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              Pilih Kelas Peserta ({selectedClasses.length} dipilih)
            </label>
            <div className="flex flex-wrap gap-2">
              {master.listKelas.map((cls) => {
                const active = selectedClasses.includes(cls);
                return (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => toggleClass(cls)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 transition ${
                      active
                        ? 'bg-[#2b369e] text-white border-[#2b369e]'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {active && <Check className="w-3 h-3" />}
                    <span>Kelas {cls}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Waktu Mulai</label>
              <input
                type="datetime-local"
                value={form.date || ''}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Waktu Berakhir</label>
              <input
                type="datetime-local"
                value={form.endDate || ''}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Durasi (Menit)</label>
              <input
                type="number"
                min={5}
                value={form.duration || 60}
                onChange={(e) => setForm({ ...form, duration: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">KKM</label>
              <input
                type="number"
                min={0}
                max={100}
                value={form.kkm ?? 75}
                onChange={(e) => setForm({ ...form, kkm: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Batas Curang</label>
              <input
                type="number"
                min={1}
                max={10}
                value={form.batasPelanggaran ?? 3}
                onChange={(e) => setForm({ ...form, batasPelanggaran: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Status</label>
              <select
                value={form.status || 'Aktif'}
                onChange={(e) => setForm({ ...form, status: e.target.value as Exam['status'] })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Aktif">Aktif</option>
                <option value="Non-Aktif">Non-Aktif</option>
                <option value="Selesai">Selesai</option>
              </select>
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
            <p className="text-xs font-bold text-slate-700 flex items-center gap-1.5 mb-2">
              <Shuffle className="w-3.5 h-3.5 text-[#2b369e]" />
              Acak Urutan Soal Per Tipe
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {(['PG', 'PG_KOMPLEKS', 'BS', 'JODOH', 'Isian', 'Esai'] as const).map((t) => (
                <label key={t} className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.shuffleConfig?.[t])}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        shuffleConfig: {
                          ...(form.shuffleConfig || DEFAULT_SHUFFLE),
                          [t]: e.target.checked,
                        },
                      })
                    }
                    className="rounded border-slate-300 text-[#2b369e]"
                  />
                  <span>{t}</span>
                </label>
              ))}
            </div>
          </div>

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
              className="px-5 py-2 text-xs font-bold bg-[#2b369e] text-white rounded-lg"
            >
              Simpan Jadwal
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Jadwal Ujian?"
        message={`Ujian "${deleteTarget?.subject}" (${deleteTarget?.class}) beserta seluruh soal di dalamnya akan dihapus permanen.`}
        danger
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
