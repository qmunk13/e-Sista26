export interface DuplicationAuditFinding {
  id: string;
  jenis: string;
  itemBermasalah: string;
  sumberCsv: string;
  solusiPerapian: string;
  tabelKanonikal: string;
}

export const DUPLICATION_AUDIT_FINDINGS: DuplicationAuditFinding[] = [
  {
    id: 'dup-ujian',
    jenis: 'Duplikasi Tabel',
    itemBermasalah: 'UJIAN (ID 37, 27 kolom) vs JADWAL_UJIAN (ID 106, 25 kolom) vs CBT_UJIAN (ID 163, 27 kolom)',
    sumberCsv: 'Baris 39, 106, 162',
    solusiPerapian:
      'Digabung menjadi satu tabel tunggal CBT_UJIAN sebagai master sesi & jadwal ujian agar tidak terjadi selisih data antar jadwal dan mesin CBT.',
    tabelKanonikal: 'CBT_UJIAN',
  },
  {
    id: 'dup-token',
    jenis: 'Duplikasi Tabel',
    itemBermasalah: 'TOKEN (ID 38, 11 kolom) vs CBT_TOKEN (ID 164, 11 kolom)',
    sumberCsv: 'Baris 40, 163',
    solusiPerapian:
      'Struktur kolom 100% identik. Dihapus duplikatnya dan disatukan ke CBT_TOKEN dengan relasi foreign key ke CBT_UJIAN.',
    tabelKanonikal: 'CBT_TOKEN',
  },
  {
    id: 'dup-soal-cols',
    jenis: 'Duplikasi Kolom',
    itemBermasalah:
      'SOAL (ID 39) memiliki 51 kolom dengan duplikasi nama kolom (Pertanyaan/SOAL_ID, LinkGambar/GAMBAR_URL, TipeSoal/TIPE, KunciJawaban/CorrectAnswer, tema Modul/TemaModul)',
    sumberCsv: 'Baris 41',
    solusiPerapian:
      'Dibersihkan menjadi skema kanonikal 20 kolom terstandar dengan dukungan KaTeX, gambar stimulus, dan gambar opsi A–E.',
    tabelKanonikal: 'CBT_SOAL',
  },
  {
    id: 'dup-hasil',
    jenis: 'Duplikasi Tabel',
    itemBermasalah: 'JAWABAN + DRAFT_JAWABAN + HASIL_UJIAN vs tabel lokal CBT',
    sumberCsv: 'Baris 42, 43, 45',
    solusiPerapian:
      'Diselaraskan ke arsitektur relasional CBT_SESI, CBT_JAWABAN (auto-save), dan CBT_HASIL yang langsung terhubung ke tabel induk SISWA.',
    tabelKanonikal: 'CBT_SESI / CBT_JAWABAN / CBT_HASIL',
  },
  {
    id: 'dup-peserta',
    jenis: 'Duplikasi Tabel',
    itemBermasalah: 'SISWA (NoPDKT, 99 kolom) terpisah dari daftar peserta CBT',
    sumberCsv: 'Baris 5',
    solusiPerapian:
      'Peserta CBT langsung membaca dari tabel induk SISWA (SISTA ROMBEL) tanpa perlu input ganda peserta.',
    tabelKanonikal: 'SISWA (Master Peserta Terpadu)',
  },
  {
    id: 'dup-uks-izin',
    jenis: 'Duplikasi Tabel',
    itemBermasalah: 'UKS vs UKS_REKAM_MEDIS & PERIZINAN vs IZIN_SAKIT_SISWA / IZIN_CUTI_GURU',
    sumberCsv: 'Baris 31-33, 84, 122',
    solusiPerapian:
      'Disatukan menjadi UKS_REKAM_MEDIS dan PERIZINAN_TERPADU menggunakan kolom TipePengaju (Siswa/Guru).',
    tabelKanonikal: 'UKS_REKAM_MEDIS & PERIZINAN',
  },
  {
    id: 'dup-berkas',
    jenis: 'Duplikasi Tabel',
    itemBermasalah: 'FILE vs ARSIP vs BERKAS_SISWA vs BERKAS_RAPOR',
    sumberCsv: 'Baris 67, 68, 159, 160',
    solusiPerapian:
      'Metadata berkas dikonsolidasikan di ARSIP_DOKUMEN dengan kolom Kategori (Rapor, Berkas Siswa, Surat, Umum).',
    tabelKanonikal: 'ARSIP_DOKUMEN',
  },
  {
    id: 'dup-id',
    jenis: 'Duplikasi ID Tabel',
    itemBermasalah:
      'ID Tabel bentrok: ID 4 (NOTIFIKASI & SISWA), ID 9 (KENAIKAN_KELAS & KELULUSAN), ID 43 (HASIL_UJIAN & TUGAS), ID 79–84 dipakai ganda, ID 11 & 161 hilang',
    sumberCsv: 'Kolom ID Tabel (Baris 4–163)',
    solusiPerapian:
      'Penomoran ulang sekuensial unik (001–152) agar sinkronisasi API/Sheet tidak pernah menimpa tabel lain.',
    tabelKanonikal: 'Seluruh Tabel Utama',
  },
  {
    id: 'dup-sidebar',
    jenis: 'Konflik Nomor Sidebar',
    itemBermasalah:
      'Nomor kategori sidebar bentrok: "3. SPMB" & "3. Akademik", "6. Penugasan" & "6. Kesehatan", "7. Keuangan" & "7. Tata Kelola", "9. Inventaris" & "9. Layanan Publik", "13. PENGATURAN" & "13. WhatsApp"',
    sumberCsv: 'Kolom Kategori / Sidebar',
    solusiPerapian:
      'Menghapus seluruh nomor kategori pada sidebar dan mengelompokkan menu berdasarkan domain kerja sekolah yang bersih.',
    tabelKanonikal: 'Navigasi Sidebar Bersih',
  },
  {
    id: 'new-yangini',
    jenis: 'Tabel Baru Belum Masuk',
    itemBermasalah:
      'YANG_INI.csv (50 kolom: 30 indikator karakter, bobot 15%/10%/5%/5%, Nilai Kehadiran, Nilai Tabungan, Predikat, Rangking) belum terdaftar di 163 sheet',
    sumberCsv: 'File YANG_INI_f93eb6b3.csv',
    solusiPerapian:
      'Diintegrasikan resmi sebagai tabel PENILAIAN_KARAKTER pada kategori Akademik & Penilaian, terhubung otomatis ke Absensi dan Tabungan Siswa.',
    tabelKanonikal: 'PENILAIAN_KARAKTER',
  },
];

