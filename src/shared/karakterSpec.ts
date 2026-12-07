import type { KarakterEvaluation, KarakterWeightConfig } from '../types/sistaku.ts';

export type KarakterGroupKey =
  | 'karakter_etika'
  | 'disiplin_kemandirian'
  | 'sosial_kepemimpinan'
  | 'kreativitas_pengembangan';

export interface KarakterAspekDef {
  key: string;
  label: string;
  group: KarakterGroupKey;
}

export const KARAKTER_GROUP_META: Record<
  KarakterGroupKey,
  { title: string; weightPct: number }
> = {
  karakter_etika: { title: 'Karakter & Etika', weightPct: 15 },
  disiplin_kemandirian: { title: 'Disiplin & Kemandirian', weightPct: 10 },
  sosial_kepemimpinan: { title: 'Sosial & Kepemimpinan', weightPct: 5 },
  kreativitas_pengembangan: { title: 'Kreativitas & Pengembangan', weightPct: 5 },
};

// Exact 30 aspect columns from YANG_INI_f93eb6b3.csv
export const KARAKTER_ASPEK_LIST: KarakterAspekDef[] = [
  { key: 'kedisiplinan', label: 'Kedisiplinan', group: 'disiplin_kemandirian' },
  { key: 'tanggung_jawab', label: 'Tanggung Jawab', group: 'disiplin_kemandirian' },
  { key: 'kesantunan', label: 'Kesantunan', group: 'karakter_etika' },
  { key: 'etika', label: 'Etika', group: 'karakter_etika' },
  { key: 'integritas', label: 'Integritas', group: 'karakter_etika' },
  { key: 'kerja_sama', label: 'Kerja Sama', group: 'sosial_kepemimpinan' },
  { key: 'partisipasi', label: 'Partisipasi', group: 'sosial_kepemimpinan' },
  { key: 'kerapian', label: 'Kerapian', group: 'disiplin_kemandirian' },
  { key: 'kebersihan', label: 'Kebersihan', group: 'disiplin_kemandirian' },
  { key: 'kreativitas', label: 'Kreativitas', group: 'kreativitas_pengembangan' },
  { key: 'inovasi', label: 'Inovasi', group: 'kreativitas_pengembangan' },
  { key: 'pengembangan_diri', label: 'Pengembangan Diri', group: 'kreativitas_pengembangan' },
  { key: 'kepemimpinan', label: 'Kepemimpinan', group: 'sosial_kepemimpinan' },
  { key: 'kemandirian', label: 'Kemandirian', group: 'disiplin_kemandirian' },
  { key: 'empati', label: 'Empati', group: 'karakter_etika' },
  { key: 'toleransi', label: 'Toleransi', group: 'karakter_etika' },
  { key: 'komunikasi', label: 'Komunikasi', group: 'sosial_kepemimpinan' },
  { key: 'ketekunan', label: 'Ketekunan', group: 'disiplin_kemandirian' },
  { key: 'religiusitas', label: 'Religiusitas', group: 'karakter_etika' },
  { key: 'nasionalisme', label: 'Nasionalisme', group: 'karakter_etika' },
  { key: 'kejujuran', label: 'Kejujuran', group: 'karakter_etika' },
  { key: 'inisiatif', label: 'Inisiatif', group: 'kreativitas_pengembangan' },
  { key: 'kepercayaan_diri', label: 'Kepercayaan Diri', group: 'kreativitas_pengembangan' },
  { key: 'pengendalian_diri', label: 'Pengendalian Diri', group: 'disiplin_kemandirian' },
  { key: 'sportivitas', label: 'Sportivitas', group: 'sosial_kepemimpinan' },
  { key: 'peduli_lingkungan', label: 'Peduli Lingkungan', group: 'sosial_kepemimpinan' },
  { key: 'gotong_royong', label: 'Gotong Royong', group: 'sosial_kepemimpinan' },
  { key: 'adaptabilitas', label: 'Adaptabilitas', group: 'kreativitas_pengembangan' },
  { key: 'manajemen_waktu', label: 'Manajemen Waktu', group: 'disiplin_kemandirian' },
  { key: 'literasi_digital', label: 'Literasi Digital', group: 'kreativitas_pengembangan' },
];

export const DEFAULT_KARAKTER_WEIGHTS: KarakterWeightConfig = {
  bobotKehadiran: 40,
  bobotKeuangan: 10,
  bobotAkademik: 15,
};

export const YANG_INI_CSV_HEADERS: string[] = [
  'Timestamp',
  'Nama Pengisi',
  'Kelas',
  'Nama Siswa',
  'NIS/ID Siswa',
  ...KARAKTER_ASPEK_LIST.map((a) => a.label),
  'Catatan Tambahan',
  'Kelurahan',
  'Status',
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
];

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

