import React, { useMemo, useState } from 'react';
import { CalendarPlus, Edit3, Power, Search, Trash2, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { Exam } from '../types/index';
import { ConfirmModal } from './ConfirmModal';

export const ExamsManager: React.FC = () => {
  const {
    currentUser,
    exams,
    questions,
    getAllClasses,
    getAllSubjects,
    getTeacherAssignments,
    saveExam,
    deleteExam,
    toggleExamStatus
  } = useAppStore();

  const [filterClass, setFilterClass] = useState<string>('Semua');
  const [filterStatus, setFilterStatus] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Exam | null>(null);

  const allClasses = getAllClasses();
  const allSubjects = getAllSubjects();
  const teacherScope = getTeacherAssignments(currentUser);

  const [formState, setFormState] = useState<Exam>({
    id: '',
    subject: allSubjects[0] || 'Matematika',
    class: allClasses[0] || 'Kelas 4',
    date: '2026-12-04T07:30',
    endDate: '2026-12-30T17:00',
    duration: 90,
    pin: '12345',
    status: 'Aktif',
    jenisUjian: 'Sumatif Akhir Semester',
    shuffleConfig: { PG: true, PG_KOMPLEKS: true, BS: false, JODOH: false, Esai: false }
  });

  const filteredExams = useMemo(() => {
    return exams.filter(ex => {
      if (teacherScope) {
        const subOk = teacherScope.subjects.includes(ex.subject);
        const clsOk = ex.class.split(',').some(c => teacherScope.classes.includes(c.trim()));
        if (!subOk && !clsOk) return false;
      }
      if (filterClass !== 'Semua') {
        const exClasses = ex.class.split(',').map(c => c.trim().toLowerCase());
        if (!exClasses.includes(filterClass.toLowerCase())) return false;
      }
      if (filterStatus !== 'Semua' && ex.status !== filterStatus) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          ex.subject.toLowerCase().includes(q) ||
          ex.class.toLowerCase().includes(q) ||
          ex.pin.toLowerCase().includes(q) ||
          ex.id.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [exams, filterClass, filterStatus, searchQuery, teacherScope]);

  const openCreateModal = () => {
    setFormState({
      id: `EXM-${Date.now().toString().slice(-5)}`,
      subject: allSubjects[0] || 'Matematika',
      class: filterClass !== 'Semua' ? filterClass : allClasses[0] || 'Kelas 4',
      date: new Date().toISOString().slice(0, 16),
      endDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16),
      duration: 90,
      pin: String(Math.floor(10000 + Math.random() * 89999)),
      status: 'Aktif',
      jenisUjian: 'Sumatif Akhir Semester',
      shuffleConfig: { PG: true, PG_KOMPLEKS: true, BS: false, JODOH: false, Esai: false }
    });
    setModalOpen(true);
  };

  const openEditModal = (ex: Exam) => {
    setFormState({ ...ex, shuffleConfig: { ...ex.shuffleConfig } });
    setModalOpen(true);
  };

  const toggleClassSelection = (clsName: string) => {
    const selected = formState.class
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
    const exists = selected.includes(clsName);
    const next = exists ? selected.filter(c => c !== clsName) : [...selected, clsName];
    setFormState(prev => ({ ...prev, class: next.join(', ') }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.subject.trim() || !formState.class.trim() || !formState.pin.trim()) return;
    saveExam(formState);
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Jadwal Ujian & PIN Sesi</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Atur jadwal mata pelajaran, filter kelas target, PIN masuk peserta, dan acak soal.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-xl flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <CalendarPlus className="w-4 h-4" />
          Tambah Jadwal Ujian
        </button>
      </div>

      {/* Filter Bar with Filter Kelas + Semua */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[200px] relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Cari mapel, kelas, atau PIN..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-600">Filter Kelas:</span>
          <select
            value={filterClass}
            onChange={e => setFilterClass(e.target.value)}
            className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="Semua">Semua Kelas</option>
            {allClasses.map(cls => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-600">Status:</span>
          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
            className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="Semua">Semua Status</option>
            <option value="Aktif">Aktif</option>
            <option value="Non-Aktif">Non-Aktif</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-4 font-semibold">Kode & Mata Pelajaran</th>
                <th className="py-3 px-4 font-semibold">Kelas Peserta</th>
                <th className="py-3 px-4 font-semibold">Waktu Pelaksanaan</th>
                <th className="py-3 px-4 font-semibold">Durasi</th>
                <th className="py-3 px-4 font-semibold">PIN Sesi</th>
                <th className="py-3 px-4 font-semibold">Soal</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredExams.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    Tidak ada jadwal ujian yang sesuai filter kelas ({filterClass}).
                  </td>
                </tr>
              ) : (
                filteredExams.map(ex => {
                  const qCount = questions.filter(q => q.examId === ex.id).length;
                  return (
                    <tr key={ex.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4">
                        <p className="font-bold text-slate-900">{ex.subject}</p>
                        <p className="text-[11px] text-slate-500">
                          {ex.id} · {ex.jenisUjian || 'Ujian Reguler'}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-700">{ex.class}</td>
                      <td className="py-3 px-4 text-slate-600 font-mono tabular-nums text-[11px]">
                        <div>Mulai: {ex.date.replace('T', ' ')}</div>
                        <div>Tutup: {ex.endDate.replace('T', ' ')}</div>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-700">
                        {ex.duration} mnt
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-mono font-bold text-blue-800 bg-blue-50 px-2.5 py-1 rounded-lg">
                          {ex.pin}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-700">
                        {qCount} butir
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => toggleExamStatus(ex.id)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                            ex.status === 'Aktif'
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          <Power className="w-3 h-3" />
                          {ex.status}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(ex)}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
                            title="Edit Jadwal"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(ex)}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                            title="Hapus Jadwal"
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

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-xl w-full p-6 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900">
                {exams.some(e => e.id === formState.id) ? 'Edit Jadwal Ujian' : 'Tambah Jadwal Ujian'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">ID Ujian</label>
                  <input
                    type="text"
                    required
                    value={formState.id}
                    onChange={e => setFormState({ ...formState, id: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Jenis Ujian</label>
                  <input
                    type="text"
                    value={formState.jenisUjian || ''}
                    onChange={e => setFormState({ ...formState, jenisUjian: e.target.value })}
                    placeholder="Sumatif / PTS / PAS"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mata Pelajaran</label>
                  <select
                    value={formState.subject}
                    onChange={e => setFormState({ ...formState, subject: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    {allSubjects.map(s => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">PIN Sesi Ujian</label>
                  <input
                    type="text"
                    required
                    value={formState.pin}
                    onChange={e => setFormState({ ...formState, pin: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  Pilih Kelas Target (Bisa lebih dari 1)
                </label>
                <div className="flex flex-wrap gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50">
                  {allClasses.map(cls => {
                    const active = formState.class
                      .split(',')
                      .map(s => s.trim())
                      .includes(cls);
                    return (
                      <button
                        type="button"
                        key={cls}
                        onClick={() => toggleClassSelection(cls)}
                        className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-blue-700 text-white'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {cls}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mulai</label>
                  <input
                    type="datetime-local"
                    value={formState.date}
                    onChange={e => setFormState({ ...formState, date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Selesai</label>
                  <input
                    type="datetime-local"
                    value={formState.endDate}
                    onChange={e => setFormState({ ...formState, endDate: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Durasi (Menit)</label>
                  <input
                    type="number"
                    min={5}
                    value={formState.duration}
                    onChange={e => setFormState({ ...formState, duration: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  Acak Soal Per Tipe
                </label>
                <div className="flex flex-wrap gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50">
                  {(['PG', 'PG_KOMPLEKS', 'BS', 'JODOH', 'Esai'] as const).map(t => (
                    <label key={t} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formState.shuffleConfig[t]}
                        onChange={e =>
                          setFormState({
                            ...formState,
                            shuffleConfig: { ...formState.shuffleConfig, [t]: e.target.checked }
                          })
                        }
                        className="rounded border-slate-300"
                      />
                      <span className="font-medium text-slate-700">{t}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-700 text-white font-semibold hover:bg-blue-800 cursor-pointer"
                >
                  Simpan Jadwal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Jadwal Ujian"
        message={`Hapus ujian "${deleteTarget?.subject}" (${deleteTarget?.class})? Semua soal yang terhubung ke jadwal ini juga akan terhapus.`}
        confirmLabel="Hapus Jadwal"
        onConfirm={() => {
          if (deleteTarget) deleteExam(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