export const CLEAN_SIDEBAR_CATEGORIES = [
  'Dashboard Utama',
  'Master Data & Rombel',
  'SPMB & Kesiswaan',
  'Akademik & Penilaian',
  'Ujian Online (CBT)',
  'Keuangan & Tabungan',
  'Bimbingan Konseling',
  'Dokumen & Administrasi',
  'Portal & Pengaturan',
] as const;

export const KARAKTER_ASPECT_GROUPS = [
  {
    key: 'karakter_etika',
    label: 'Karakter & Etika',
    weightPercent: 15,
    items: [
      'Kedisiplinan',
      'Tanggung Jawab',
      'Kesantunan',
      'Etika',
      'Integritas',
      'Kejujuran',
      'Religiusitas',
      'Nasionalisme',
      'Pengendalian Diri',
      'Sportivitas',
    ],
  },
  {
    key: 'disiplin_kemandirian',
    label: 'Disiplin & Kemandirian',
    weightPercent: 10,
    items: [
      'Kerapian',
      'Kebersihan',
      'Kemandirian',
      'Ketekunan',
      'Manajemen Waktu',
      'Peduli Lingkungan',
    ],
  },
  {
    key: 'sosial_kepemimpinan',
    label: 'Sosial & Kepemimpinan',
    weightPercent: 5,
    items: [
      'Kerja Sama',
      'Partisipasi',
      'Kepemimpinan',
      'Empati',
      'Toleransi',
      'Komunikasi',
      'Gotong Royong',
    ],
  },
  {
    key: 'kreativitas_pengembangan',
    label: 'Kreativitas & Pengembangan',
    weightPercent: 5,
    items: [
      'Kreativitas',
      'Inovasi',
      'Pengembangan Diri',
      'Inisiatif',
      'Kepercayaan Diri',
      'Adaptabilitas',
      'Literasi Digital',
    ],
  },
] as const;

export const ALL_30_KARAKTER_ASPECTS = KARAKTER_ASPECT_GROUPS.flatMap((g) => [...g.items]);
