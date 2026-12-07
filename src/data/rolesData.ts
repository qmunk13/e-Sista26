export type TabKey =
  | 'dashboard'
  | 'master-data'
  | 'spmb'
  | 'akademik'
  | 'silabus-materi'
  | 'elearning'
  | 'ujian-cbt'
  | 'penugasan'
  | 'keuangan'
  | 'bk'
  | 'ekskul-kokurikuler'
  | 'surat-menyurat'
  | 'school-chat'
  | 'berita-artikel'
  | 'penilaian-non-dapodik'
  | 'rapor-pendidikan'
  | 'laporan-siswa'
  | 'manajemen-rombel'
  | 'inspektor-sheet'
  | 'arsip-data'
  | 'struktur-organisasi'
  | 'jadwal-piket'
  | 'kesiswaan'
  | 'portal-publik'
  | 'portal-siswa'
  | 'portal-orang-tua'
  | 'pengaturan'
  | 'backup-hapus-data'
  | 'buku-administrasi'
  | 'manajemen-rapat'
  | 'website-sekolah'
  | 'organisasi-siswa'
  | 'pemilihan-umum'
  | 'komite-sekolah'
  | 'layanan-sosial-yatim'
  | 'pengaduan'
  | 'guru-pintar'
  | 'alat-pembelajaran';

export type AnyTabKey = TabKey | (string & {});

export interface GeneralActions {
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canExport: boolean;
  canApprove: boolean;
  canManageSettings: boolean;
  canManageUsers: boolean;
}

export interface UserRoleItem {
  id: string;
  namaRole: string;
  kategori: string;
  level: number;
  deskripsi: string;
  deskripsiAkses: string;
  badgeColor: string;
  defaultLandingTab: AnyTabKey;
  allowedTabs: AnyTabKey[];
  generalActions: GeneralActions;
}

const CORE_ALL_TABS: TabKey[] = [
  'dashboard',
  'master-data',
  'spmb',
  'akademik',
  'silabus-materi',
  'elearning',
  'ujian-cbt',
  'penugasan',
  'keuangan',
  'bk',
  'ekskul-kokurikuler',
  'surat-menyurat',
  'school-chat',
  'berita-artikel',
  'penilaian-non-dapodik',
  'rapor-pendidikan',
  'laporan-siswa',
  'manajemen-rombel',
  'inspektor-sheet',
  'arsip-data',
  'struktur-organisasi',
  'jadwal-piket',
  'kesiswaan',
  'portal-publik',
  'portal-siswa',
  'portal-orang-tua',
  'pengaturan',
];

const ACTIONS_FULL: GeneralActions = {
  canCreate: true,
  canEdit: true,
  canDelete: true,
  canExport: true,
  canApprove: true,
  canManageSettings: true,
  canManageUsers: true,
};

const ACTIONS_MANAGER: GeneralActions = {
  canCreate: true,
  canEdit: true,
  canDelete: false,
  canExport: true,
  canApprove: true,
  canManageSettings: false,
  canManageUsers: false,
};

const ACTIONS_STAFF: GeneralActions = {
  canCreate: true,
  canEdit: true,
  canDelete: false,
  canExport: true,
  canApprove: false,
  canManageSettings: false,
  canManageUsers: false,
};

const ACTIONS_READ_EXPORT: GeneralActions = {
  canCreate: false,
  canEdit: false,
  canDelete: false,
  canExport: true,
  canApprove: false,
  canManageSettings: false,
  canManageUsers: false,
};

const ACTIONS_READ_ONLY: GeneralActions = {
  canCreate: false,
  canEdit: false,
  canDelete: false,
  canExport: false,
  canApprove: false,
  canManageSettings: false,
  canManageUsers: false,
};

