import { idbClear, idbGetAllEntries, idbSet } from './idbStorage';

const DB_KEY_ALIASES: Record<string, string> = {
  siswa: 'students',
  siswas: 'students',
  guru: 'teachers',
  gurus: 'teachers',
  kelas: 'classes',
  rombel: 'classes',
  mapel: 'subjects',
  mata_pelajaran: 'subjects',
  attendances: 'absensi',
  cbt_ujian: 'ujian',
  jadwal_ujian: 'ujian',
  cbt_soal: 'soal',
  cbt_token: 'token',
  cbt_hasil_ujian: 'hasil_ujian',
  cbt_log_ujian: 'log_ujian',
  penilaian_karakter: 'penilaian_non_dapodik',
  biaya: 'keuangan_biaya',
  tagihan: 'keuangan_tagihan',
  pembayaran: 'keuangan_pembayaran',
  tabungan: 'keuangan_tabungan',
  kas: 'keuangan_kas',
  pelanggaran: 'bk_pelanggaran',
  bimbingan: 'bk_konseling',
  arsip: 'arsip_dokumen',
  berkas: 'arsip_dokumen',
  mading_berita: 'mading',
  log_aktivitas: 'audit_logs',
  rapor_mutu: 'rapor_pendidikan',
  rkt_pbd: 'rapor_pbd_rkt',
  arkas_pbd: 'rapor_pbd_arkas',
  eds_pbd: 'rapor_eds',
  monev_pbd: 'rapor_monev',
};

const STORAGE_PREFIX = 'sista_db_';
const EXPLICIT_KEYS_KEY = 'sista_db_explicit_keys';
const memoryCache = new Map<string, unknown>();
const explicitCanonKeys = new Set<string>();

export const SYNC_KEYS = [
  'students',
  'teachers',
  'classes',
  'subjects',
  'absensi',
  'ujian',
  'soal',
  'token',
  'hasil_ujian',
  'penilaian_non_dapodik',
  'keuangan_biaya',
  'keuangan_tagihan',
  'keuangan_pembayaran',
  'keuangan_tabungan',
  'keuangan_kas',
  'spmb',
  'mutasi',
  'alumni',
  'audit_logs',
  'arsip_dokumen',
  'rapor_pendidikan',
];

export function canonicalDbKey(key: string): string {
  const norm = String(key || '').trim().toLowerCase();
  return DB_KEY_ALIASES[norm] || norm;
}

export type NormalizedStudentStatus = 'AKTIF' | 'TIDAK AKTIF' | 'BELUM' | 'PINDAH' | 'KELUAR' | 'LULUS';

export function getNormalizedStatus(rawStatus: unknown): NormalizedStudentStatus {
  const raw = String(rawStatus ?? '').trim();
  if (!raw) return 'AKTIF';
  const low = raw.toLowerCase();
  if (low === 'aktif' || low === 'active' || low === '1') return 'AKTIF';
  if (low.includes('tidak') || low.includes('non')) return 'TIDAK AKTIF';
  if (low.includes('keluar') || low.includes('drop') || low === 'do') return 'KELUAR';
  if (low.includes('pindah') || low.includes('mutasi') || low === 'transfer') return 'PINDAH';
  if (low.includes('lulus') || low === 'graduated') return 'LULUS';
  if (low.includes('belum') || low === 'pending' || low === 'calon') return 'BELUM';
  return 'AKTIF';
}

export function normalizeClassId(raw: unknown): string {
  return String(raw ?? '').trim().toUpperCase();
}

function writeEntry(key: string, value: unknown): void {
  memoryCache.set(key, value);
  if (typeof window !== 'undefined') {
    try {
      const json = JSON.stringify(value);
      if (json.length < 1_200_000) {
        localStorage.setItem(`${STORAGE_PREFIX}${key}`, json);
      }
    } catch {
      // ignore quota limits, IndexedDB handles large tables
    }
    void idbSet(key, value);
  }
}

function readEntry(key: string): unknown {
  if (memoryCache.has(key)) return memoryCache.get(key);
  if (typeof window !== 'undefined') {
    try {
      const raw =
        localStorage.getItem(`${STORAGE_PREFIX}${key}`) ?? localStorage.getItem(key);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        memoryCache.set(key, parsed);
        return parsed;
      }
    } catch {
      // ignore parse errors
    }
  }
  return undefined;
}

