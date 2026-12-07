import React, { useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../store';
import type { Student } from '../types';
import StudentPhoto from '../components/akademik/StudentPhoto';
import TablePagination from '../components/common/TablePagination';
import ModuleZipDownloadButton from '../components/common/ModuleZipDownloadButton';
import { exportToExcel } from '../lib/excel';
import { getAllClasses, matchClass } from '../lib/utils';

export { getStudentStatusYatim, getYatimStatusInfo } from '../lib/utils';

export default function StudentsList() {
  const { students, addStudent, updateStudent, deleteStudent } = useStore();

  const [search, setSearch] = useState('');
  const [filterClass, setFilterClass] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [editing, setEditing] = useState<Partial<Student> | null>(null);
  const [isNew, setIsNew] = useState(false);

  const classOptions = useMemo(() => {
    const base = getAllClasses(students);
    const extra = new Set<string>(base);
    (students || []).forEach((s) => {
      const k = String(s.class || s.kelas || '').trim();
      if (k) extra.add(k);
    });
    return Array.from(extra).sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
  }, [students]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (students || []).filter((s) => {
      if (filterClass && !matchClass(String(s.class || s.kelas || ''), filterClass)) return false;
      if (filterStatus) {
        const st = String(s.status || 'AKTIF').toUpperCase();
        if (!st.includes(filterStatus.toUpperCase())) return false;
      }
      if (!q) return true;
      return (
        String(s.name || s.nama || '').toLowerCase().includes(q) ||
        String(s.nopdkt || s.nis || '').toLowerCase().includes(q) ||
        String(s.nisn || '').toLowerCase().includes(q) ||
        String(s.nik || '').toLowerCase().includes(q)
      );
    });
  }, [students, search, filterClass, filterStatus]);

  const paged = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const name = String(editing.name || '').trim();
    if (!name) return;

    if (isNew) {
      const id = String(editing.id || editing.nopdkt || `SIS-${Date.now()}`);
      addStudent({
        ...editing,
        id,
        name,
        nama: name,
        class: String(editing.class || ''),
        kelas: String(editing.class || ''),
        status: String(editing.status || 'AKTIF'),
      } as Student);
    } else if (editing.id) {
      updateStudent(editing.id, {
        ...editing,
        name,
        nama: name,
        kelas: editing.class || editing.kelas || '',
      });
    }
    setEditing(null);
  };

  const handleExport = () => {
    const rows = filtered.map((s, idx) => ({
      No: idx + 1,
      NoPDKT: s.nopdkt || s.nis || '',
      NISN: s.nisn || '',
      Nama: s.name || s.nama || '',
      JK: s.gender || s.jenisKelamin || '',
      Kelas: s.class || s.kelas || '',
      Status: s.status || 'AKTIF',
      Kelurahan: s.kelurahan || '',
      NoHP: s.noHp || s.phone || '',
    }));
    exportToExcel(rows, 'Data_Siswa_SISTA_ROMBEL', 'SISWA');
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Data Induk Peserta Didik</h3>
            <p className="text-xs text-slate-500 tabular-nums">
              Menampilkan {filtered.length} dari {students.length} siswa
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama / NISN / PDKT..."
              className="pl-8 pr-3 py-2 rounded-xl border border-slate-300 text-xs w-52 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <select
            value={filterClass}
            onChange={(e) => {
              setFilterClass(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
          >
            <option value="">Semua Kelas</option>
            {classOptions.map((c) => (
              <option key={c} value={c}>
                Kelas {c}
              </option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(e) => {
              setFilterStatus(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
          >
            <option value="">Semua Status</option>
            <option value="AKTIF">Aktif</option>
            <option value="LULUS">Lulus</option>
            <option value="PINDAH">Pindah</option>
            <option value="KELUAR">Keluar</option>
          </select>

          <button
            type="button"
            onClick={handleExport}
            className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Excel</span>
          </button>

          <ModuleZipDownloadButton
            bundleId="siswa"
            label="ZIP Siswa"
            fileName="siswa-bundle.zip"
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          />

          <button
            type="button"
            onClick={() => {
              setIsNew(true);
              setEditing({ status: 'AKTIF', gender: 'L', class: filterClass || '' });
            }}
            className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Siswa</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="p-3 text-center w-10">No</th>
              <th className="p-3 text-center w-14">Foto</th>
              <th className="p-3 text-left">Nama Lengkap</th>
              <th className="p-3 text-left">No. PDKT / NISN</th>
              <th className="p-3 text-center">L/P</th>
              <th className="p-3 text-center">Kelas</th>
              <th className="p-3 text-center">Status</th>
              <th className="p-3 text-center w-24">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {paged.map((s, idx) => (
              <tr key={s.id || idx} className="hover:bg-slate-50/70">
                <td className="p-3 text-center text-slate-500 tabular-nums">
                  {(page - 1) * pageSize + idx + 1}
                </td>
                <td className="p-3 text-center">
                  <StudentPhoto student={s} size="sm" className="mx-auto" />
                </td>
                <td className="p-3 font-bold text-slate-900">
                  <div>{s.name || s.nama}</div>
                  {s.kelurahan && (
                    <div className="text-[10px] font-normal text-slate-500">
                      Kel. {s.kelurahan}
                    </div>
                  )}
                </td>
                <td className="p-3 font-mono text-slate-700">
                  <div>{s.nopdkt || s.nis || '-'}</div>
                  <div className="text-[10px] text-slate-400">{s.nisn || '-'}</div>
                </td>
                <td className="p-3 text-center font-bold">{s.gender || 'L'}</td>
                <td className="p-3 text-center font-semibold text-indigo-700">
                  {s.class || s.kelas || '-'}
                </td>
                <td className="p-3 text-center">
                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                    {s.status || 'AKTIF'}
                  </span>
                </td>
                <td className="p-3 text-center">
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setIsNew(false);
                        setEditing({ ...s });
                      }}
                      className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 cursor-pointer"
                      title="Edit"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (s.id) deleteStudent(s.id);
                      }}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="Hapus"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {paged.length === 0 && (
              <tr>
                <td colSpan={8} className="p-8 text-center text-slate-500">
                  Tidak ada data siswa yang ditemukan.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <TablePagination
        currentPage={page}
        totalItems={filtered.length}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(n: number) => {
          setPageSize(n);
          setPage(1);
        }}
      />

      {editing && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          onClick={() => setEditing(null)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 p-5 w-full max-w-lg space-y-3 shadow-xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h4 className="text-sm font-bold text-slate-900">
                {isNew ? 'Tambah Siswa Baru' : 'Edit Data Siswa'}
              </h4>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  value={editing.name || ''}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">No. PDKT</label>
                <input
                  type="text"
                  value={editing.nopdkt || ''}
                  onChange={(e) => setEditing({ ...editing, nopdkt: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">NISN</label>
                <input
                  type="text"
                  value={editing.nisn || ''}
                  onChange={(e) => setEditing({ ...editing, nisn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Kelas</label>
                <input
                  type="text"
                  value={editing.class || ''}
                  onChange={(e) => setEditing({ ...editing, class: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Jenis Kelamin</label>
                <select
                  value={editing.gender || 'L'}
                  onChange={(e) => setEditing({ ...editing, gender: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="L">Laki-laki (L)</option>
                  <option value="P">Perempuan (P)</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Status</label>
                <select
                  value={editing.status || 'AKTIF'}
                  onChange={(e) => setEditing({ ...editing, status: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="AKTIF">AKTIF</option>
                  <option value="LULUS">LULUS</option>
                  <option value="PINDAH">PINDAH</option>
                  <option value="KELUAR">KELUAR</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">No. HP</label>
                <input
                  type="text"
                  value={editing.noHp || ''}
                  onChange={(e) => setEditing({ ...editing, noHp: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
