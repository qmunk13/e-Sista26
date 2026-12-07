import React, { useMemo, useRef, useState } from 'react';
import { CheckCircle2, Download, FileSpreadsheet, Layers, Upload, X } from 'lucide-react';
import { DATA_MASTER_KEYS, DATA_MASTER_SCHEMAS, SIDEBAR_MODULE_SCHEMAS } from '../data/schemas';
import { useAppStore } from '../store/useAppStore';
import { DataMasterKey, GenericRecord, SidebarModuleKey } from '../types/index';
import {
  downloadMultiSheetTemplateWorkbook,
  exportAllSheetsWorkbook,
  MultiSheetSchemaEntry,
  ParsedMultiSheetResult,
  parseMultiSheetWorkbook
} from '../utils/exportUtils';
import { SchemaCrudTable } from './SchemaCrudTable';

const USER_IMPORT_COLUMNS = ['UserID', 'Nama', 'Password', 'Role', 'Kelas', 'NISN', 'PhotoUrl', 'Status'];

export const DataMasterModule: React.FC = () => {
  const { masterData, sidebarModules, users, importMultiSheetBundle, notify } = useAppStore();
  const [activeKey, setActiveKey] = useState<DataMasterKey>('SISWA');
  const [previewBundle, setPreviewBundle] = useState<ParsedMultiSheetResult | null>(null);
  const [syncSiswaUsers, setSyncSiswaUsers] = useState(true);
  const bulkFileRef = useRef<HTMLInputElement>(null);

  const activeSchema = DATA_MASTER_SCHEMAS[activeKey];
  const rows = masterData[activeKey] || [];

  const allMultiSheetSchemas = useMemo<MultiSheetSchemaEntry[]>(() => {
    const entries: MultiSheetSchemaEntry[] = [];
    DATA_MASTER_KEYS.forEach(k => {
      entries.push({ key: k, columns: DATA_MASTER_SCHEMAS[k].columns });
    });
    (Object.keys(SIDEBAR_MODULE_SCHEMAS) as SidebarModuleKey[]).forEach(k => {
      if (k !== 'ULANG TAHUN') {
        entries.push({ key: k, columns: SIDEBAR_MODULE_SCHEMAS[k].columns });
      }
    });
    entries.push({ key: 'Users', columns: USER_IMPORT_COLUMNS });
    return entries;
  }, []);

  const handleBackupAllExcel = () => {
    const entries: Array<{ key: string; columns: string[]; rows: GenericRecord[] }> = [];
    DATA_MASTER_KEYS.forEach(k => {
      entries.push({
        key: k,
        columns: DATA_MASTER_SCHEMAS[k].columns,
        rows: masterData[k] || []
      });
    });
    (Object.keys(SIDEBAR_MODULE_SCHEMAS) as SidebarModuleKey[]).forEach(k => {
      if (k !== 'ULANG TAHUN') {
        entries.push({
          key: k,
          columns: SIDEBAR_MODULE_SCHEMAS[k].columns,
          rows: sidebarModules[k] || []
        });
      }
    });
    entries.push({
      key: 'Users',
      columns: USER_IMPORT_COLUMNS,
      rows: users.map(u => ({
        UserID: u.id,
        Nama: u.username,
        Password: u.password,
        Role: u.role,
        Kelas: u.class,
        NISN: u.nisn || '',
        PhotoUrl: u.photoUrl || '',
        Status: u.isActive ? 'Aktif' : 'Non-Aktif'
      }))
    });
    exportAllSheetsWorkbook(entries);
    notify('Backup lengkap seluruh sheet (1 file Excel) berhasil diunduh.');
  };

  const handleBulkWorkbookPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseMultiSheetWorkbook(file, allMultiSheetSchemas);
      if (parsed.matched.length === 0) {
        notify(
          'Tidak ditemukan tab/sheet yang cocok dengan skema. Gunakan "Template 1 Workbook" agar nama tab sesuai.',
          'error'
        );
      } else {
        setPreviewBundle(parsed);
      }
    } catch {
      notify('Gagal membaca workbook Excel multi-sheet.', 'error');
    }
    e.target.value = '';
  };

  const confirmBulkImport = () => {
    if (!previewBundle) return;
    importMultiSheetBundle(
      previewBundle.matched.map(m => ({ key: m.key, rows: m.rows })),
      syncSiswaUsers
    );
    setPreviewBundle(null);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Data Master Sekolah (13 Tabel Induk)</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Kelola seluruh database inti termasuk 99 kolom Siswa, Berkas, Orang Tua, Tahun Ajaran,
          Kelas, Mapel, Silabus, dan Biaya.
        </p>
      </div>

      {/* Bulk Multi-Sheet Workbook Bar (Upload Sekaligus 1 File Excel Banyak Sheet) */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5 text-blue-300" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">
              Import & Backup Massal Sekaligus (1 File Excel Multi-Sheet)
            </h2>
            <p className="text-xs text-blue-100/80 mt-0.5 leading-relaxed">
              Tidak perlu upload satu per satu. Unduh 1 Template Master berisi semua sheet, isi data
              di masing-masing tab Excel, lalu unggah 1 file tersebut sekaligus ke sini.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => downloadMultiSheetTemplateWorkbook(allMultiSheetSchemas)}
            className="px-3 py-2 text-xs font-semibold rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-amber-300" />
            Template 1 Workbook
          </button>
          <button
            type="button"
            onClick={handleBackupAllExcel}
            className="px-3 py-2 text-xs font-semibold rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-300" />
            Backup Semua Sheet
          </button>
          <button
            type="button"
            onClick={() => bulkFileRef.current?.click()}
            className="px-4 py-2 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-500 text-white flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload 1 File Multi-Sheet
          </button>
          <input
            ref={bulkFileRef}
            type="file"
            accept=".xlsx,.xls"
            onChange={handleBulkWorkbookPick}
            className="hidden"
          />
        </div>
      </div>

      {/* Sub-tab Selector for 13 Data Master Tables */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2 flex flex-wrap gap-1.5">
        {DATA_MASTER_KEYS.map(key => {
          const isActive = activeKey === key;
          const count = (masterData[key] || []).length;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setActiveKey(key)}
              className={`px-3 py-2 text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer ${
                isActive
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200/70'
              }`}
            >
              <span>{key}</span>
              <span
                className={`font-mono text-[10px] px-1.5 py-0.5 rounded-md ${
                  isActive ? 'bg-blue-800 text-blue-100' : 'bg-white text-slate-500'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Schema Header & CRUD Table */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
          <div>
            <h2 className="text-base font-bold text-slate-900">{activeSchema.title}</h2>
            <p className="text-xs text-slate-500">{activeSchema.description}</p>
          </div>
        </div>

        <SchemaCrudTable key={activeKey} schema={activeSchema} rows={rows} />
      </div>

      {/* Multi-Sheet Import Confirmation Modal */}
      {previewBundle && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-xl w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Konfirmasi Import Massal Multi-Sheet
              </h2>
              <button
                type="button"
                onClick={() => setPreviewBundle(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600">
              Ditemukan <strong className="text-slate-900">{previewBundle.matched.length}</strong>{' '}
              sheet berisi data yang siap diimport sekaligus:
            </p>

            <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
              {previewBundle.matched.map(item => (
                <div
                  key={item.key}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs"
                >
                  <div className="flex items-center gap-2 font-semibold text-emerald-950">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      {item.key}{' '}
                      {item.sheetName !== item.key && (
                        <span className="text-slate-500 font-normal">(tab: {item.sheetName})</span>
                      )}
                    </span>
                  </div>
                  <span className="font-mono font-bold text-emerald-800">{item.rows.length} baris</span>
                </div>
              ))}
            </div>

            {previewBundle.unmatchedSheets.length > 0 && (
              <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                Tab dilewati (nama tab tidak dikenal atau kosong):{' '}
                {previewBundle.unmatchedSheets.join(', ')}
              </p>
            )}

            <label className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={syncSiswaUsers}
                onChange={e => setSyncSiswaUsers(e.target.checked)}
                className="rounded"
              />
              <span className="font-medium text-slate-800">
                Otomatis buat/sinkronkan akun login <strong>Users</strong> dari sheet{' '}
                <strong>SISWA</strong> (password default <code className="font-mono">123</code>)
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPreviewBundle(null)}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-100 text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={confirmBulkImport}
                className="px-5 py-2 text-xs font-bold rounded-xl bg-blue-700 hover:bg-blue-800 text-white cursor-pointer"
              >
                Import Semua Sekarang
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
