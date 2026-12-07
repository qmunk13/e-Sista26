import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  Plus,
  Search,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import { getSchemaDefaults } from '../data/seedData';
import { useAppStore } from '../store/useAppStore';
import { DataMasterKey, GenericRecord, SidebarModuleKey, TableSchema } from '../types/index';
import {
  downloadTemplateExcel,
  exportGenericExcel,
  formatRupiah,
  importExcelRows
} from '../utils/exportUtils';
import { ConfirmModal } from './ConfirmModal';
import { StudentAvatar } from './StudentAvatar';

interface SchemaCrudTableProps {
  schema: TableSchema;
  rows: GenericRecord[];
  readOnly?: boolean;
  extraToolbar?: React.ReactNode;
  kpiBanner?: React.ReactNode;
}

export const SchemaCrudTable: React.FC<SchemaCrudTableProps> = ({
  schema,
  rows,
  readOnly = false,
  extraToolbar,
  kpiBanner
}) => {
  const {
    getStudentPhoto,
    getAllClasses,
    saveModuleRecord,
    deleteModuleRecord,
    importModuleRecords,
    notify
  } = useAppStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterClass, setFilterClass] = useState('Semua');
  const [filterStatus, setFilterStatus] = useState('Semua');
  const [showAllCols, setShowAllCols] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingOriginalId, setEditingOriginalId] = useState<string | undefined>(undefined);
  const [activeGroupId, setActiveGroupId] = useState<string>(schema.groups?.[0]?.id || 'all');
  const [formRecord, setFormRecord] = useState<GenericRecord>({});
  const [detailRecord, setDetailRecord] = useState<GenericRecord | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);
  const allClasses = getAllClasses();

  const statusOptions = useMemo(() => {
    if (!schema.statusColumn) return [];
    const set = new Set<string>();
    rows.forEach(r => {
      const val = String(r[schema.statusColumn!] ?? '').trim();
      if (val) set.add(val);
    });
    return Array.from(set);
  }, [rows, schema.statusColumn]);

  const classOptions = useMemo(() => {
    const set = new Set<string>(allClasses);
    if (schema.classColumn) {
      rows.forEach(r => {
        const val = String(r[schema.classColumn!] ?? '').trim();
        if (val) set.add(val);
      });
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [rows, allClasses, schema.classColumn]);

  const filteredRows = useMemo(() => {
    return rows.filter(row => {
      if (schema.classColumn && filterClass !== 'Semua') {
        const clsVal = String(row[schema.classColumn] ?? '').trim().toLowerCase();
        if (!clsVal.includes(filterClass.toLowerCase())) return false;
      }
      if (schema.statusColumn && filterStatus !== 'Semua') {
        const stVal = String(row[schema.statusColumn] ?? '').trim();
        if (stVal !== filterStatus) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match = schema.columns.some(col =>
          String(row[col] ?? '')
            .toLowerCase()
            .includes(q)
        );
        if (!match) return false;
      }
      return true;
    });
  }, [rows, schema, filterClass, filterStatus, searchQuery]);

  // Display compact subset by default for ultra-wide tables (like 99-col SISWA), toggleable to all columns
  const visibleColumns = useMemo(() => {
    if (showAllCols || schema.columns.length <= 12) return schema.columns;
    const priorityCols = new Set<string>([
      schema.idColumn,
      ...(schema.studentIdColumn ? [schema.studentIdColumn] : []),
      ...(schema.studentNameColumn ? [schema.studentNameColumn] : []),
      ...(schema.classColumn ? [schema.classColumn] : []),
      ...(schema.subjectColumn ? [schema.subjectColumn] : []),
      ...(schema.dateColumn ? [schema.dateColumn] : []),
      ...(schema.currencyColumns || []),
      ...(schema.statusColumn ? [schema.statusColumn] : [])
    ]);
    schema.columns.slice(0, 9).forEach(c => priorityCols.add(c));
    return schema.columns.filter(c => priorityCols.has(c)).slice(0, 11);
  }, [schema, showAllCols]);

  const openAdd = () => {
    const defaults = getSchemaDefaults(schema.key as DataMasterKey | SidebarModuleKey);
    defaults[schema.idColumn] = `${schema.key.slice(0, 3)}-${String(rows.length + 1).padStart(3, '0')}`;
    if (schema.classColumn && filterClass !== 'Semua') {
      defaults[schema.classColumn] = filterClass;
    }
    setEditingOriginalId(undefined);
    setActiveGroupId(schema.groups?.[0]?.id || 'all');
    setFormRecord(defaults);
    setModalOpen(true);
  };

  const openEdit = (row: GenericRecord) => {
    setEditingOriginalId(String(row[schema.idColumn] || ''));
    setActiveGroupId(schema.groups?.[0]?.id || 'all');
    setFormRecord({ ...row });
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveModuleRecord(
      schema.key as DataMasterKey | SidebarModuleKey,
      formRecord,
      editingOriginalId
    );
    setModalOpen(false);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await importExcelRows(file, schema.columns);
      if (parsed.length === 0) {
        notify('File Excel kosong atau nama kolom tidak cocok dengan template.', 'error');
      } else {
        importModuleRecords(schema.key as DataMasterKey | SidebarModuleKey, parsed);
      }
    } catch {
      notify('Gagal membaca file Excel.', 'error');
    }
    e.target.value = '';
  };

  const renderCellValue = (col: string, val: unknown) => {
    const str = String(val ?? '');
    if (!str) return <span className="text-slate-300">—</span>;
    if (schema.currencyColumns?.includes(col)) {
      return <span className="font-mono font-semibold text-slate-900">{formatRupiah(str)}</span>;
    }
    if (col.toLowerCase().includes('url') && str.startsWith('http')) {
      return (
        <a
          href={str}
          target="_blank"
          rel="noreferrer"
          className="text-blue-700 hover:underline font-medium"
        >
          Buka Berkas
        </a>
      );
    }
    if (col === schema.statusColumn) {
      const lower = str.toLowerCase();
      const tone =
        lower.includes('aktif') ||
        lower.includes('lunas') ||
        lower.includes('hadir') ||
        lower.includes('naik') ||
        lower.includes('lulus') ||
        lower.includes('terverifikasi') ||
        lower.includes('disetujui') ||
        lower.includes('berhasil')
          ? 'bg-emerald-50 text-emerald-700'
          : lower.includes('belum') || lower.includes('pending') || lower.includes('proses')
          ? 'bg-amber-50 text-amber-800'
          : 'bg-slate-100 text-slate-700';
      return <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${tone}`}>{str}</span>;
    }
    return str;
  };

  const modalFields = useMemo(() => {
    if (!schema.groups || schema.groups.length === 0) return schema.columns;
    const grp = schema.groups.find(g => g.id === activeGroupId);
    return grp ? grp.columns : schema.columns;
  }, [schema, activeGroupId]);

  return (
    <div className="space-y-4">
      {kpiBanner}

      {/* Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder={`Cari di ${schema.title}...`}
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl"
              />
            </div>

            {schema.classColumn && (
              <select
                value={filterClass}
                onChange={e => setFilterClass(e.target.value)}
                className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50"
              >
                <option value="Semua">Semua Kelas</option>
                {classOptions.map(c => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}

            {schema.statusColumn && statusOptions.length > 0 && (
              <select
                value={filterStatus}
                onChange={e => setFilterStatus(e.target.value)}
                className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50"
              >
                <option value="Semua">Semua Status</option>
                {statusOptions.map(s => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            )}

            {extraToolbar}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {schema.columns.length > 12 && (
              <button
                type="button"
                onClick={() => setShowAllCols(v => !v)}
                className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 cursor-pointer"
              >
                {showAllCols ? 'Mode Ringkas' : `Semua ${schema.columns.length} Kolom`}
              </button>
            )}

            <button
              type="button"
              onClick={() => downloadTemplateExcel(schema.key, schema.columns)}
              className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-slate-600" />
              Template Excel
            </button>

            <button
              type="button"
              onClick={() =>
                exportGenericExcel(
                  `${schema.key}_${filterClass}.xlsx`,
                  schema.key,
                  schema.columns,
                  filteredRows
                )
              }
              className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              Download Excel
            </button>

            {!readOnly && (
              <>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-blue-600" />
                  Import Excel
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleImport}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={openAdd}
                  className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-blue-700 hover:bg-blue-800 text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah
                </button>
              </>
            )}
          </div>
        </div>

        <div className="text-[11px] text-slate-500 flex items-center justify-between pt-2 border-t border-slate-100">
          <span>
            Menampilkan <strong className="text-slate-800">{filteredRows.length}</strong> dari{' '}
            {rows.length} data · Total Skema:{' '}
            <strong className="text-slate-800">{schema.columns.length} Kolom</strong>
          </span>
          {schema.columns.length > 12 && !showAllCols && (
            <span>Klik Edit/Lihat untuk mengisi seluruh {schema.columns.length} kolom.</span>
          )}
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-3.5 font-semibold">No</th>
                {schema.studentNameColumn && <th className="py-3 px-3.5 font-semibold">Foto</th>}
                {visibleColumns.map(col => (
                  <th key={col} className="py-3 px-3.5 font-semibold">
                    {col}
                  </th>
                ))}
                <th className="py-3 px-3.5 font-semibold text-right sticky right-0 bg-slate-50">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={visibleColumns.length + (schema.studentNameColumn ? 3 : 2)}
                    className="py-10 text-center text-slate-500"
                  >
                    Belum ada data yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, idx) => {
                  const idVal = String(row[schema.idColumn] || idx);
                  const stuName = schema.studentNameColumn
                    ? String(row[schema.studentNameColumn] || '')
                    : '';
                  const stuId = schema.studentIdColumn ? String(row[schema.studentIdColumn] || '') : '';
                  const explicitPhoto = schema.photoColumn ? String(row[schema.photoColumn] || '') : '';
                  const photoUrl =
                    explicitPhoto ||
                    (stuName ? getStudentPhoto(stuId, stuId, stuName) : '');

                  return (
                    <tr key={`${idVal}-${idx}`} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-3.5 font-mono text-slate-500">{idx + 1}</td>
                      {schema.studentNameColumn && (
                        <td className="py-2.5 px-3.5">
                          <StudentAvatar name={stuName || 'Siswa'} photoUrl={photoUrl} size="sm" />
                        </td>
                      )}
                      {visibleColumns.map(col => (
                        <td key={col} className="py-2.5 px-3.5 text-slate-800 max-w-[220px] truncate">
                          {renderCellValue(col, row[col])}
                        </td>
                      ))}
                      <td className="py-2.5 px-3.5 text-right sticky right-0 bg-white">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailRecord(row)}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                            title="Lihat Semua Kolom"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {!readOnly && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(row)}
                                className="p-1.5 rounded-lg text-slate-600 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
                                title="Edit"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTargetId(idVal)}
                                className="p-1.5 rounded-lg text-slate-600 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                                title="Hapus"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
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

      {/* Add / Edit Modal (Supports Grouped Tabs for 99-Column SISWA) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-4xl w-full p-6 max-h-[92vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {editingOriginalId ? `Edit ${schema.title}` : `Tambah ${schema.title}`}
                </h2>
                <p className="text-xs text-slate-500">
                  {schema.columns.length} kolom tersedia — lengkapi field yang diperlukan lalu klik Simpan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {schema.groups && schema.groups.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-3 pb-2 border-b border-slate-100">
                {schema.groups.map(grp => (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => setActiveGroupId(grp.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      activeGroupId === grp.id
                        ? 'bg-blue-700 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {grp.label} ({grp.columns.length})
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleSave} className="overflow-y-auto flex-1 py-4 pr-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                {modalFields.map(col => (
                  <div key={col}>
                    <label className="block font-semibold text-slate-700 mb-1 truncate" title={col}>
                      {col}
                    </label>
                    <input
                      type={col.toLowerCase().includes('tanggal') ? 'date' : 'text'}
                      value={String(formRecord[col] ?? '')}
                      onChange={e =>
                        setFormRecord(prev => ({ ...prev, [col]: e.target.value }))
                      }
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                ))}
              </div>

              <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold rounded-xl bg-blue-700 text-white hover:bg-blue-800 cursor-pointer"
                >
                  Simpan Data
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Full Record Inspection Modal */}
      {detailRecord && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-4xl w-full p-6 max-h-[90vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-900">
                Detail Lengkap — {String(detailRecord[schema.idColumn] || schema.title)}
              </h2>
              <button
                type="button"
                onClick={() => setDetailRecord(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto py-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              {schema.columns.map(col => (
                <div key={col} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="block text-[10px] font-semibold text-slate-400 uppercase">
                    {col}
                  </span>
                  <span className="font-medium text-slate-900 break-words">
                    {String(detailRecord[col] ?? '') || '—'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTargetId)}
        title={`Hapus Data ${schema.title}`}
        message={`Hapus baris dengan ID "${deleteTargetId}" secara permanen?`}
        confirmLabel="Hapus Data"
        onConfirm={() => {
          if (deleteTargetId) {
            deleteModuleRecord(schema.key as DataMasterKey | SidebarModuleKey, deleteTargetId);
          }
          setDeleteTargetId(null);
        }}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
};