export function getPredikat(score: number): string {
  if (score >= 90) return 'A (Sangat Baik)';
  if (score >= 80) return 'B (Baik)';
  if (score >= 70) return 'C (Cukup)';
  return 'D (Perlu Pembinaan)';
}

export function computeKarakterMetrics(input: {
  aspek: Record<string, number>;
  skalaMax: 4 | 5 | 100;
  nilaiKehadiran: number;
  nilaiTabungan: number;
  nilaiKeuangan100: number;
  nilaiAkademik: number;
  weights: KarakterWeightConfig;
}) {
  const skalaMax = input.skalaMax === 4 || input.skalaMax === 100 ? input.skalaMax : 5;
  const sanitizedAspek: Record<string, number> = {};
  let skorMentahAspek = 0;

  const groupBuckets: Record<KarakterGroupKey, number[]> = {
    karakter_etika: [],
    disiplin_kemandirian: [],
    sosial_kepemimpinan: [],
    kreativitas_pengembangan: [],
  };

  for (const def of KARAKTER_ASPEK_LIST) {
    const rawVal = Number(input.aspek[def.key] ?? 0);
    const val = clamp(rawVal, 0, skalaMax);
    sanitizedAspek[def.key] = val;
    skorMentahAspek += val;
    groupBuckets[def.group].push(val);
  }

  const avgRatio = (vals: number[]) => {
    if (vals.length === 0) return 0;
    const sum = vals.reduce((a, b) => a + b, 0);
    return sum / (vals.length * skalaMax);
  };

  const karakterEtika15 = round2(avgRatio(groupBuckets.karakter_etika) * 15);
  const disiplinKemandirian10 = round2(avgRatio(groupBuckets.disiplin_kemandirian) * 10);
  const sosialKepemimpinan5 = round2(avgRatio(groupBuckets.sosial_kepemimpinan) * 5);
  const kreativitasPengembangan5 = round2(avgRatio(groupBuckets.kreativitas_pengembangan) * 5);

  const totalAspek35 =
    karakterEtika15 + disiplinKemandirian10 + sosialKepemimpinan5 + kreativitasPengembangan5;
  const nilaiAspek100 = round2((totalAspek35 / 35) * 100);

  const nilaiKehadiran = round2(clamp(Number(input.nilaiKehadiran ?? 0), 0, 100));
  const nilaiTabungan = round2(clamp(Number(input.nilaiTabungan ?? 0), 0, 100));
  const nilaiKeuangan100 = round2(clamp(Number(input.nilaiKeuangan100 ?? 0), 0, 100));
  const nilaiAkademik = round2(clamp(Number(input.nilaiAkademik ?? 0), 0, 100));

  const w = input.weights;
  const part65 =
    (nilaiKehadiran * w.bobotKehadiran) / 100 +
    (nilaiKeuangan100 * w.bobotKeuangan) / 100 +
    (nilaiAkademik * w.bobotAkademik) / 100;

  const nilaiKeseluruhan = round2(clamp(totalAspek35 + part65, 0, 100));
  const predikatAkhir = getPredikat(nilaiKeseluruhan);

  return {
    aspek: sanitizedAspek,
    skorMentahAspek: round2(skorMentahAspek),
    karakterEtika15,
    disiplinKemandirian10,
    sosialKepemimpinan5,
    kreativitasPengembangan5,
    nilaiAspek100,
    nilaiKehadiran,
    nilaiTabungan,
    nilaiKeuangan100,
    nilaiAkademik,
    nilaiKeseluruhan,
    predikatAkhir,
  };
}

export function recalculateKarakterEvaluations(
  list: KarakterEvaluation[],
  weights: KarakterWeightConfig
): KarakterEvaluation[] {
  const recomputed = list.map((item) => {
    const m = computeKarakterMetrics({
      aspek: item.aspek || {},
      skalaMax: item.skalaMax || 5,
      nilaiKehadiran: item.nilaiKehadiran,
      nilaiTabungan: item.nilaiTabungan,
      nilaiKeuangan100: item.nilaiKeuangan100,
      nilaiAkademik: item.nilaiAkademik,
      weights,
    });
    return {
      ...item,
      ...m,
    };
  });

  // Rank within each (kelas, tahunAjaran, semester)
  const groups = new Map<string, KarakterEvaluation[]>();
  for (const ev of recomputed) {
    const key = `${(ev.kelas || '-').toLowerCase()}::${ev.tahunAjaran}::${ev.semester}`;
    const bucket = groups.get(key) || [];
    bucket.push(ev);
    groups.set(key, bucket);
  }

  for (const bucket of groups.values()) {
    bucket.sort((a, b) => b.nilaiKeseluruhan - a.nilaiKeseluruhan);
    bucket.forEach((ev, idx) => {
      ev.rangking = idx + 1;
    });
  }

  return recomputed;
}