export const ALL_32_ROLES: UserRoleItem[] = [
  {
    id: 'RL-001',
    namaRole: 'SUPERADMIN',
    kategori: 'Sistem & Yayasan',
    level: 1,
    deskripsi: 'Pemegang kendali penuh seluruh modul SISTA ROMBEL, CBT, RBAC, dan konfigurasi server.',
    deskripsiAkses: 'Akses penuh seluruh modul dan aksi sistem.',
    badgeColor: 'bg-rose-50 text-rose-700 border-rose-200',
    defaultLandingTab: 'dashboard',
    allowedTabs: CORE_ALL_TABS,
    generalActions: ACTIONS_FULL,
  },
  {
    id: 'RL-002',
    namaRole: 'KETUA_YAYASAN',
    kategori: 'Sistem & Yayasan',
    level: 1,
    deskripsi: 'Pimpinan tertinggi yayasan untuk pengawasan strategis, keuangan, dan evaluasi mutu.',
    deskripsiAkses: 'Akses baca eksekutif lintas seluruh modul.',
    badgeColor: 'bg-amber-50 text-amber-800 border-amber-200',
    defaultLandingTab: 'dashboard',
    allowedTabs: [
      'dashboard',
      'master-data',
      'akademik',
      'keuangan',
      'rapor-pendidikan',
      'laporan-siswa',
      'penilaian-non-dapodik',
      'portal-publik',
    ],
    generalActions: { ...ACTIONS_READ_EXPORT, canApprove: true },
  },
  {
    id: 'RL-003',
    namaRole: 'ADMIN',
    kategori: 'Sistem & Yayasan',
    level: 2,
    deskripsi: 'Administrator operasional sekolah pengelola master data, CBT, dan pengguna.',
    deskripsiAkses: 'Akses operasional penuh modul sekolah.',
    badgeColor: 'bg-sky-50 text-sky-700 border-sky-200',
    defaultLandingTab: 'dashboard',
    allowedTabs: CORE_ALL_TABS,
    generalActions: ACTIONS_FULL,
  },
  {
    id: 'RL-004',
    namaRole: 'SYSTEM_ADMINISTRATOR',
    kategori: 'Teknologi & Infrastruktur',
    level: 2,
    deskripsi: 'Pengelola integrasi Spreadsheet, backup database, dan audit sistem.',
    deskripsiAkses: 'Akses penuh konfigurasi & audit skema.',
    badgeColor: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    defaultLandingTab: 'dashboard',
    allowedTabs: [
      'dashboard',
      'master-data',
      'inspektor-sheet',
      'rapor-pendidikan',
      'arsip-data',
      'pengaturan',
      'backup-hapus-data',
    ],
    generalActions: ACTIONS_FULL,
  },
  {
    id: 'RL-005',
    namaRole: 'DEVELOPER',
    kategori: 'Teknologi & Infrastruktur',
    level: 2,
    deskripsi: 'Pengembang sistem dan integrasi GAS/API sekolah.',
    deskripsiAkses: 'Akses penuh modul dan skema database.',
    badgeColor: 'bg-slate-100 text-slate-700 border-slate-300',
    defaultLandingTab: 'dashboard',
    allowedTabs: CORE_ALL_TABS,
    generalActions: ACTIONS_FULL,
  },
  {
    id: 'RL-006',
    namaRole: 'TECHNICAL_SUPPORT',
    kategori: 'Teknologi & Infrastruktur',
    level: 2,
    deskripsi: 'Dukungan teknis perangkat ujian CBT, jaringan, dan troubleshooting akun.',
    deskripsiAkses: 'Akses monitoring teknis, CBT, dan pengaturan.',
    badgeColor: 'bg-teal-50 text-teal-700 border-teal-200',
    defaultLandingTab: 'ujian-cbt',
    allowedTabs: ['dashboard', 'ujian-cbt', 'inspektor-sheet', 'pengaturan'],
    generalActions: ACTIONS_STAFF,
  },
  {
    id: 'RL-007',
    namaRole: 'PENGURUS_YAYASAN',
    kategori: 'Sistem & Yayasan',
    level: 2,
    deskripsi: 'Pengurus harian yayasan memantau laporan akademik dan keuangan.',
    deskripsiAkses: 'Akses laporan dan persetujuan yayasan.',
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
    defaultLandingTab: 'dashboard',
    allowedTabs: ['dashboard', 'master-data', 'keuangan', 'laporan-siswa'],
    generalActions: ACTIONS_READ_EXPORT,
  },
  {
    id: 'RL-008',
    namaRole: 'PENGAWAS_YAYASAN',
    kategori: 'Sistem & Yayasan',
    level: 2,
    deskripsi: 'Pengawas mutu pendidikan dan audit kepatuhan operasional rombel.',
    deskripsiAkses: 'Akses audit data, rapor pendidikan, dan laporan siswa.',
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    defaultLandingTab: 'dashboard',
    allowedTabs: [
      'dashboard',
      'akademik',
      'keuangan',
      'rapor-pendidikan',
      'laporan-siswa',
      'arsip-data',
    ],
    generalActions: ACTIONS_READ_EXPORT,
  },
  {
    id: 'RL-009',
    namaRole: 'KEPALA_SEKOLAH',
    kategori: 'Pimpinan Sekolah',
    level: 2,
    deskripsi: 'Kepala Sekolah dengan wewenang supervisi akademik, CBT, dan otorisasi laporan.',
    deskripsiAkses: 'Akses penuh operasional manajemen sekolah.',
    badgeColor: 'bg-blue-50 text-blue-800 border-blue-200',
    defaultLandingTab: 'dashboard',
    allowedTabs: CORE_ALL_TABS,
    generalActions: ACTIONS_MANAGER,
  },
  {
    id: 'RL-010',
    namaRole: 'WAKASEK_KURIKULUM',
    kategori: 'Pimpinan Sekolah',
    level: 3,
    deskripsi: 'Wakil Kepala Bidang Kurikulum, jadwal KBM, silabus, dan pelaksanaan ujian CBT.',
    deskripsiAkses: 'Akses penuh akademik, CBT, silabus, dan rapor.',
    badgeColor: 'bg-sky-50 text-sky-700 border-sky-200',
    defaultLandingTab: 'akademik',
    allowedTabs: [
      'dashboard',
      'master-data',
      'akademik',
      'silabus-materi',
      'elearning',
      'penugasan',
      'ujian-cbt',
      'rapor-pendidikan',
      'laporan-siswa',
      'penilaian-non-dapodik',
    ],
    generalActions: ACTIONS_MANAGER,
  },
  {
    id: 'RL-011',
    namaRole: 'WAKASEK_KESISWAAN',
    kategori: 'Pimpinan Sekolah',
    level: 3,
    deskripsi: 'Wakil Kepala Bidang Kesiswaan, SPMB, ekskul, OSIS, dan kedisiplinan siswa.',
    deskripsiAkses: 'Akses SPMB, kesiswaan, BK, ekskul, dan karakter.',
    badgeColor: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    defaultLandingTab: 'spmb',
    allowedTabs: [
      'dashboard',
      'master-data',
      'spmb',
      'kesiswaan',
      'bk',
      'ekskul-kokurikuler',
      'penilaian-non-dapodik',
      'jadwal-piket',
    ],
    generalActions: ACTIONS_MANAGER,
  },
  {
    id: 'RL-012',
    namaRole: 'WAKASEK_SARPRAS',
    kategori: 'Pimpinan Sekolah',
    level: 3,
    deskripsi: 'Wakil Kepala Bidang Administrasi, persuratan, dan dokumentasi sekolah.',
    deskripsiAkses: 'Akses surat menyurat dan arsip dokumen sekolah.',
    badgeColor: 'bg-orange-50 text-orange-700 border-orange-200',
    defaultLandingTab: 'dashboard',
    allowedTabs: ['dashboard', 'surat-menyurat', 'buku-administrasi', 'arsip-data'],
    generalActions: ACTIONS_MANAGER,
  },
  {
    id: 'RL-013',
    namaRole: 'WAKASEK_HUMAS',
    kategori: 'Pimpinan Sekolah',
    level: 3,
    deskripsi: 'Wakil Kepala Bidang Humas, portal publik, berita sekolah, dan pesan WA.',
    deskripsiAkses: 'Akses portal publik, mading berita, dan komunikasi.',
    badgeColor: 'bg-teal-50 text-teal-700 border-teal-200',
    defaultLandingTab: 'portal-publik',
    allowedTabs: [
      'dashboard',
      'spmb',
      'portal-publik',
      'berita-artikel',
      'school-chat',
      'surat-menyurat',
      'website-sekolah',
    ],
    generalActions: ACTIONS_MANAGER,
  },
  {
    id: 'RL-014',
    namaRole: 'KTU',
    kategori: 'Administrasi & Keuangan',
    level: 3,
    deskripsi: 'Kepala Tata Usaha pengelola persuratan, kepegawaian, arsip, dan administrasi.',
    deskripsiAkses: 'Akses administrasi, master data, dan arsip.',
    badgeColor: 'bg-slate-100 text-slate-800 border-slate-300',
    defaultLandingTab: 'surat-menyurat',
    allowedTabs: [
      'dashboard',
      'master-data',
      'spmb',
      'keuangan',
      'surat-menyurat',
      'arsip-data',
      'laporan-siswa',
    ],
    generalActions: ACTIONS_MANAGER,
  },
  {
    id: 'RL-015',
    namaRole: 'OPERATOR',
    kategori: 'Administrasi & Keuangan',
    level: 3,
    deskripsi: 'Operator Dapodik & sinkronisasi master rombel dengan Google Spreadsheet.',
    deskripsiAkses: 'Akses penuh data siswa, rombel, dan inspektor skema.',
    badgeColor: 'bg-blue-50 text-blue-700 border-blue-200',
    defaultLandingTab: 'master-data',
    allowedTabs: [
      'dashboard',
      'master-data',
      'spmb',
      'manajemen-rombel',
      'inspektor-sheet',
      'ujian-cbt',
      'rapor-pendidikan',
      'laporan-siswa',
    ],
    generalActions: ACTIONS_FULL,
  },
  {
    id: 'RL-016',
    namaRole: 'TU',
    kategori: 'Administrasi & Keuangan',
    level: 4,
    deskripsi: 'Staf Tata Usaha layanan administrasi siswa, berkas, dan surat menyurat.',
    deskripsiAkses: 'Akses input dan cetak dokumen administrasi.',
    badgeColor: 'bg-slate-50 text-slate-700 border-slate-200',
    defaultLandingTab: 'surat-menyurat',
    allowedTabs: [
      'dashboard',
      'master-data',
      'spmb',
      'surat-menyurat',
      'arsip-data',
    ],
    generalActions: ACTIONS_STAFF,
  },
  {
    id: 'RL-017',
    namaRole: 'BENDAHARA',
    kategori: 'Administrasi & Keuangan',
    level: 3,
    deskripsi: 'Bendahara pengelola tagihan, pembayaran SPP, kas masuk/keluar, dan tabungan.',
    deskripsiAkses: 'Akses penuh modul keuangan dan laporan transaksi.',
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    defaultLandingTab: 'keuangan',
    allowedTabs: [
      'dashboard',
      'master-data',
      'keuangan',
      'penilaian-non-dapodik',
      'laporan-siswa',
      'arsip-data',
    ],
    generalActions: { ...ACTIONS_FULL, canManageSettings: false, canManageUsers: false },
  },
  {
    id: 'RL-018',
    namaRole: 'KASIR',
    kategori: 'Administrasi & Keuangan',
    level: 4,
    deskripsi: 'Kasir loket penerimaan pembayaran tagihan siswa dan setoran tabungan.',
    deskripsiAkses: 'Akses transaksi pembayaran harian dan kuitansi.',
    badgeColor: 'bg-green-50 text-green-700 border-green-200',
    defaultLandingTab: 'keuangan',
    allowedTabs: ['dashboard', 'keuangan', 'laporan-siswa'],
    generalActions: ACTIONS_STAFF,
  },
  {
    id: 'RL-019',
    namaRole: 'GURU',
    kategori: 'Pendidik & Tenaga Kependidikan',
    level: 4,
    deskripsi: 'Guru mata pelajaran pengelola KBM, materi, penugasan, bank soal CBT, dan nilai.',
    deskripsiAkses: 'Akses akademik, penugasan, silabus, dan CBT.',
    badgeColor: 'bg-sky-50 text-sky-700 border-sky-200',
    defaultLandingTab: 'akademik',
    allowedTabs: [
      'dashboard',
      'akademik',
      'penugasan',
      'silabus-materi',
      'elearning',
      'ujian-cbt',
      'penilaian-non-dapodik',
      'rapor-pendidikan',
      'jadwal-piket',
      'laporan-siswa',
    ],
    generalActions: ACTIONS_STAFF,
  },
  {
    id: 'RL-020',
    namaRole: 'WALI_KELAS',
    kategori: 'Pendidik & Tenaga Kependidikan',
    level: 4,
    deskripsi: 'Wali kelas pemantau absensi harian, penilaian karakter, rapor, dan pembinaan rombel.',
    deskripsiAkses: 'Akses kelas binaan, absensi, nilai, karakter, dan BK.',
    badgeColor: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    defaultLandingTab: 'akademik',
    allowedTabs: [
      'dashboard',
      'master-data',
      'akademik',
      'penugasan',
      'ujian-cbt',
      'penilaian-non-dapodik',
      'rapor-pendidikan',
      'bk',
      'laporan-siswa',
    ],
    generalActions: { ...ACTIONS_STAFF, canApprove: true },
  },
  {
    id: 'RL-021',
    namaRole: 'BK',
    kategori: 'Pendidik & Tenaga Kependidikan',
    level: 4,
    deskripsi: 'Guru Bimbingan Konseling pengelola catatan konseling, poin pelanggaran, dan prestasi.',
    deskripsiAkses: 'Akses penuh BK, karakter siswa, dan laporan.',
    badgeColor: 'bg-rose-50 text-rose-700 border-rose-200',
    defaultLandingTab: 'bk',
    allowedTabs: ['dashboard', 'bk', 'penilaian-non-dapodik', 'kesiswaan', 'laporan-siswa'],
    generalActions: { ...ACTIONS_STAFF, canDelete: true },
  },
  {
    id: 'RL-022',
    namaRole: 'PUSTAKAWAN',
    kategori: 'Layanan & Penunjang',
    level: 4,
    deskripsi: 'Pengelola arsip dokumen, silabus pembelajaran, dan buku administrasi.',
    deskripsiAkses: 'Akses silabus materi, buku administrasi, dan arsip data.',
    badgeColor: 'bg-teal-50 text-teal-700 border-teal-200',
    defaultLandingTab: 'dashboard',
    allowedTabs: ['dashboard', 'silabus-materi', 'buku-administrasi', 'arsip-data'],
    generalActions: ACTIONS_STAFF,
  },
  {
    id: 'RL-023',
    namaRole: 'PETUGAS_UKS',
    kategori: 'Layanan & Penunjang',
    level: 4,
    deskripsi: 'Petugas penunjang layanan kesehatan & kesiswaan sekolah.',
    deskripsiAkses: 'Akses data kesiswaan dan laporan siswa.',
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    defaultLandingTab: 'dashboard',
    allowedTabs: ['dashboard', 'kesiswaan', 'laporan-siswa'],
    generalActions: ACTIONS_STAFF,
  },
  {
    id: 'RL-024',
    namaRole: 'INVENTARIS',
    kategori: 'Layanan & Penunjang',
    level: 4,
    deskripsi: 'Petugas penunjang buku administrasi dan arsip data sekolah.',
    deskripsiAkses: 'Akses buku administrasi dan arsip data.',
    badgeColor: 'bg-orange-50 text-orange-700 border-orange-200',
    defaultLandingTab: 'dashboard',
    allowedTabs: ['dashboard', 'buku-administrasi', 'arsip-data'],
    generalActions: { ...ACTIONS_STAFF, canDelete: true },
  },
  {
    id: 'RL-025',
    namaRole: 'ADMIN_CBT',
    kategori: 'Teknologi & Infrastruktur',
    level: 3,
    deskripsi: 'Proktor dan Administrator CBT pengelola jadwal ujian, token PIN, soal KaTeX, dan monitoring.',
    deskripsiAkses: 'Akses penuh modul Ujian Online (CBT) dan hasil.',
    badgeColor: 'bg-blue-50 text-blue-700 border-blue-200',
    defaultLandingTab: 'ujian-cbt',
    allowedTabs: [
      'dashboard',
      'ujian-cbt',
      'master-data',
      'akademik',
      'rapor-pendidikan',
      'laporan-siswa',
      'penilaian-non-dapodik',
    ],
    generalActions: { ...ACTIONS_FULL, canManageSettings: false, canManageUsers: false },
  },
  {
    id: 'RL-026',
    namaRole: 'SISWA',
    kategori: 'Peserta Didik & Wali',
    level: 5,
    deskripsi: 'Peserta didik untuk mengikuti ujian CBT, melihat nilai, tugas, absensi, dan tabungan.',
    deskripsiAkses: 'Akses khusus Portal Siswa dan ruang ujian CBT.',
    badgeColor: 'bg-sky-50 text-sky-700 border-sky-200',
    defaultLandingTab: 'portal-siswa',
    allowedTabs: ['portal-siswa', 'ujian-cbt', 'penugasan', 'elearning'],
    generalActions: ACTIONS_READ_ONLY,
  },
  {
    id: 'RL-027',
    namaRole: 'ORANG_TUA',
    kategori: 'Peserta Didik & Wali',
    level: 5,
    deskripsi: 'Wali murid pemantau kehadiran, perkembangan karakter, nilai akademik, dan tagihan anak.',
    deskripsiAkses: 'Akses khusus Portal Orang Tua (read-only).',
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
    defaultLandingTab: 'portal-orang-tua',
    allowedTabs: ['portal-orang-tua', 'laporan-siswa'],
    generalActions: ACTIONS_READ_EXPORT,
  },
  {
    id: 'RL-028',
    namaRole: 'ALUMNI',
    kategori: 'Peserta Didik & Wali',
    level: 5,
    deskripsi: 'Alumni rombel untuk akses arsip ijazah/SKL dan portal publik.',
    deskripsiAkses: 'Akses arsip kelulusan dan portal publik.',
    badgeColor: 'bg-slate-100 text-slate-700 border-slate-200',
    defaultLandingTab: 'portal-publik',
    allowedTabs: ['dashboard', 'portal-publik', 'arsip-data', 'berita-artikel'],
    generalActions: ACTIONS_READ_ONLY,
  },
  {
    id: 'RL-029',
    namaRole: 'VENDOR',
    kategori: 'Mitra & Publik',
    level: 6,
    deskripsi: 'Mitra layanan dan penyedia kebutuhan program pendidikan yang berkolaborasi dengan sekolah.',
    deskripsiAkses: 'Akses terbatas dashboard dan portal publik.',
    badgeColor: 'bg-orange-50 text-orange-700 border-orange-200',
    defaultLandingTab: 'dashboard',
    allowedTabs: ['dashboard', 'portal-publik'],
    generalActions: { ...ACTIONS_READ_ONLY, canCreate: true },
  },
  {
    id: 'RL-030',
    namaRole: 'GUEST',
    kategori: 'Mitra & Publik',
    level: 6,
    deskripsi: 'Pengunjung tamu yang hanya dapat melihat informasi publik dan mading sekolah.',
    deskripsiAkses: 'Akses baca portal publik dan berita sekolah.',
    badgeColor: 'bg-slate-50 text-slate-600 border-slate-200',
    defaultLandingTab: 'portal-publik',
    allowedTabs: ['portal-publik', 'berita-artikel'],
    generalActions: ACTIONS_READ_ONLY,
  },
  {
    id: 'RL-031',
    namaRole: 'CALON_SISWA',
    kategori: 'Mitra & Publik',
    level: 6,
    deskripsi: 'Pendaftar baru SPMB untuk mengisi formulir dan mengecek status seleksi.',
    deskripsiAkses: 'Akses pendaftaran SPMB dan pengumuman publik.',
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
    defaultLandingTab: 'spmb',
    allowedTabs: ['spmb', 'portal-publik'],
    generalActions: { ...ACTIONS_READ_ONLY, canCreate: true, canEdit: true },
  },
  {
    id: 'RL-032',
    namaRole: 'ORTU_CALON_SISWA',
    kategori: 'Mitra & Publik',
    level: 6,
    deskripsi: 'Orang tua/wali calon peserta didik untuk memantau proses pendaftaran SPMB.',
    deskripsiAkses: 'Akses informasi SPMB dan portal publik.',
    badgeColor: 'bg-amber-50 text-amber-800 border-amber-200',
    defaultLandingTab: 'spmb',
    allowedTabs: ['spmb', 'portal-publik'],
    generalActions: { ...ACTIONS_READ_ONLY, canCreate: true },
  },
];

export function getRoleById(roleId: string): UserRoleItem {
  const clean = String(roleId || '').trim().toUpperCase();
  return ALL_32_ROLES.find((r) => r.id === clean) || ALL_32_ROLES[0];
}

export function getRoleByName(roleName: string): UserRoleItem {
  const clean = String(roleName || '').trim().toUpperCase();
  return (
    ALL_32_ROLES.find(
      (r) => r.namaRole === clean || r.id === clean
    ) || ALL_32_ROLES[0]
  );
}
