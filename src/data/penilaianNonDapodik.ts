export type PredikatNilai = 'SB' | 'B' | 'C' | 'K';

export interface RubrikPenilaianItem {
  kode: PredikatNilai;
  skor: number;
  label: string;
  deskripsi: string;
}

export type KategoriNonDapodik =
  | 'Karakter & Etika'
  | 'Disiplin & Kemandirian'
  | 'Sosial & Kepemimpinan'
  | 'Kreativitas & Pengembangan';

export interface AspekPenilaianNonDapodikItem {
  no: number;
  key: string;
  columnName: string;
  label: string;
  kategori: KategoriNonDapodik;
}

export const KATEGORI_NON_DAPODIK: KategoriNonDapodik[] = [
  'Karakter & Etika',
  'Disiplin & Kemandirian',
  'Sosial & Kepemimpinan',
  'Kreativitas & Pengembangan',
];

export const KATEGORI_BOBOT_NON_DAPODIK: Record<KategoriNonDapodik, number> = {
  'Karakter & Etika': 0.15,
  'Disiplin & Kemandirian': 0.1,
  'Sosial & Kepemimpinan': 0.05,
  'Kreativitas & Pengembangan': 0.05,
};

export const RUBRIK_PENILAIAN_NON_DAPODIK: RubrikPenilaianItem[] = [
  {
    kode: 'SB',
    skor: 4,
    label: 'SB (4) — Sangat Baik',
    deskripsi: 'Konsisten meneladani sikap & perilaku unggul tanpa perlu diingatkan.',
  },
  {
    kode: 'B',
    skor: 3,
    label: 'B (3) — Baik',
    deskripsi: 'Menunjukkan sikap positif secara konsisten dalam aktivitas belajar.',
  },
  {
    kode: 'C',
    skor: 2,
    label: 'C (2) — Cukup',
    deskripsi: 'Mulai berkembang namun sesekali memerlukan bimbingan dan pengingat.',
  },
  {
    kode: 'K',
    skor: 1,
    label: 'K (1) — Kurang',
    deskripsi: 'Memerlukan pendampingan khusus dan pembinaan intensif.',
  },
];

export const ASPEK_PENILAIAN_NON_DAPODIK: AspekPenilaianNonDapodikItem[] = [
  { no: 1, key: 'kedisiplinan', columnName: 'Kedisiplinan', label: 'Kedisiplinan', kategori: 'Disiplin & Kemandirian' },
  { no: 2, key: 'tanggung_jawab', columnName: 'Tanggung Jawab', label: 'Tanggung Jawab', kategori: 'Karakter & Etika' },
  { no: 3, key: 'kesantunan', columnName: 'Kesantunan', label: 'Kesantunan', kategori: 'Karakter & Etika' },
  { no: 4, key: 'etika', columnName: 'Etika', label: 'Etika', kategori: 'Karakter & Etika' },
  { no: 5, key: 'integritas', columnName: 'Integritas', label: 'Integritas', kategori: 'Karakter & Etika' },
  { no: 6, key: 'kerja_sama', columnName: 'Kerja Sama', label: 'Kerja Sama', kategori: 'Sosial & Kepemimpinan' },
  { no: 7, key: 'partisipasi', columnName: 'Partisipasi', label: 'Partisipasi', kategori: 'Sosial & Kepemimpinan' },
  { no: 8, key: 'kerapian', columnName: 'Kerapian', label: 'Kerapian', kategori: 'Disiplin & Kemandirian' },
  { no: 9, key: 'kebersihan', columnName: 'Kebersihan', label: 'Kebersihan', kategori: 'Disiplin & Kemandirian' },
  { no: 10, key: 'kreativitas', columnName: 'Kreativitas', label: 'Kreativitas', kategori: 'Kreativitas & Pengembangan' },
  { no: 11, key: 'inovasi', columnName: 'Inovasi', label: 'Inovasi', kategori: 'Kreativitas & Pengembangan' },
  { no: 12, key: 'pengembangan_diri', columnName: 'Pengembangan Diri', label: 'Pengembangan Diri', kategori: 'Kreativitas & Pengembangan' },
  { no: 13, key: 'kepemimpinan', columnName: 'Kepemimpinan', label: 'Kepemimpinan', kategori: 'Sosial & Kepemimpinan' },
  { no: 14, key: 'kemandirian', columnName: 'Kemandirian', label: 'Kemandirian', kategori: 'Disiplin & Kemandirian' },
  { no: 15, key: 'empati', columnName: 'Empati', label: 'Empati', kategori: 'Sosial & Kepemimpinan' },
  { no: 16, key: 'toleransi', columnName: 'Toleransi', label: 'Toleransi', kategori: 'Sosial & Kepemimpinan' },
  { no: 17, key: 'komunikasi', columnName: 'Komunikasi', label: 'Komunikasi', kategori: 'Sosial & Kepemimpinan' },
  { no: 18, key: 'ketekunan', columnName: 'Ketekunan', label: 'Ketekunan', kategori: 'Disiplin & Kemandirian' },
  { no: 19, key: 'religiusitas', columnName: 'Religiusitas', label: 'Religiusitas', kategori: 'Karakter & Etika' },
  { no: 20, key: 'nasionalisme', columnName: 'Nasionalisme', label: 'Nasionalisme', kategori: 'Karakter & Etika' },
  { no: 21, key: 'kejujuran', columnName: 'Kejujuran', label: 'Kejujuran', kategori: 'Karakter & Etika' },
  { no: 22, key: 'inisiatif', columnName: 'Inisiatif', label: 'Inisiatif', kategori: 'Kreativitas & Pengembangan' },
  { no: 23, key: 'kepercayaan_diri', columnName: 'Kepercayaan Diri', label: 'Kepercayaan Diri', kategori: 'Kreativitas & Pengembangan' },
  { no: 24, key: 'pengendalian_diri', columnName: 'Pengendalian Diri', label: 'Pengendalian Diri', kategori: 'Karakter & Etika' },
  { no: 25, key: 'sportivitas', columnName: 'Sportivitas', label: 'Sportivitas', kategori: 'Sosial & Kepemimpinan' },
  { no: 26, key: 'peduli_lingkungan', columnName: 'Peduli Lingkungan', label: 'Peduli Lingkungan', kategori: 'Disiplin & Kemandirian' },
  { no: 27, key: 'gotong_royong', columnName: 'Gotong Royong', label: 'Gotong Royong', kategori: 'Sosial & Kepemimpinan' },
  { no: 28, key: 'adaptabilitas', columnName: 'Adaptabilitas', label: 'Adaptabilitas', kategori: 'Kreativitas & Pengembangan' },
  { no: 29, key: 'manajemen_waktu', columnName: 'Manajemen Waktu', label: 'Manajemen Waktu', kategori: 'Disiplin & Kemandirian' },
  { no: 30, key: 'literasi_digital', columnName: 'Literasi Digital', label: 'Literasi Digital', kategori: 'Kreativitas & Pengembangan' },
];

