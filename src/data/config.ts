export const DEPRECATED_GAS_PATTERNS: string[] = [
  'AKfycbxDummyDeprecated',
  'citapen',
  'example.com',
];

export const GOOGLE_DRIVE_FOLDERS = {
  ROOT_SISTA: '17aeDN26Y-c72JgfmUEfULb6MiPnv1yH0',
  F01_BERKAS_SISWA_AKTIF: '17aeDN26Y-c72JgfmUEfULb6MiPnv1yH0',
  F02_PAS_FOTO_SISWA: '17aeDN26Y-c72JgfmUEfULb6MiPnv1yH0',
  F03_BERKAS_GURU_GTK: '17aeDN26Y-c72JgfmUEfULb6MiPnv1yH0',
  F04_SPMB_PENDAFTAR: '17aeDN26Y-c72JgfmUEfULb6MiPnv1yH0',
  F05_MODUL_KURIKULUM: '1xaf825icvAaXO7T1YtxjbWQQw-sud_t0',
  F06_SOAL_CBT_MEDIA: '1xaf825icvAaXO7T1YtxjbWQQw-sud_t0',
  F07_BUKTI_KEUANGAN: '17aeDN26Y-c72JgfmUEfULb6MiPnv1yH0',
  F08_SURAT_MENYURAT: '17aeDN26Y-c72JgfmUEfULb6MiPnv1yH0',
  F09_SARPRAS_ASET: '17aeDN26Y-c72JgfmUEfULb6MiPnv1yH0',
  F10_UKS_KONSELING: '17aeDN26Y-c72JgfmUEfULb6MiPnv1yH0',
  F11_MADING_PUBLIK: '17aeDN26Y-c72JgfmUEfULb6MiPnv1yH0',
  F12_RAPOR_DAN_LEGER_NILAI: '17aeDN26Y-c72JgfmUEfULb6MiPnv1yH0',
} as const;

export const DEFAULT_APP_CONFIG = {
  scriptUrl: '',
  gasUrl: '',
  spreadsheetId: '1hnVXY-ZoD__91QJD9257nKMpTefeq-n4MMCDNAaza7E',
  folderId: '17aeDN26Y-c72JgfmUEfULb6MiPnv1yH0',
  folderIdPdf: '17aeDN26Y-c72JgfmUEfULb6MiPnv1yH0',
  folderSiswaId: '17aeDN26Y-c72JgfmUEfULb6MiPnv1yH0',
  folderModulId: '1xaf825icvAaXO7T1YtxjbWQQw-sud_t0',
  folderModulUrl: 'https://drive.google.com/drive/folders/1xaf825icvAaXO7T1YtxjbWQQw-sud_t0',
  folderRaporId: '17aeDN26Y-c72JgfmUEfULb6MiPnv1yH0',
  appName: 'SISTA ROMBEL',
  schoolName: 'ROMBEL KARANG TARUNA KECAMATAN TAMBORA',
  namaSekolah: 'ROMBEL KARANG TARUNA KECAMATAN TAMBORA',
  schoolLogoUrl: '/logo-rombel.png',
  logoUrl: '/logo-rombel.png',
  tahunPelajaran: '2026/2027',
  semester: 'Ganjil',
  adminUsername: 'superadmin',
  adminPassword: '',
  alamat: 'Jl. Tambora Raya, Kel. Tambora, Kec. Tambora, Jakarta Barat',
  kecamatan: 'Tambora',
  kabupaten: 'Jakarta Barat',
  provinsi: 'DKI Jakarta',
  kodePos: '11220',
};

export function isDeprecatedGasUrl(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = String(url).trim();
  if (!trimmed) return false;
  return DEPRECATED_GAS_PATTERNS.some((pat) =>
    trimmed.toLowerCase().includes(pat.toLowerCase())
  );
}

export function normalizeProductionGasUrl(url?: string | null): string {
  const trimmed = String(url || '').trim();
  if (!trimmed || isDeprecatedGasUrl(trimmed)) {
    return DEFAULT_APP_CONFIG.scriptUrl;
  }
  return trimmed;
}