if (typeof window !== 'undefined') {
  try {
    const rawExplicit = localStorage.getItem(EXPLICIT_KEYS_KEY);
    if (rawExplicit) {
      const arr = JSON.parse(rawExplicit);
      if (Array.isArray(arr)) {
        arr.forEach((k) => explicitCanonKeys.add(String(k)));
      }
    }
  } catch {
    // ignore
  }

  idbGetAllEntries()
    .then((entries) => {
      let loadedCount = 0;
      for (const [k, val] of Object.entries(entries)) {
        const canon = canonicalDbKey(k);
        if (!memoryCache.has(canon) && val != null) {
          memoryCache.set(canon, val);
          loadedCount++;
        }
      }
      if (loadedCount > 0) {
        window.dispatchEvent(
          new CustomEvent('erp-db-synced', { detail: { source: 'indexeddb', count: loadedCount } })
        );
      }
    })
    .catch(() => {});
}

export interface DbMutationOptions {
  skipPush?: boolean;
  silentEvent?: boolean;
}

function getList<T = any>(key: string): T[] {
  const val = readEntry(canonicalDbKey(key));
  return (Array.isArray(val) ? val : val && typeof val === 'object' ? val : []) as T[];
}

export const db = {
  get<T = any>(key: string): T[] {
    return getList<T>(key);
  },

  set<T = any>(key: string, value: T, opts?: DbMutationOptions): T {
    const canon = canonicalDbKey(key);
    explicitCanonKeys.add(canon);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(EXPLICIT_KEYS_KEY, JSON.stringify(Array.from(explicitCanonKeys)));
      } catch {
        // ignore
      }
    }
    writeEntry(canon, value);
    if (typeof window !== 'undefined' && !opts?.silentEvent) {
      window.dispatchEvent(
        new CustomEvent('erp-db-updated', {
          detail: { key: canon, rawKey: key, skipPush: !!opts?.skipPush },
        })
      );
    }
    return value;
  },

  insert<T = any>(key: string, item: T, opts?: DbMutationOptions): T[] {
    const existing = getList<T>(key);
    return db.set(key, [item, ...existing], opts);
  },

  update<T extends Record<string, any> = any>(
    key: string,
    idFieldOrId: string,
    idOrPatch: string | Partial<T>,
    patchOrOpts?: Partial<T> | DbMutationOptions,
    maybeOpts?: DbMutationOptions
  ): T[] {
    const list = getList<T>(key);
    const hasCustomField = typeof idOrPatch === 'string';
    const idField = hasCustomField ? idFieldOrId : 'id';
    const targetId = hasCustomField ? (idOrPatch as string) : idFieldOrId;
    const patch = (hasCustomField ? patchOrOpts : idOrPatch) as Partial<T>;
    const opts = (hasCustomField ? maybeOpts : patchOrOpts) as DbMutationOptions | undefined;

    const updated = list.map((row) =>
      row[idField] === targetId || row.id === targetId || row.ID === targetId
        ? { ...row, ...patch }
        : row
    );
    return db.set(key, updated, opts);
  },

  delete<T extends Record<string, any> = any>(
    key: string,
    idFieldOrId: string,
    idOrOpts?: string | DbMutationOptions,
    maybeOpts?: DbMutationOptions
  ): T[] {
    const list = getList<T>(key);
    const hasCustomField = typeof idOrOpts === 'string';
    const idField = hasCustomField ? idFieldOrId : 'id';
    const targetId = hasCustomField ? (idOrOpts as string) : idFieldOrId;
    const opts = (hasCustomField ? maybeOpts : idOrOpts) as DbMutationOptions | undefined;

    const filtered = list.filter(
      (row) => row[idField] !== targetId && row.id !== targetId && row.ID !== targetId
    );
    return db.set(key, filtered, opts);
  },

  getSingle<T = any>(key: string): T | null {
    const val = readEntry(canonicalDbKey(key));
    return val != null && !Array.isArray(val) ? (val as T) : null;
  },

  setSingle<T = any>(key: string, value: T, opts?: DbMutationOptions): T {
    return this.set(key, value, opts);
  },

  isCanonKeyExplicitlySet(key: string): boolean {
    return explicitCanonKeys.has(canonicalDbKey(key));
  },

  clearAll(): void {
    memoryCache.clear();
    explicitCanonKeys.clear();
    if (typeof window !== 'undefined') {
      try {
        Object.keys(localStorage).forEach((k) => {
          if (k.startsWith(STORAGE_PREFIX) || k === EXPLICIT_KEYS_KEY) {
            localStorage.removeItem(k);
          }
        });
      } catch {
        // ignore
      }
    }
    void idbClear();
  },

  resetAll(): void {
    this.clearAll();
  },
};