export const PENILAIAN_NON_DAPODIK_SHEET_NAME = 'PENILAIAN_KARAKTER';

export const PENILAIAN_NON_DAPODIK_HEADERS: string[] = [
  'Timestamp',
  'Nama Pengisi',
  'Kelas',
  'Nama Siswa',
  'NIS/ID Siswa',
  'Kelurahan',
  'Status',
  ...ASPEK_PENILAIAN_NON_DAPODIK.map((a) => a.columnName),
  'Skor Mentah Aspek',
  'Karakter & Etika (15%)',
  'Disiplin & Kemandirian (10%)',
  'Sosial & Kepemimpinan (5%)',
  'Kreativitas & Pengembangan (5%)',
  'Nilai Aspek (100)',
  'Nilai Kehadiran',
  'Nilai Tabungan',
  'Nilai Keuangan (100)',
  'Nilai Keseluruhan',
  'Predikat Akhir',
  'Rangking',
  'Catatan Tambahan',
];

export function extractScoreValue(val: unknown): number {
  if (val == null || val === '') return 0;
  if (typeof val === 'number') return Math.max(0, Math.min(4, val));
  const t = String(val).trim().toUpperCase();
  if (t.startsWith('SB') || t === '4' || t === 'A') return 4;
  if (t.startsWith('B') || t === '3') return 3;
  if (t.startsWith('C') || t === '2') return 2;
  if (t.startsWith('K') || t === '1' || t === 'D') return 1;
  const n = Number(t);
  return Number.isFinite(n) ? Math.max(0, Math.min(4, n)) : 0;
}

export function formatNilaiPredikatLabel(val: unknown): string {
  const t = String(val ?? '').trim().toUpperCase();
  if (t === 'SB' || t === '4') return 'SB (4) — Sangat Baik';
  if (t === 'B' || t === '3') return 'B (3) — Baik';
  if (t === 'C' || t === '2') return 'C (2) — Cukup';
  if (t === 'K' || t === '1') return 'K (1) — Kurang';
  return String(val ?? '-');
}

export function getPredikatFromAverage(avg: number): { kode: PredikatNilai; label: string } {
  if (avg >= 3.5) return { kode: 'SB', label: 'SB — Sangat Baik' };
  if (avg >= 2.5) return { kode: 'B', label: 'B — Baik' };
  if (avg >= 1.5) return { kode: 'C', label: 'C — Cukup' };
  return { kode: 'K', label: 'K — Kurang' };
}
