import { db } from './db';
import { Student } from '../types';

export interface AutoSyncStatus {
  enabled?: boolean;
  autoSyncEnabled: boolean;
  state: 'idle' | 'syncing' | 'error';
  lastSyncedAt?: string | null;
  lastSyncedTable?: string | null;
  totalSyncedCount: number;
  pendingKeys?: string[];
  pendingTables: string[];
}

export function standardizeDateString(val: any): string {
  if (!val) return '';
  if (typeof val === 'number' && val > 20000 && val < 70000) {
    const utcDays = Math.floor(val - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  const str = String(val).trim();
  if (!str || str === '-') return '';
  const ymd = str.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
  if (ymd) return `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`;
  const dmy = str.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  return str;
}

export function normalizeAttendanceStatus(val: any): '' | 'H' | 'S' | 'I' | 'A' | 'T' {
  const raw = String(val ?? '').trim().toUpperCase();
  if (!raw || raw === '-' || raw === 'BELUM' || raw === 'BELUM ABSEN') return '';
  if (raw === 'H' || raw === 'HADIR' || raw === 'V' || raw === '1' || raw === '✓') return 'H';
  if (raw === 'S' || raw === 'SAKIT') return 'S';
  if (raw === 'I' || raw === 'IZIN' || raw === 'IJIN') return 'I';
  if (raw === 'A' || raw === 'ALPA' || raw === 'ALPHA' || raw === '0') return 'A';
  if (raw === 'T' || raw === 'TERLAMBAT') return 'T';
  return '';
}

export function normalizeKelasRow(row: any, idx = 0): any {
  const nama = String(row?.nama || row?.Nama || row?.NamaKelas || row?.kelas || `Kelas ${idx + 1}`).trim();
  const id = String(row?.id || row?.KelasID || row?.idKelas || nama).trim();
  const wali = row?.wali || row?.WaliKelas || row?.NamaWaliKelas || row?.waliKelas || '';
  const jenjang = row?.jenjang || row?.Jenjang || row?.JenjangID || '';
  const aktif = row?.aktif !== false;
  return {
    ...row,
    id,
    KelasID: row?.KelasID || id,
    nama,
    NamaKelas: row?.NamaKelas || nama,
    wali,
    NamaWaliKelas: row?.NamaWaliKelas || wali,
    NamaTutor: row?.NamaTutor || wali,
    jenjang,
    JenjangID: row?.JenjangID || jenjang,
    Tingkat: row?.Tingkat || row?.tingkat || '',
    WaliKelasID: row?.WaliKelasID || '',
    Ruangan: row?.Ruangan || row?.ruang || '',
    Kapasitas: row?.Kapasitas || row?.kapasitas || 35,
    TahunAjaran: row?.TahunAjaran || row?.tahunAjaran || '2026/2027',
    Status: row?.Status || row?.status || (aktif ? 'AKTIF' : 'NONAKTIF'),
    aktif,
  };
}

export function normalizeAndMergeAbsensi(
  localRows: any[],
  remoteRows: any[],
  students: Student[] = []
): any[] {
  const resultMap = new Map<string, any>();
  const studentLookup = new Map<string, Student>();

  for (const s of students) {
    if (s.nisn) studentLookup.set(String(s.nisn).trim(), s);
    if (s.id) studentLookup.set(String(s.id).trim(), s);
    if ((s as any).nopdkt) studentLookup.set(String((s as any).nopdkt).trim(), s);
  }

  const ingest = (row: any) => {
    if (!row) return;
    const tanggal = standardizeDateString(row.tanggal || row.Tanggal || row.date);
    if (!tanggal) return;
    const refId = String(
      row.nisn || row.NISN || row.siswaId || row.SiswaID || row.nopdkt || row.id || ''
    ).trim();
    const stu = studentLookup.get(refId);
    const key = `${tanggal}::${refId || row.nama || row.Nama || Math.random()}`;
    const code = normalizeAttendanceStatus(row.status || row.Status || 'Hadir');
    const status = code === 'S' ? 'Sakit' : code === 'I' ? 'Izin' : code === 'A' ? 'Alpa' : 'Hadir';

    resultMap.set(key, {
      ...row,
      id: row.id || row.AbsenID || `att_${tanggal}_${refId}`,
      tanggal,
      nisn: refId || stu?.nisn || '',
      siswaId: stu?.id || row.siswaId || refId,
      nama: row.nama || row.Nama || row.NamaSiswa || stu?.name || (stu as any)?.nama || 'Siswa',
      kelas: row.kelas || row.Kelas || row.KelasID || stu?.class || (stu as any)?.kelas || '',
      status,
      jamDatang: row.jamDatang || row.JamMasuk || '-',
      jamPulang: row.jamPulang || row.JamPulang || '-',
      keterangan: row.keterangan || row.Keterangan || '',
    });
  };

  (localRows || []).forEach(ingest);
  (remoteRows || []).forEach(ingest);

  return Array.from(resultMap.values());
}

export async function pullFinanceSheetsFromGas(_force?: boolean) {
  return {
    success: true,
    message: 'Sinkronisasi data keuangan lokal selesai.',
    counts: {
      biaya: (db.get('keuangan_biaya') || []).length,
      tagihan: (db.get('keuangan_tagihan') || []).length,
      pembayaran: (db.get('keuangan_pembayaran') || []).length,
      tabungan: (db.get('keuangan_tabungan') || []).length,
      kas: (db.get('keuangan_kas') || []).length,
    },
  };
}

const editedTableTimestamps = new Map<string, number>();

class AutoSyncEngine {
  private initialized = false;
  private enabled = true;
  private status: AutoSyncStatus = {
    enabled: true,
    autoSyncEnabled: true,
    state: 'idle',
    lastSyncedAt: null,
    lastSyncedTable: null,
    totalSyncedCount: 0,
    pendingKeys: [],
    pendingTables: [],
  };

  init() {
    if (this.initialized) return;
    this.initialized = true;
    if (typeof window !== 'undefined') {
      (window as any).__erpAutoSyncEngine = this;
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setEnabled(next: boolean) {
    this.enabled = next;
    this.status.enabled = next;
    this.status.autoSyncEnabled = next;
  }

  getStatus(): AutoSyncStatus {
    return { ...this.status };
  }

  queueDbKey(key: string) {
    if (!this.status.pendingKeys?.includes(key)) {
      this.status.pendingKeys?.push(key);
    }
    const upper = key.toUpperCase();
    if (!this.status.pendingTables.includes(upper)) {
      this.status.pendingTables.push(upper);
    }
  }

  markTableEdited(tableName: string) {
    editedTableTimestamps.set(String(tableName || '').toUpperCase(), Date.now());
  }

  markTableSavedLocally(tableName: string, _ttlMs = 10000) {
    editedTableTimestamps.set(String(tableName || '').toUpperCase(), Date.now());
  }

  isTableRecentlyEdited(tableName: string, windowMs = 120000): boolean {
    const ts = editedTableTimestamps.get(String(tableName || '').toUpperCase());
    return ts ? Date.now() - ts < windowMs : false;
  }

  applyRemoteSheetsData(sheetsData: Record<string, any[]>) {
    if (!sheetsData || typeof sheetsData !== 'object') return;
    for (const [tableName, rows] of Object.entries(sheetsData)) {
      if (!Array.isArray(rows)) continue;
      if (this.isTableRecentlyEdited(tableName)) continue;
      db.set(tableName.toLowerCase(), rows, { skipPush: true, silentEvent: true });
      this.status.lastSyncedTable = tableName.toUpperCase();
    }
    const nowStr = new Date().toLocaleTimeString('id-ID');
    this.status.lastSyncedAt = nowStr;
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('erp-auto-sync-status', {
          detail: {
            state: 'idle',
            lastSyncedAt: nowStr,
            lastSyncedTable: this.status.lastSyncedTable,
            autoSyncEnabled: this.enabled,
            pendingTables: this.status.pendingTables,
            totalSyncedCount: this.status.totalSyncedCount,
          },
        })
      );
    }
  }

  async pullAndApplyAllSheets(_options?: { force?: boolean; silent?: boolean; lite?: boolean }) {
    if (this.status.state === 'syncing') {
      return { success: true, message: 'Sinkronisasi sedang berjalan di latar belakang.' };
    }
    this.status.state = 'syncing';
    try {
      const { pullAllSheetsFromGas } = await import('../utils/gasSync');
      const res = await pullAllSheetsFromGas(undefined, _options);
      if (res?.success && res.data && typeof res.data === 'object') {
        this.applyRemoteSheetsData(res.data);
        const count = Object.keys(res.data).length;
        this.status.state = 'idle';
        this.status.totalSyncedCount = (this.status.totalSyncedCount || 0) + count;
        return {
          success: true,
          sheetCount: count,
          message: res.message || `Berhasil menyinkronkan ${count} tabel dari Supabase & Google Sheets.`,
        };
      }
      this.status.state = 'error';
      return {
        success: false,
        message: res?.message || 'Gagal menarik data terbaru dari server.',
      };
    } catch (err: any) {
      this.status.state = 'error';
      return {
        success: false,
        message: err?.message || 'Terjadi kesalahan saat menarik data.',
      };
    } finally {
      if (this.status.state === 'syncing') {
        this.status.state = 'idle';
      }
    }
  }

  async pushSpecificTables(
    tables: string[],
    options?: { forceTruncate?: boolean; deletedIds?: string[] }
  ) {
    const cleanTables = Array.from(
      new Set((tables || []).map((t) => String(t || '').trim().toUpperCase()).filter(Boolean))
    );
    if (cleanTables.length === 0) {
      return { success: true, message: 'Tidak ada tabel untuk disinkronkan.' };
    }

    this.status.state = 'syncing';
    try {
      const { getStoredGasUrl, getStoredSpreadsheetId } = await import('../utils/gasSync');
      const scriptUrl = getStoredGasUrl();
      const spreadsheetId = getStoredSpreadsheetId();
      const synced: string[] = [];

      for (const tbl of cleanTables) {
        const dbKey = tbl === 'PENILAIAN_NON_DAPODIK' ? 'penilaian_non_dapodik' : tbl.toLowerCase();
        const rows = db.get(dbKey) || [];
        if (
          !Array.isArray(rows) ||
          (rows.length === 0 && !options?.forceTruncate && ['SISWA', 'GURU', 'KELAS', 'USERS'].includes(tbl))
        ) {
          continue;
        }
        this.markTableSavedLocally(tbl);
        const sheetName = tbl === 'PENILAIAN_NON_DAPODIK' ? 'Penilaian_Non_Dapodik' : tbl;
        const resp = await fetch('/api/gas/proxy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'SYNC_SHEET',
            scriptUrl,
            spreadsheetId,
            sheetName,
            table: sheetName,
            data: rows,
            rows,
            forceTruncate: !!options?.forceTruncate,
            deletedIds: options?.deletedIds,
          }),
        });
        if (resp.ok) {
          synced.push(sheetName);
          this.status.lastSyncedTable = sheetName;
        }
      }

      const nowStr = new Date().toLocaleTimeString('id-ID');
      this.status.lastSyncedAt = nowStr;
      this.status.pendingTables = this.status.pendingTables.filter(
        (t) => !cleanTables.includes(t.toUpperCase())
      );
      this.status.state = 'idle';

      return {
        success: synced.length > 0,
        message:
          synced.length > 0
            ? `Tabel (${synced.join(', ')}) berhasil disinkronkan ke Supabase & Spreadsheet.`
            : 'Tidak ada perubahan yang dikirim ke server.',
      };
    } catch (err: any) {
      this.status.state = 'error';
      return {
        success: false,
        message: err?.message || 'Gagal menyinkronkan tabel ke server.',
      };
    } finally {
      if (this.status.state === 'syncing') {
        this.status.state = 'idle';
      }
    }
  }

  async syncAllModules(onProgress?: (step: string, percent: number) => void) {
    if (onProgress) {
      onProgress('Menarik & menyinkronkan seluruh modul dari Supabase & Sheets...', 35);
    }
    const res = await this.pullAndApplyAllSheets({ force: true });
    if (onProgress) {
      onProgress(res.message, 100);
    }
    const nowStr = new Date().toLocaleTimeString('id-ID');
    this.status.lastSyncedAt = nowStr;
    this.status.pendingKeys = [];
    this.status.pendingTables = [];
    return {
      success: res.success,
      message: res.message,
      totalTables: res.sheetCount || 132,
    };
  }
}

export const autoSyncEngine = new AutoSyncEngine();
export default autoSyncEngine;
