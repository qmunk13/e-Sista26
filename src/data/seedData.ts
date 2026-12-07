import {
  ActivityLog,
  AppConfig,
  DataMasterKey,
  Exam,
  ExamResponse,
  GenericRecord,
  ImageAsset,
  Question,
  SidebarModuleKey,
  UserAccount
} from '../types/index';
import { DATA_MASTER_SCHEMAS, SIDEBAR_MODULE_SCHEMAS, SISWA_COLUMNS } from './schemas';

export const ASSETS = {
  campusBg: '/src/assets/images/school_campus_bg_1796411764178.jpg',
  emblemLogo: '/src/assets/images/school_emblem_logo_1796411764736.jpg',
  studentPhoto1: '/src/assets/images/student_photo_1_1796411764392.jpg',
  studentPhoto2: '/src/assets/images/student_photo_2_1796411764435.jpg',
  studentPhoto3: '/src/assets/images/student_photo_3_1796411765187.jpg',
  studentPhoto4: '/src/assets/images/student_photo_4_1796411765301.jpg'
};

export const INITIAL_CONFIG: AppConfig = {
  appName: 'SISTA ROMBEL',
  appSubtitle: 'Sistem Ujian Online & Manajemen Sekolah Terintegrasi',
  appLogo: ASSETS.emblemLogo,
  appBackground: ASSETS.campusBg,
  showExamResult: true
};

export const INITIAL_USERS: UserAccount[] = [
  {
    id: 'ADM-001',
    username: 'Admin Utama',
    password: '123',
    role: 'Admin',
    class: '-',
    isActive: true,
    hasLoggedIn: true
  },
  {
    id: 'GURU-01',
    username: 'Budi Hartono, S.Pd',
    password: '123',
    role: 'Guru',
    class: 'Matematika:Kelas 4, IPA:Kelas 4, Bahasa Indonesia:Kelas 5, Pemrograman Dasar:XII-RPL',
    isActive: true,
    hasLoggedIn: true
  },
  {
    id: 'SIS-001',
    username: 'Ahmad Rizky Pratama',
    password: '123',
    role: 'Siswa',
    class: 'Kelas 4',
    isActive: true,
    photoUrl: ASSETS.studentPhoto1,
    nisn: '0145112201',
    hasLoggedIn: true
  },
  {
    id: 'SIS-002',
    username: 'Siti Aisyah Putri',
    password: '123',
    role: 'Siswa',
    class: 'Kelas 4',
    isActive: true,
    photoUrl: ASSETS.studentPhoto2,
    nisn: '0145112202',
    hasLoggedIn: true
  },
  {
    id: 'SIS-003',
    username: 'Nadia Kusuma Wardani',
    password: '123',
    role: 'Siswa',
    class: 'Kelas 4',
    isActive: true,
    photoUrl: ASSETS.studentPhoto3,
    nisn: '0145112203',
    hasLoggedIn: true
  },
  {
    id: 'SIS-004',
    username: 'Dimas Aditya Nugroho',
    password: '123',
    role: 'Siswa',
    class: 'Kelas 4',
    isActive: true,
    photoUrl: ASSETS.studentPhoto4,
    nisn: '0145112204',
    hasLoggedIn: false
  },
  {
    id: 'SIS-005',
    username: 'Fajar Ramadhan',
    password: '123',
    role: 'Siswa',
    class: 'Kelas 5',
    isActive: true,
    photoUrl: ASSETS.studentPhoto1,
    nisn: '0135112205',
    hasLoggedIn: true
  },
  {
    id: 'SIS-006',
    username: 'Zahra Salsabila',
    password: '123',
    role: 'Siswa',
    class: 'Kelas 5',
    isActive: true,
    photoUrl: ASSETS.studentPhoto2,
    nisn: '0135112206',
    hasLoggedIn: true
  },
  {
    id: 'SIS-007',
    username: 'Raka Mahendra',
    password: '123',
    role: 'Siswa',
    class: 'XII-RPL',
    isActive: true,
    photoUrl: ASSETS.studentPhoto4,
    nisn: '0085112207',
    hasLoggedIn: true
  },
  {
    id: 'SIS-008',
    username: 'Citra Dewi Lestari',
    password: '123',
    role: 'Siswa',
    class: 'XII-RPL',
    isActive: true,
    photoUrl: ASSETS.studentPhoto3,
    nisn: '0085112208',
    hasLoggedIn: false
  }
];

export const INITIAL_EXAMS: Exam[] = [
  {
    id: 'EXM-MTK-K4',
    subject: 'Matematika',
    class: 'Kelas 4',
    date: '2026-12-04T07:30',
    endDate: '2026-12-20T16:00',
    duration: 60,
    pin: '12345',
    status: 'Aktif',
    jenisUjian: 'UAS / SAS',
    shuffleConfig: { PG: false, PG_KOMPLEKS: false, BS: false, JODOH: false, Esai: false }
  },
  {
    id: 'EXM-IPA-K4',
    subject: 'IPA',
    class: 'Kelas 4',
    date: '2026-12-04T09:30',
    endDate: '2026-12-20T16:00',
    duration: 60,
    pin: '23456',
    status: 'Aktif',
    jenisUjian: 'UAS / SAS',
    shuffleConfig: { PG: true, PG_KOMPLEKS: false, BS: false, JODOH: false, Esai: false }
  },
  {
    id: 'EXM-BIN-K5',
    subject: 'Bahasa Indonesia',
    class: 'Kelas 5',
    date: '2026-12-04T08:00',
    endDate: '2026-12-20T17:00',
    duration: 75,
    pin: '34567',
    status: 'Aktif',
    jenisUjian: 'UTS / STS',
    shuffleConfig: { PG: false, PG_KOMPLEKS: false, BS: false, JODOH: false, Esai: false }
  },
  {
    id: 'EXM-RPL-12',
    subject: 'Pemrograman Dasar',
    class: 'XII-RPL',
    date: '2026-12-04T10:00',
    endDate: '2026-12-20T18:00',
    duration: 90,
    pin: '45678',
    status: 'Aktif',
    jenisUjian: 'Try Out',
    shuffleConfig: { PG: true, PG_KOMPLEKS: true, BS: false, JODOH: false, Esai: false }
  }
];

export const INITIAL_QUESTIONS: Question[] = [
  {
    id: 'Q-MTK-01',
    examId: 'EXM-MTK-K4',
    type: 'PG',
    content: 'Hasil dari 24 x 5 adalah...',
    options: ['100', '110', '120', '125', '140'],
    key: '120',
    isRequired: true,
    point: 20
  },
  {
    id: 'Q-MTK-02',
    examId: 'EXM-MTK-K4',
    type: 'PG_KOMPLEKS',
    content: 'Manakah di antara bilangan berikut yang merupakan bilangan prima?',
    options: ['2', '4', '7', '9', '11'],
    key: JSON.stringify(['A', 'C', 'E']),
    isRequired: true,
    point: 20
  },
  {
    id: 'Q-MTK-03',
    examId: 'EXM-MTK-K4',
    type: 'BS',
    content: 'Tentukan benar atau salah pernyataan geometri berikut:',
    options: [
      'Persegi memiliki 4 sisi yang sama panjang.',
      'Segitiga sama sisi memiliki total sudut 360 derajat.',
      'Keliling persegi dengan sisi 5 cm adalah 20 cm.'
    ],
    key: JSON.stringify({ '0': 'Benar', '1': 'Salah', '2': 'Benar' }),
    isRequired: true,
    point: 20
  },
  {
    id: 'Q-MTK-04',
    examId: 'EXM-MTK-K4',
    type: 'JODOH',
    content: 'Pasangkan operasi hitung dengan hasil yang tepat:',
    options: [
      { q: '15 + 25', a: '40' },
      { q: '64 / 8', a: '8' },
      { q: '9 x 7', a: '63' }
    ],
    key: 'Auto-Check',
    isRequired: true,
    point: 20
  },
  {
    id: 'Q-MTK-05',
    examId: 'EXM-MTK-K4',
    type: 'Esai',
    content: 'Sebuah kebun berbentuk persegi panjang memiliki panjang 12 m dan lebar 8 m. Hitunglah luas dan keliling kebun tersebut beserta langkah penyelesaiannya!',
    options: [],
    key: 'Luas = 12 x 8 = 96 m2, Keliling = 2 x (12 + 8) = 40 m',
    isRequired: true,
    point: 20
  },
  {
    id: 'Q-IPA-01',
    examId: 'EXM-IPA-K4',
    type: 'PG',
    content: 'Bagian tumbuhan yang berfungsi menyerap air dan mineral dari dalam tanah adalah...',
    options: ['Daun', 'Batang', 'Akar', 'Bunga', 'Buah'],
    key: 'Akar',
    isRequired: true,
    point: 25
  },
  {
    id: 'Q-IPA-02',
    examId: 'EXM-IPA-K4',
    type: 'BS',
    content: 'Perhatikan pernyataan mengenai perubahan wujud benda berikut:',
    options: [
      'Air yang membeku berubah dari cair menjadi padat.',
      'Proses penguapan terjadi saat gas berubah menjadi cair.'
    ],
    key: JSON.stringify({ '0': 'Benar', '1': 'Salah' }),
    isRequired: true,
    point: 25
  },
  {
    id: 'Q-IPA-03',
    examId: 'EXM-IPA-K4',
    type: 'Esai',
    content: 'Jelaskan proses fotosintesis pada tumbuhan hijau dan sebutkan komponen yang dibutuhkan!',
    options: [],
    key: 'Fotosintesis membutuhkan cahaya matahari, air, CO2, dan klorofil untuk menghasilkan glukosa dan oksigen.',
    isRequired: true,
    point: 50
  },
  {
    id: 'Q-BIN-01',
    examId: 'EXM-BIN-K5',
    type: 'PG',
    content: 'Kalimat utama yang terletak di awal paragraf disebut paragraf...',
    options: ['Induktif', 'Deduktif', 'Campuran', 'Naratif', 'Persuasif'],
    key: 'Deduktif',
    isRequired: true,
    point: 50
  },
  {
    id: 'Q-BIN-02',
    examId: 'EXM-BIN-K5',
    type: 'Esai',
    content: 'Tuliskan 1 paragraf singkat bertema menjaga kebersihan lingkungan sekolah!',
    options: [],
    key: 'Paragraf koheren minimal 3 kalimat bertema kebersihan sekolah.',
    isRequired: true,
    point: 50
  },
  {
    id: 'Q-RPL-01',
    examId: 'EXM-RPL-12',
    type: 'PG',
    content: 'Struktur data yang bekerja berdasarkan prinsip LIFO (Last In First Out) adalah...',
    options: ['Queue', 'Stack', 'Linked List', 'Binary Tree', 'Hash Map'],
    key: 'Stack',
    isRequired: true,
    point: 50
  },
  {
    id: 'Q-RPL-02',
    examId: 'EXM-RPL-12',
    type: 'Esai',
    content: 'Jelaskan perbedaan antara array statis dan linked list dalam pengelolaan memori!',
    options: [],
    key: 'Array menggunakan blok memori kontinu dengan ukuran tetap, sedangkan linked list dinamis dengan pointer.',
    isRequired: true,
    point: 50
  }
];

export const INITIAL_RESPONSES: ExamResponse[] = [
  {
    responseId: 'RSP-1001',
    studentId: 'SIS-001',
    examId: 'EXM-MTK-K4',
    answers: {
      'Q-MTK-01': '120',
      'Q-MTK-02': ['2', '7', '11'],
      'Q-MTK-03': { '0': 'Benar', '1': 'Salah', '2': 'Benar' },
      'Q-MTK-04': { '15 + 25': '40', '64 / 8': '8', '9 x 7': '63' },
      'Q-MTK-05': 'Luas = 12 x 8 = 96 m2. Keliling = 2 x (12 + 8) = 40 m.',
      _manual_essay_score: 18,
      _essay_scores: { 'Q-MTK-05': 18 }
    },
    score: 98,
    startTime: '04/12/2026 07:35:00',
    submitTime: '04/12/2026 08:12:00',
    status: 'Completed',
    violationCount: 0
  },
  {
    responseId: 'RSP-1002',
    studentId: 'SIS-002',
    examId: 'EXM-MTK-K4',
    answers: {
      'Q-MTK-01': '120',
      'Q-MTK-02': ['2', '7'],
      'Q-MTK-03': { '0': 'Benar', '1': 'Salah', '2': 'Benar' },
      'Q-MTK-04': { '15 + 25': '40', '64 / 8': '8', '9 x 7': '63' },
      'Q-MTK-05': 'Luas = 12 x 8 = 96 m2, sedangkan kelilingnya 2 x 20 = 40 m.'
    },
    score: 73,
    startTime: '04/12/2026 07:36:10',
    submitTime: '04/12/2026 08:19:45',
    status: 'Completed',
    violationCount: 0
  },
  {
    responseId: 'RSP-1003',
    studentId: 'SIS-003',
    examId: 'EXM-MTK-K4',
    answers: {
      'Q-MTK-01': '110',
      'Q-MTK-02': ['2', '7', '11'],
      'Q-MTK-03': { '0': 'Benar', '1': 'Benar', '2': 'Benar' }
    },
    score: 0,
    startTime: '04/12/2026 07:42:00',
    submitTime: '-',
    status: 'In Progress',
    violationCount: 1,
    violDetail: 'Keluar Fullscreen 1x'
  },
  {
    responseId: 'RSP-1004',
    studentId: 'SIS-001',
    examId: 'EXM-IPA-K4',
    answers: {
      'Q-IPA-01': 'Akar',
      'Q-IPA-02': { '0': 'Benar', '1': 'Salah' },
      'Q-IPA-03': 'Fotosintesis adalah proses tumbuhan membuat makanan dari air dan karbon dioksida dibantu cahaya matahari dan klorofil.'
    },
    score: 50,
    startTime: '04/12/2026 09:32:00',
    submitTime: '04/12/2026 10:04:00',
    status: 'Completed',
    violationCount: 0
  },
  {
    responseId: 'RSP-1005',
    studentId: 'SIS-005',
    examId: 'EXM-BIN-K5',
    answers: {
      'Q-BIN-01': 'Deduktif',
      'Q-BIN-02': 'Setiap pagi siswa kelas 5 membersihkan ruang kelas bersama agar belajar menjadi nyaman dan sehat.'
    },
    score: 50,
    startTime: '04/12/2026 08:05:00',
    submitTime: '04/12/2026 08:40:00',
    status: 'Completed',
    violationCount: 0
  },
  {
    responseId: 'RSP-1006',
    studentId: 'SIS-007',
    examId: 'EXM-RPL-12',
    answers: {
      'Q-RPL-01': 'Stack',
      'Q-RPL-02': 'Array memakai alamat memori berurutan dengan ukuran tetap sedangkan linked list menggunakan node dan pointer secara dinamis.'
    },
    score: 50,
    startTime: '04/12/2026 10:02:00',
    submitTime: '04/12/2026 10:45:00',
    status: 'Completed',
    violationCount: 0
  }
];

export const INITIAL_LOGS: ActivityLog[] = [
  {
    logId: 'LOG-001',
    userID: 'SIS-003',
    examID: 'EXM-MTK-K4',
    violationCount: 1,
    details: 'Keluar dari Mode Fullscreen',
    timestamp: '04/12/2026 07:45:12'
  }
];

export const INITIAL_IMAGES: ImageAsset[] = [
  { id: 'IMG-001', name: 'Logo Sekolah Resmi', link: ASSETS.emblemLogo, folderId: 'LOCAL', date: '04/12/2026 08:00' },
  { id: 'IMG-002', name: 'Latar Kampus Sekolah', link: ASSETS.campusBg, folderId: 'LOCAL', date: '04/12/2026 08:00' },
  { id: 'IMG-003', name: 'Foto Ahmad Rizky', link: ASSETS.studentPhoto1, folderId: 'LOCAL', date: '04/12/2026 08:00' },
  { id: 'IMG-004', name: 'Foto Siti Aisyah', link: ASSETS.studentPhoto2, folderId: 'LOCAL', date: '04/12/2026 08:00' },
  { id: 'IMG-005', name: 'Foto Nadia Kusuma', link: ASSETS.studentPhoto3, folderId: 'LOCAL', date: '04/12/2026 08:00' },
  { id: 'IMG-006', name: 'Foto Dimas Aditya', link: ASSETS.studentPhoto4, folderId: 'LOCAL', date: '04/12/2026 08:00' }
];

function createEmptySiswa(overrides: Record<string, string | number | boolean>): GenericRecord {
  const rec: GenericRecord = {};
  SISWA_COLUMNS.forEach(col => {
    rec[col] = '';
  });
  return { ...rec, ...overrides };
}

export const INITIAL_MASTER_DATA: Record<DataMasterKey, GenericRecord[]> = {
  SISWA: [
    createEmptySiswa({
      NoPDKT: 'PDKT-2026-001',
      TahunMasuk: '2023',
      NISN: '0145112201',
      NamaLengkap: 'Ahmad Rizky Pratama',
      JenisKelamin: 'Laki-laki',
      TempatLahir: 'Jakarta',
      TanggalLahir: '2016-12-04',
      NIK: '3174010412160001',
      AnakKe: '1',
      Saudara: '2',
      Agama: 'Islam',
      GolonganDarah: 'O',
      TinggiBadan: '138',
      BeratBadan: '34',
      Prestasi: 'Juara 1 Olimpiade Matematika Tingkat Kecamatan',
      Hobi: 'Catur & Robotika',
      Alamat: 'Jl. Melati No. 14',
      RT: '003',
      RW: '005',
      Kelurahan: 'Cipete Selatan',
      Kecamatan: 'Cilandak',
      Kota: 'Jakarta Selatan',
      Provinsi: 'DKI Jakarta',
      KodePos: '12410',
      JenisTinggal: 'Bersama Orang Tua',
      AlatTransportasi: 'Antar Jemput',
      NomorHP: '081234567801',
      Email: 'ahmad.rizky@siswa.sch.id',
      AsalSekolah: 'TK Pertiwi',
      PenerimaKPS: 'Tidak',
      PenerimaKJP: 'Ya',
      NomorKJP: 'KJP-9920112',
      BankKJP: 'Bank DKI',
      NoRekeningKJP: '1042009911',
      PenerimaPIP: 'Tidak',
      PenerimaSantunan: 'Tidak',
      PasFoto: ASSETS.studentPhoto1,
      NomorKartuKeluarga: '3174011201110002',
      NamaAyah: 'Hendra Pratama',
      NIKAyah: '3174011505850001',
      PendidikanAyah: 'S1',
      PekerjaanAyah: 'Karyawan Swasta',
      PenghasilanAyah: '5.500.000',
      TeleponAyah: '081234567800',
      StatusAyah: 'Hidup',
      NamaIbu: 'Ratna Sari',
      NIKIbu: '3174012008870003',
      PendidikanIbu: 'S1',
      PekerjaanIbu: 'Ibu Rumah Tangga',
      PenghasilanIbu: '0',
      TeleponIbu: '081234567809',
      StatusIbu: 'Hidup',
      StatusYatim: 'Tidak',
      StatusBekerja: 'Tidak Bekerja',
      KelompokBelajar: 'Reguler A',
      Status: 'Aktif',
      KelasSaatIni: 'Kelas 4',
      '2023': 'Kelas 1',
      '2024': 'Kelas 2',
      '2025': 'Kelas 3',
      '2026': 'Kelas 4',
      '2027': 'Kelas 5'
    }),
    createEmptySiswa({
      NoPDKT: 'PDKT-2026-002',
      TahunMasuk: '2023',
      NISN: '0145112202',
      NamaLengkap: 'Siti Aisyah Putri',
      JenisKelamin: 'Perempuan',
      TempatLahir: 'Bandung',
      TanggalLahir: '2016-12-06',
      NIK: '3174010612160002',
      AnakKe: '2',
      Saudara: '3',
      Agama: 'Islam',
      GolonganDarah: 'A',
      TinggiBadan: '136',
      BeratBadan: '32',
      Prestasi: 'Juara 2 Lomba Menggambar',
      Hobi: 'Melukis & Membaca',
      Alamat: 'Jl. Anggrek Blok B2',
      RT: '002',
      RW: '004',
      Kelurahan: 'Gandaria Selatan',
      Kecamatan: 'Cilandak',
      Kota: 'Jakarta Selatan',
      Provinsi: 'DKI Jakarta',
      KodePos: '12420',
      JenisTinggal: 'Bersama Orang Tua',
      AlatTransportasi: 'Jalan Kaki',
      NomorHP: '081234567802',
      Email: 'siti.aisyah@siswa.sch.id',
      PenerimaKPS: 'Ya',
      PenerimaKJP: 'Ya',
      NomorKJP: 'KJP-9920118',
      BankKJP: 'Bank DKI',
      NoRekeningKJP: '1042009988',
      PenerimaPIP: 'Ya',
      NomorPIP: 'PIP-445512',
      PenerimaSantunan: 'Ya',
      PasFoto: ASSETS.studentPhoto2,
      NamaAyah: 'Alm. Slamet Widodo',
      StatusAyah: 'Meninggal',
      NamaIbu: 'Siti Aminah',
      PendidikanIbu: 'SMA',
      PekerjaanIbu: 'Pedagang',
      PenghasilanIbu: '2.000.000',
      TeleponIbu: '081234567812',
      StatusIbu: 'Hidup',
      StatusYatim: 'Yatim',
      KelompokBelajar: 'Reguler A',
      Status: 'Aktif',
      KelasSaatIni: 'Kelas 4',
      '2023': 'Kelas 1',
      '2024': 'Kelas 2',
      '2025': 'Kelas 3',
      '2026': 'Kelas 4',
      '2027': 'Kelas 5'
    }),
    createEmptySiswa({
      NoPDKT: 'PDKT-2026-003',
      TahunMasuk: '2023',
      NISN: '0145112203',
      NamaLengkap: 'Nadia Kusuma Wardani',
      JenisKelamin: 'Perempuan',
      TempatLahir: 'Depok',
      TanggalLahir: '2016-12-10',
      NIK: '3174011012160003',
      Agama: 'Islam',
      GolonganDarah: 'B',
      TinggiBadan: '139',
      BeratBadan: '33',
      Alamat: 'Jl. Kemang Timur No. 8',
      RT: '001',
      RW: '002',
      Kelurahan: 'Bangka',
      Kecamatan: 'Mampang Prapatan',
      Kota: 'Jakarta Selatan',
      Provinsi: 'DKI Jakarta',
      NomorHP: '081234567803',
      Email: 'nadia.kusuma@siswa.sch.id',
      PasFoto: ASSETS.studentPhoto3,
      NamaAyah: 'Bambang Kusuma',
      StatusAyah: 'Hidup',
      NamaIbu: 'Dewi Lestari',
      StatusIbu: 'Hidup',
      StatusYatim: 'Tidak',
      Status: 'Aktif',
      KelasSaatIni: 'Kelas 4',
      '2023': 'Kelas 1',
      '2024': 'Kelas 2',
      '2025': 'Kelas 3',
      '2026': 'Kelas 4',
      '2027': 'Kelas 5'
    }),
    createEmptySiswa({
      NoPDKT: 'PDKT-2026-004',
      TahunMasuk: '2023',
      NISN: '0145112204',
      NamaLengkap: 'Dimas Aditya Nugroho',
      JenisKelamin: 'Laki-laki',
      TempatLahir: 'Tangerang',
      TanggalLahir: '2016-05-19',
      NIK: '3174011905160004',
      Agama: 'Kristen',
      GolonganDarah: 'AB',
      TinggiBadan: '140',
      BeratBadan: '35',
      Alamat: 'Jl. Fatmawati Raya No. 22',
      RT: '004',
      RW: '005',
      Kelurahan: 'Cipete Selatan',
      Kecamatan: 'Cilandak',
      Kota: 'Jakarta Selatan',
      Provinsi: 'DKI Jakarta',
      NomorHP: '081234567804',
      PasFoto: ASSETS.studentPhoto4,
      NamaAyah: 'Agus Nugroho',
      StatusAyah: 'Hidup',
      NamaIbu: 'Maria Magdalena',
      StatusIbu: 'Hidup',
      StatusYatim: 'Tidak',
      Status: 'Aktif',
      KelasSaatIni: 'Kelas 4',
      '2023': 'Kelas 1',
      '2024': 'Kelas 2',
      '2025': 'Kelas 3',
      '2026': 'Kelas 4',
      '2027': 'Kelas 5'
    }),
    createEmptySiswa({
      NoPDKT: 'PDKT-2026-005',
      TahunMasuk: '2022',
      NISN: '0135112205',
      NamaLengkap: 'Fajar Ramadhan',
      JenisKelamin: 'Laki-laki',
      TempatLahir: 'Jakarta',
      TanggalLahir: '2015-12-04',
      Agama: 'Islam',
      Alamat: 'Jl. Lebak Bulus III No. 11',
      RT: '005',
      RW: '003',
      Kelurahan: 'Lebak Bulus',
      Kecamatan: 'Cilandak',
      Kota: 'Jakarta Selatan',
      Provinsi: 'DKI Jakarta',
      NomorHP: '081234567805',
      PasFoto: ASSETS.studentPhoto1,
      NamaAyah: 'Dedi Ramadhan',
      StatusAyah: 'Hidup',
      NamaIbu: 'Yuniarti',
      StatusIbu: 'Hidup',
      StatusYatim: 'Tidak',
      Status: 'Aktif',
      KelasSaatIni: 'Kelas 5',
      '2023': 'Kelas 2',
      '2024': 'Kelas 3',
      '2025': 'Kelas 4',
      '2026': 'Kelas 5',
      '2027': 'Kelas 6'
    }),
    createEmptySiswa({
      NoPDKT: 'PDKT-2026-006',
      TahunMasuk: '2022',
      NISN: '0135112206',
      NamaLengkap: 'Zahra Salsabila',
      JenisKelamin: 'Perempuan',
      TempatLahir: 'Bekasi',
      TanggalLahir: '2015-08-17',
      Agama: 'Islam',
      Alamat: 'Jl. Pondok Labu No. 5',
      RT: '002',
      RW: '001',
      Kelurahan: 'Pondok Labu',
      Kecamatan: 'Cilandak',
      Kota: 'Jakarta Selatan',
      Provinsi: 'DKI Jakarta',
      NomorHP: '081234567806',
      PasFoto: ASSETS.studentPhoto2,
      NamaAyah: 'Hasan Basri',
      StatusAyah: 'Hidup',
      NamaIbu: 'Alm. Fatimah',
      StatusIbu: 'Meninggal',
      StatusYatim: 'Piatu',
      PenerimaSantunan: 'Ya',
      Status: 'Aktif',
      KelasSaatIni: 'Kelas 5',
      '2023': 'Kelas 2',
      '2024': 'Kelas 3',
      '2025': 'Kelas 4',
      '2026': 'Kelas 5',
      '2027': 'Kelas 6'
    }),
    createEmptySiswa({
      NoPDKT: 'PDKT-2026-007',
      TahunMasuk: '2024',
      NISN: '0085112207',
      NamaLengkap: 'Raka Mahendra',
      JenisKelamin: 'Laki-laki',
      TempatLahir: 'Jakarta',
      TanggalLahir: '2009-03-11',
      Agama: 'Islam',
      Alamat: 'Jl. Pejaten Barat No. 9',
      RT: '006',
      RW: '004',
      Kelurahan: 'Pejaten Barat',
      Kecamatan: 'Pasar Minggu',
      Kota: 'Jakarta Selatan',
      Provinsi: 'DKI Jakarta',
      NomorHP: '081234567807',
      PasFoto: ASSETS.studentPhoto4,
      NamaAyah: 'Taufik Mahendra',
      StatusAyah: 'Hidup',
      NamaIbu: 'Sinta Wijaya',
      StatusIbu: 'Hidup',
      StatusYatim: 'Tidak',
      Status: 'Aktif',
      KelasSaatIni: 'XII-RPL',
      '2024': 'X-RPL',
      '2025': 'XI-RPL',
      '2026': 'XII-RPL',
      '2027': 'Lulus'
    }),
    createEmptySiswa({
      NoPDKT: 'PDKT-2026-008',
      TahunMasuk: '2024',
      NISN: '0085112208',
      NamaLengkap: 'Citra Dewi Lestari',
      JenisKelamin: 'Perempuan',
      TempatLahir: 'Bogor',
      TanggalLahir: '2009-12-22',
      Agama: 'Islam',
      Alamat: 'Jl. Ragunan Raya No. 31',
      RT: '001',
      RW: '007',
      Kelurahan: 'Ragunan',
      Kecamatan: 'Pasar Minggu',
      Kota: 'Jakarta Selatan',
      Provinsi: 'DKI Jakarta',
      NomorHP: '081234567808',
      PasFoto: ASSETS.studentPhoto3,
      NamaAyah: 'Alm. Rudianto',
      StatusAyah: 'Meninggal',
      NamaIbu: 'Alm. Sri Wahyuni',
      StatusIbu: 'Meninggal',
      StatusYatim: 'Yatim Piatu',
      NamaWali: 'Sutrisno (Paman)',
      Hubungan: 'Paman',
      TeleponWali: '081299001122',
      PenerimaKJP: 'Ya',
      NomorKJP: 'KJP-8811223',
      BankKJP: 'Bank DKI',
      PenerimaPIP: 'Ya',
      NomorPIP: 'PIP-991100',
      PenerimaSantunan: 'Ya',
      Status: 'Aktif',
      KelasSaatIni: 'XII-RPL',
      '2024': 'X-RPL',
      '2025': 'XI-RPL',
      '2026': 'XII-RPL',
      '2027': 'Lulus'
    })
  ],
  BERKAS_SISWA: [
    {
      BerkasID: 'BRK-001', NoPDKT: 'PDKT-2026-001', NISN: '0145112201', NamaSiswa: 'Ahmad Rizky Pratama',
      Kelas: 'Kelas 4', Kategori: 'Akta Kelahiran', NamaDokumen: 'Akta_Ahmad_Rizky.pdf',
      FileUrl: 'https://drive.google.com/file/d/sample-akta', TipeFile: 'PDF', Keterangan: 'Terverifikasi',
      TanggalUpload: '2026-07-15', DiunggahOleh: 'Admin Utama', CreatedAt: '2026-07-15', UpdatedAt: '2026-07-15'
    },
    {
      BerkasID: 'BRK-002', NoPDKT: 'PDKT-2026-002', NISN: '0145112202', NamaSiswa: 'Siti Aisyah Putri',
      Kelas: 'Kelas 4', Kategori: 'Kartu KJP', NamaDokumen: 'KJP_Siti_Aisyah.jpg',
      FileUrl: ASSETS.studentPhoto2, TipeFile: 'JPG', Keterangan: 'Penerima Bantuan Aktif',
      TanggalUpload: '2026-07-18', DiunggahOleh: 'Admin Utama', CreatedAt: '2026-07-18', UpdatedAt: '2026-07-18'
    }
  ],
  ORANG_TUA: [
    {
      OrtuID: 'ORT-001', SiswaID: 'SIS-001', NamaSiswa: 'Ahmad Rizky Pratama', NISN: '0145112201',
      Hubungan: 'Ayah', Nama: 'Hendra Pratama', NIK: '3174011505850001', TempatLahir: 'Jakarta',
      TanggalLahir: '1985-05-15', Pendidikan: 'S1', Pekerjaan: 'Karyawan Swasta', Penghasilan: '5500000',
      NoHP: '081234567800', Alamat: 'Jl. Melati No. 14, Cipete Selatan', StatusHidup: 'Hidup',
      CreatedAt: '2026-07-01', UpdatedAt: '2026-07-01'
    },
    {
      OrtuID: 'ORT-002', SiswaID: 'SIS-002', NamaSiswa: 'Siti Aisyah Putri', NISN: '0145112202',
      Hubungan: 'Ibu', Nama: 'Siti Aminah', NIK: '3174012203890005', TempatLahir: 'Bandung',
      TanggalLahir: '1989-03-22', Pendidikan: 'SMA', Pekerjaan: 'Pedagang', Penghasilan: '2000000',
      NoHP: '081234567812', Alamat: 'Jl. Anggrek Blok B2, Gandaria Selatan', StatusHidup: 'Hidup',
      CreatedAt: '2026-07-01', UpdatedAt: '2026-07-01'
    }
  ],
  TAHUN_AJARAN: [
    { TAID: 'TA-2025', Nama: '2025/2026', TahunMulai: 2025, TahunSelesai: 2026, TanggalMulai: '2025-07-14', TanggalSelesai: '2026-06-20', Aktif: 'Tidak' },
    { TAID: 'TA-2026', Nama: '2026/2027', TahunMulai: 2026, TahunSelesai: 2027, TanggalMulai: '2026-07-13', TanggalSelesai: '2027-06-19', Aktif: 'Ya' }
  ],
  SEMESTER: [
    { SemesterID: 'SMT-261', Nama: 'Ganjil 2026/2027', TahunAjaranID: 'TA-2026', TahunPelajaran: '2026/2027', Semester: 'Ganjil', TanggalMulai: '2026-07-13', TanggalSelesai: '2026-12-18', Aktif: 'Ya' },
    { SemesterID: 'SMT-262', Nama: 'Genap 2026/2027', TahunAjaranID: 'TA-2026', TahunPelajaran: '2026/2027', Semester: 'Genap', TanggalMulai: '2027-01-04', TanggalSelesai: '2027-06-19', Aktif: 'Tidak' }
  ],
  JENJANG: [
    { JenjangID: 'JNJ-SD', Kode: 'SD', NamaJenjang: 'Sekolah Dasar / Paket A', TingkatAwal: 1, TingkatTengah: 4, TingkatAkhir: 6, Keterangan: 'Fase A, B, C', Aktif: 'Ya' },
    { JenjangID: 'JNJ-SMP', Kode: 'SMP', NamaJenjang: 'Sekolah Menengah Pertama / Paket B', TingkatAwal: 7, TingkatTengah: 8, TingkatAkhir: 9, Keterangan: 'Fase D', Aktif: 'Ya' },
    { JenjangID: 'JNJ-SMK', Kode: 'SMK', NamaJenjang: 'Sekolah Menengah Kejuruan / Paket C', TingkatAwal: 10, TingkatTengah: 11, TingkatAkhir: 12, Keterangan: 'Fase E, F', Aktif: 'Ya' }
  ],
  KELAS: [
    { KelasID: 'KLS-4', NamaKelas: 'Kelas 4', JenjangID: 'JNJ-SD', Tingkat: '4', WaliKelasID: 'GURU-01', NamaWaliKelas: 'Budi Hartono, S.Pd', NamaTutor: 'Budi Hartono, S.Pd', Ruangan: 'Ruang 4A', Kapasitas: 32, TahunAjaran: '2026/2027', Status: 'Aktif' },
    { KelasID: 'KLS-5', NamaKelas: 'Kelas 5', JenjangID: 'JNJ-SD', Tingkat: '5', WaliKelasID: 'GURU-01', NamaWaliKelas: 'Budi Hartono, S.Pd', NamaTutor: 'Sari Wulandari, S.Pd', Ruangan: 'Ruang 5A', Kapasitas: 32, TahunAjaran: '2026/2027', Status: 'Aktif' },
    { KelasID: 'KLS-6', NamaKelas: 'Kelas 6', JenjangID: 'JNJ-SD', Tingkat: '6', WaliKelasID: 'GURU-01', NamaWaliKelas: 'Andi Wijaya, S.Pd', NamaTutor: 'Andi Wijaya, S.Pd', Ruangan: 'Ruang 6A', Kapasitas: 30, TahunAjaran: '2026/2027', Status: 'Aktif' },
    { KelasID: 'KLS-12RPL', NamaKelas: 'XII-RPL', JenjangID: 'JNJ-SMK', Tingkat: '12', WaliKelasID: 'GURU-01', NamaWaliKelas: 'Budi Hartono, S.Pd', NamaTutor: 'Budi Hartono, S.Pd', Ruangan: 'Lab Komputer 1', Kapasitas: 36, TahunAjaran: '2026/2027', Status: 'Aktif' }
  ],
  'MATA PELAJARAN': [
    { MapelID: 'MPL-MTK', Kode: 'MTK', NamaMapel: 'Matematika', Kategori: 'Umum', KKM: 75, GuruID: 'GURU-01', GuruPengampu: 'Budi Hartono, S.Pd', Jenjang: 'SD', Kelas: 'Kelas 4', Kelompok: 'Wajib', Fase: 'Fase B', BebanJP: 5, Status: 'Aktif' },
    { MapelID: 'MPL-IPA', Kode: 'IPA', NamaMapel: 'IPA', Kategori: 'Umum', KKM: 75, GuruID: 'GURU-01', GuruPengampu: 'Budi Hartono, S.Pd', Jenjang: 'SD', Kelas: 'Kelas 4', Kelompok: 'Wajib', Fase: 'Fase B', BebanJP: 4, Status: 'Aktif' },
    { MapelID: 'MPL-BIN', Kode: 'BIN', NamaMapel: 'Bahasa Indonesia', Kategori: 'Umum', KKM: 75, GuruID: 'GURU-01', GuruPengampu: 'Budi Hartono, S.Pd', Jenjang: 'SD', Kelas: 'Kelas 5', Kelompok: 'Wajib', Fase: 'Fase C', BebanJP: 6, Status: 'Aktif' },
    { MapelID: 'MPL-RPL', Kode: 'PBD', NamaMapel: 'Pemrograman Dasar', Kategori: 'Kejuruan', KKM: 78, GuruID: 'GURU-01', GuruPengampu: 'Budi Hartono, S.Pd', Jenjang: 'SMK', Kelas: 'XII-RPL', Kelompok: 'Produktif', Fase: 'Fase F', BebanJP: 8, Status: 'Aktif' }
  ],
  JENIS_UJIAN: [
    { JenisUjianID: 'JU-01', Kode: 'UH', NamaJenisUjian: 'Ulangan Harian / Formatif', BobotNilai: 30, MinimalKKM: 75, DurasiDefaultMenit: 45, Keterangan: 'Penilaian per modul/bab', Status: 'Aktif' },
    { JenisUjianID: 'JU-02', Kode: 'STS', NamaJenisUjian: 'UTS / STS', BobotNilai: 30, MinimalKKM: 75, DurasiDefaultMenit: 60, Keterangan: 'Sumatif Tengah Semester', Status: 'Aktif' },
    { JenisUjianID: 'JU-03', Kode: 'SAS', NamaJenisUjian: 'UAS / SAS', BobotNilai: 40, MinimalKKM: 75, DurasiDefaultMenit: 90, Keterangan: 'Sumatif Akhir Semester', Status: 'Aktif' }
  ],
  BERKAS_RAPOR: [
    {
      BerkasRaporID: 'BRP-001', NoPDKT: 'PDKT-2026-001', NISN: '0145112201', NamaSiswa: 'Ahmad Rizky Pratama',
      Kelas: 'Kelas 4', TahunPelajaran: '2026/2027', Semester: 'Ganjil', JenisRapor: 'Rapor SAS',
      NamaDokumen: 'Rapor_Ahmad_Rizky_K4.pdf', FileUrl: 'https://drive.google.com/rapor-001', TipeFile: 'PDF',
      Catatan: 'Sangat baik dalam numerasi', TanggalUpload: '2026-12-01', DiunggahOleh: 'Budi Hartono, S.Pd',
      CreatedAt: '2026-12-01', UpdatedAt: '2026-12-01'
    }
  ],
  MATERI_DIGITAL: [
    {
      MateriID: 'MTR-001', Judul: 'Modul Pecahan & Bilangan Prima', Mapel: 'Matematika', Kelas: 'Kelas 4',
      Guru: 'Budi Hartono, S.Pd', Deskripsi: 'Materi pengantar operasi bilangan dan bilangan prima untuk Kelas 4.',
      FileUrl: 'https://drive.google.com/materi-mtk4', TipeMateri: 'PDF Modul', UkuranFile: '2.4 MB',
      Status: 'Published', CreatedAt: '2026-09-10'
    },
    {
      MateriID: 'MTR-002', Judul: 'Fotosintesis & Bagian Tumbuhan', Mapel: 'IPA', Kelas: 'Kelas 4',
      Guru: 'Budi Hartono, S.Pd', Deskripsi: 'Slide interaktif struktur akar, batang, daun, dan fotosintesis.',
      FileUrl: 'https://drive.google.com/materi-ipa4', TipeMateri: 'Presentasi', UkuranFile: '4.1 MB',
      Status: 'Published', CreatedAt: '2026-09-18'
    }
  ],
  MASTER_SILABUS: [
    {
      id: 'SIL-001', no: 1, kodeJenjang: 'SD', Jenjang: 'SD / Paket A', kelas: 'Kelas 4', semester: 'Ganjil',
      kodeMapel: 'MTK', NamaMapel: 'Matematika', noModul: 'Modul 1', temaModul: 'Bilangan Cacah & Prima',
      subKe: 1, kodeSubTugas: 'MTK-4-M1-01', topikSubTugas: 'Mengenal Bilangan Prima dan Faktorisasi',
      status: 'Aktif', keterangan: 'Kurikulum Merdeka Fase B', fileUrl: '', fileName: 'Silabus_MTK_K4_M1.pdf'
    },
    {
      id: 'SIL-002', no: 2, kodeJenjang: 'SD', Jenjang: 'SD / Paket A', kelas: 'Kelas 4', semester: 'Ganjil',
      kodeMapel: 'IPA', NamaMapel: 'IPA', noModul: 'Modul 1', temaModul: 'Tumbuhan Sumber Kehidupan',
      subKe: 1, kodeSubTugas: 'IPA-4-M1-01', topikSubTugas: 'Fungsi Akar dan Proses Fotosintesis',
      status: 'Aktif', keterangan: 'Kurikulum Merdeka Fase B', fileUrl: '', fileName: 'Silabus_IPA_K4_M1.pdf'
    }
  ],
  BIAYA: [
    {
      No: 1, BiayaID: 'BIA-001', KodeBiaya: 'SPP-K4', NamaBiaya: 'SPP Bulanan Desember', Kategori: 'SPP',
      Jenjang: 'SD', Target_Kelas: 'Kelas 4', KelasID: 'KLS-4', SiswaID: '', NamaSiswa: 'Semua Siswa Kelas 4',
      Nominal: 350000, Periode: 'Bulanan', Wajib: 'Ya', Status: 'Aktif', Keterangan: 'Iuran rutin bulanan',
      CreatedAt: '2026-07-01', UpdatedAt: '2026-07-01'
    },
    {
      No: 2, BiayaID: 'BIA-002', KodeBiaya: 'UJN-SAS', NamaBiaya: 'Biaya Ujian Akhir Semester', Kategori: 'Ujian',
      Jenjang: 'SD', Target_Kelas: 'Kelas 4', KelasID: 'KLS-4', SiswaID: '', NamaSiswa: 'Semua Siswa',
      Nominal: 150000, Periode: 'Semester', Wajib: 'Ya', Status: 'Aktif', Keterangan: 'Administrasi SAS Ganjil',
      CreatedAt: '2026-11-01', UpdatedAt: '2026-11-01'
    }
  ]
};

export const INITIAL_SIDEBAR_MODULES: Record<SidebarModuleKey, GenericRecord[]> = {
  'ULANG TAHUN': [], // Derived dynamically from SISWA in UI + editable notes if needed
  YATIM_PIATU: [
    {
      YatimID: 'YTM-001', NoPDKT: 'PDKT-2026-002', NISN: '0145112202', NamaSiswa: 'Siti Aisyah Putri',
      Kelas: 'Kelas 4', StatusYatim: 'Yatim', NamaAyah: 'Alm. Slamet Widodo', StatusAyah: 'Meninggal',
      NamaIbu: 'Siti Aminah', StatusIbu: 'Hidup', NamaWali: 'Siti Aminah', NoHPWali: '081234567812',
      Alamat: 'Jl. Anggrek Blok B2, Gandaria Selatan', PenerimaKPS_PIP: 'Ya', PenerimaPIP: 'Ya',
      NomorPIP: 'PIP-445512', PenerimaKJP: 'Ya', NomorKJP: 'KJP-9920118', BankKJP: 'Bank DKI',
      NoRekeningKJP: '1042009988', PenerimaSantunan: 'Ya', SKTMUrl: '', Keterangan: 'Prioritas santunan bulanan',
      CreatedAt: '2026-07-10', UpdatedAt: '2026-12-01'
    },
    {
      YatimID: 'YTM-002', NoPDKT: 'PDKT-2026-008', NISN: '0085112208', NamaSiswa: 'Citra Dewi Lestari',
      Kelas: 'XII-RPL', StatusYatim: 'Yatim Piatu', NamaAyah: 'Alm. Rudianto', StatusAyah: 'Meninggal',
      NamaIbu: 'Alm. Sri Wahyuni', StatusIbu: 'Meninggal', NamaWali: 'Sutrisno (Paman)', NoHPWali: '081299001122',
      Alamat: 'Jl. Ragunan Raya No. 31', PenerimaKPS_PIP: 'Ya', PenerimaPIP: 'Ya',
      NomorPIP: 'PIP-991100', PenerimaKJP: 'Ya', NomorKJP: 'KJP-8811223', BankKJP: 'Bank DKI',
      NoRekeningKJP: '1042007744', PenerimaSantunan: 'Ya', SKTMUrl: '', Keterangan: 'Bebas biaya SPP & ujian',
      CreatedAt: '2026-07-10', UpdatedAt: '2026-12-01'
    }
  ],
  REKAP_SISWA_KELURAHAN: [
    {
      RekapKelurahanID: 'RKP-001', NamaSiswa: 'Ahmad Rizky Pratama', NISN: '0145112201', RW: '005', RT: '003',
      Kelurahan: 'Cipete Selatan', Kecamatan: 'Cilandak', Kota: 'Jakarta Selatan', Kelas: 'Kelas 4',
      Status: 'Aktif', JenisKelamin: 'Laki-laki', Alamat: 'Jl. Melati No. 14', NamaAyah: 'Hendra Pratama',
      NamaIbu: 'Ratna Sari', NoHP: '081234567801', StatusYatim: 'Tidak', CreatedAt: '2026-07-15', UpdatedAt: '2026-12-01'
    },
    {
      RekapKelurahanID: 'RKP-002', NamaSiswa: 'Siti Aisyah Putri', NISN: '0145112202', RW: '004', RT: '002',
      Kelurahan: 'Gandaria Selatan', Kecamatan: 'Cilandak', Kota: 'Jakarta Selatan', Kelas: 'Kelas 4',
      Status: 'Aktif', JenisKelamin: 'Perempuan', Alamat: 'Jl. Anggrek Blok B2', NamaAyah: 'Alm. Slamet Widodo',
      NamaIbu: 'Siti Aminah', NoHP: '081234567802', StatusYatim: 'Yatim', CreatedAt: '2026-07-15', UpdatedAt: '2026-12-01'
    }
  ],
  PRESTASI_SISWA: [
    {
      PrestasiID: 'PRS-001', SiswaID: 'SIS-001', NISN: '0145112201', NamaSiswa: 'Ahmad Rizky Pratama',
      Kelas: 'Kelas 4', NamaPrestasi: 'Olimpiade Matematika SD', Bidang: 'Sains & Matematika',
      Tingkat: 'Kecamatan', Peringkat: 'Juara 1', Tahun: '2026', Penyelenggara: 'Dinas Pendidikan',
      NoSertifikat: 'SERT/2026/081', SertifikatUrl: '', PoinReward: 100, Status: 'Terverifikasi', CreatedAt: '2026-10-12'
    },
    {
      PrestasiID: 'PRS-002', SiswaID: 'SIS-002', NISN: '0145112202', NamaSiswa: 'Siti Aisyah Putri',
      Kelas: 'Kelas 4', NamaPrestasi: 'Festival Lomba Seni Siswa', Bidang: 'Seni Lukis',
      Tingkat: 'Kota', Peringkat: 'Juara 2', Tahun: '2026', Penyelenggara: 'Sudin Pendidikan Jaksel',
      NoSertifikat: 'SERT/2026/114', SertifikatUrl: '', PoinReward: 85, Status: 'Terverifikasi', CreatedAt: '2026-11-05'
    }
  ],
  KENAIKAN_KELAS: [
    {
      KenaikanID: 'KNK-001', SiswaID: 'SIS-001', NISN: '0145112201', NamaSiswa: 'Ahmad Rizky Pratama',
      KelasAsal: 'Kelas 3', KelasTujuan: 'Kelas 4', TahunAjaran: '2026/2027', Semester: 'Genap',
      StatusKenaikan: 'Naik Kelas', CatatanKeputusan: 'Memenuhi KKM seluruh mapel', TanggalProses: '2026-06-20',
      CreatedAt: '2026-06-20', UpdatedAt: '2026-06-20', TAHUNMASUK: '2023'
    }
  ],
  KELULUSAN: [
    {
      KelulusanID: 'LLS-001', SiswaID: 'SIS-007', NISN: '0085112207', NamaSiswa: 'Raka Mahendra',
      KelasTerakhir: 'XII-RPL', TahunLulus: '2026', NomorSKL: 'SKL/2026/001', NomorIjazah: 'DN-01-MK/009123',
      NilaiAkhir: 89.5, Predikat: 'Sangat Baik', StatusKelulusan: 'Lulus', Keterangan: 'Lulus Uji Kompetensi Keahlian',
      TanggalLulus: '2026-05-05', CreatedAt: '2026-05-05', UpdatedAt: '2026-05-05'
    }
  ],
  ALUMNI: [
    {
      AlumniID: 'ALM-001', Nama: 'Bagus Setiawan', NISN: '0065110011', JenisKelamin: 'Laki-laki',
      KelasTerakhir: 'XII-RPL', TahunLulus: '2025', StatusLanjut: 'Kuliah',
      NamaKampus_Instansi: 'Politeknik Negeri Jakarta', Jurusan_Pekerjaan: 'Teknik Informatika',
      Kontak: '081344556677', Email: 'bagus.setiawan@alumni.sch.id', Alamat: 'Jakarta Selatan', CreatedAt: '2025-06-15'
    }
  ],
  ABSENSI: [
    {
      AbsenID: 'ABS-001', Tanggal: '2026-12-04', SiswaID: 'SIS-001', NISN: '0145112201',
      NamaSiswa: 'Ahmad Rizky Pratama', KelasID: 'KLS-4', NamaKelas: 'Kelas 4', JamMasuk: '06:52',
      JamPulang: '13:15', Status: 'Hadir', Keterangan: 'Tepat waktu', Lokasi: 'Gerbang Utama',
      Latitude: '-6.2845', Longitude: '106.7982', QRCode: 'QR-SIS-001', PetugasID: 'ADM-001',
      CreatedAt: '2026-12-04', UpdatedAt: '2026-12-04'
    },
    {
      AbsenID: 'ABS-002', Tanggal: '2026-12-04', SiswaID: 'SIS-002', NISN: '0145112202',
      NamaSiswa: 'Siti Aisyah Putri', KelasID: 'KLS-4', NamaKelas: 'Kelas 4', JamMasuk: '06:58',
      JamPulang: '13:15', Status: 'Hadir', Keterangan: '-', Lokasi: 'Gerbang Utama',
      Latitude: '-6.2845', Longitude: '106.7982', QRCode: 'QR-SIS-002', PetugasID: 'ADM-001',
      CreatedAt: '2026-12-04', UpdatedAt: '2026-12-04'
    }
  ],
  TUGAS: [
    {
      TugasID: 'TGS-001', Judul: 'Latihan Soal Bilangan Prima', Mapel: 'Matematika', Kelas: 'Kelas 4',
      Guru: 'Budi Hartono, S.Pd', Tenggat: '2026-12-10', Kategori: 'Tugas Harian',
      Petunjuk: 'Kerjakan 10 soal di buku tugas lalu unggah fotonya.', Kumpul: 3, TotalSiswa: 4,
      Status: 'Aktif', NilaiRataRata: 86, CreatedAt: '2026-12-01', UpdatedAt: '2026-12-04',
      TanggalMulai: '2026-12-01', PublishStatus: 'Published', ShowScoreToStudent: 'Ya',
      SilabusID: 'SIL-001', KodeSubTugas: 'MTK-4-M1-01', TemaModul: 'Bilangan Cacah & Prima',
      TopikSubTugas: 'Mengenal Bilangan Prima', Semester: 'Ganjil', FileUrl: '', FileName: 'Latihan_Prima.pdf', JumlahSoal: 10
    }
  ],
  PENGUMPULAN_TUGAS: [
    {
      PengumpulanID: 'PGT-001', TugasID: 'TGS-001', JudulTugas: 'Latihan Soal Bilangan Prima',
      SiswaID: 'SIS-001', NISN: '0145112201', NamaSiswa: 'Ahmad Rizky Pratama', Kelas: 'Kelas 4',
      Status: 'Sudah Dinilai', Nilai: 92, CatatanGuru: 'Langkah pengerjaan sangat rapi.',
      FileUrl: '', WaktuKumpul: '2026-12-03 16:20', CreatedAt: '2026-12-03'
    },
    {
      PengumpulanID: 'PGT-002', TugasID: 'TGS-001', JudulTugas: 'Latihan Soal Bilangan Prima',
      SiswaID: 'SIS-002', NISN: '0145112202', NamaSiswa: 'Siti Aisyah Putri', Kelas: 'Kelas 4',
      Status: 'Menunggu Nilai', Nilai: 0, CatatanGuru: '-',
      FileUrl: '', WaktuKumpul: '2026-12-04 08:15', CreatedAt: '2026-12-04'
    }
  ],
  'NILAI TUGAS': [
    {
      NilaiID: 'NIL-001', SiswaID: 'SIS-001', NISN: '0145112201', NamaSiswa: 'Ahmad Rizky Pratama',
      Kelas: 'Kelas 4', Mapel: 'Matematika', Guru: 'Budi Hartono, S.Pd', Semester: 'Ganjil',
      TahunAjaran: '2026/2027', TipePenilaian: 'Sumatif', SumberNilai: 'Ujian & Tugas',
      JudulPenilaian: 'Evaluasi Matematika Kelas 4', NilaiAngka: 92, NilaiFormatif_TP: 90,
      NilaiUTS_STS: 88, NilaiUAS_SAS: 98, NilaiAkhir: 92, KKM: 75, Predikat: 'A',
      CapaianKompetensi: 'Menguasai operasi bilangan prima dan luas bangun datar.',
      StatusTuntas: 'Tuntas', Keterangan: 'Sangat Baik', TanggalPenilaian: '2026-12-04',
      CreatedAt: '2026-12-04', UpdatedAt: '2026-12-04'
    }
  ],
  RAPOR: [
    {
      RaporMutuID: 'RMT-001', Tahun: '2026', Jenjang: 'SD', KodeIndikator: 'A.1',
      NamaIndikator: 'Kemampuan Literasi Peserta Didik', SkorCapaian: 84.6, LabelCapaian: 'Baik',
      Kategori: 'Output Pembelajaran', SkorTahunLalu: 78.2, DeltaPerubahan: '+6.4',
      RekomendasiPBD: 'Pertahankan pojok baca kelas dan pendampingan literasi teks informasi.',
      UpdatedAt: '2026-11-28'
    },
    {
      RaporMutuID: 'RMT-002', Tahun: '2026', Jenjang: 'SD', KodeIndikator: 'A.2',
      NamaIndikator: 'Kemampuan Numerasi Peserta Didik', SkorCapaian: 81.2, LabelCapaian: 'Baik',
      Kategori: 'Output Pembelajaran', SkorTahunLalu: 74.5, DeltaPerubahan: '+6.7',
      RekomendasiPBD: 'Perbanyak soal AKM kontekstual berbasis kehidupan sehari-hari.',
      UpdatedAt: '2026-11-28'
    }
  ],
  TAGIHAN: [
    {
      TagihanID: 'TGH-001', NoPDKT: 'PDKT-2026-001', NamaSiswa: 'Ahmad Rizky Pratama', Kelas: 'Kelas 4',
      KodeBiaya: 'SPP-K4', NamaBiaya: 'SPP Bulanan Desember', TahunAjaran: '2026/2027', Semester: 'Ganjil',
      TanggalTagihan: '2026-12-01', JatuhTempo: '2026-12-10', Nominal: 350000, Diskon: 0,
      TotalTagihan: 350000, TanggalBayar: '2026-12-02', TotalBayar: 350000, SisaTagihan: 0,
      Status: 'LUNAS', Keterangan: 'Dibayar via Transfer Bank DKI'
    },
    {
      TagihanID: 'TGH-002', NoPDKT: 'PDKT-2026-003', NamaSiswa: 'Nadia Kusuma Wardani', Kelas: 'Kelas 4',
      KodeBiaya: 'SPP-K4', NamaBiaya: 'SPP Bulanan Desember', TahunAjaran: '2026/2027', Semester: 'Ganjil',
      TanggalTagihan: '2026-12-01', JatuhTempo: '2026-12-10', Nominal: 350000, Diskon: 0,
      TotalTagihan: 350000, TanggalBayar: '', TotalBayar: 150000, SisaTagihan: 200000,
      Status: 'BELUM LUNAS', Keterangan: 'Cicilan tahap 1 diterima'
    },
    {
      TagihanID: 'TGH-003', NoPDKT: 'PDKT-2026-004', NamaSiswa: 'Dimas Aditya Nugroho', Kelas: 'Kelas 4',
      KodeBiaya: 'UJN-SAS', NamaBiaya: 'Biaya Ujian Akhir Semester', TahunAjaran: '2026/2027', Semester: 'Ganjil',
      TanggalTagihan: '2026-12-01', JatuhTempo: '2026-12-12', Nominal: 150000, Diskon: 0,
      TotalTagihan: 150000, TanggalBayar: '', TotalBayar: 0, SisaTagihan: 150000,
      Status: 'BELUM LUNAS', Keterangan: 'Menunggu konfirmasi orang tua'
    }
  ],
  PEMBAYARAN: [
    {
      PembayaranID: 'PBY-001', TagihanID: 'TGH-001', InvoiceID: 'INV-2026-001', SiswaID: 'SIS-001',
      NamaSiswa: 'Ahmad Rizky Pratama', Kelas: 'Kelas 4', Tanggal: '2026-12-02',
      MetodePembayaran: 'Transfer Bank', Nominal: 350000, Status: 'Terverifikasi', Catatan: 'Lunas SPP Des'
    },
    {
      PembayaranID: 'PBY-002', TagihanID: 'TGH-002', InvoiceID: 'INV-2026-002', SiswaID: 'SIS-003',
      NamaSiswa: 'Nadia Kusuma Wardani', Kelas: 'Kelas 4', Tanggal: '2026-12-03',
      MetodePembayaran: 'Tunai', Nominal: 150000, Status: 'Terverifikasi', Catatan: 'Cicilan 1'
    }
  ],
  INVOICE: [
    {
      InvoiceID: 'INV-2026-001', PembayaranID: 'PBY-001', TagihanID: 'TGH-001', SiswaID: 'SIS-001',
      NamaSiswa: 'Ahmad Rizky Pratama', Kelas: 'Kelas 4', Tanggal: '2026-12-02',
      MetodePembayaran: 'Transfer Bank', Total: 350000, Status: 'Lunas', Catatan: 'Bukti transfer valid'
    }
  ],
  TABUNGAN: [
    {
      No: 1, TabunganID: 'TBG-001', SiswaID: 'SIS-001', NISN: '0145112201', NamaSiswa: 'Ahmad Rizky Pratama',
      Kelas: 'Kelas 4', Tanggal: '2026-12-01', Jenis: 'Setoran', Debit: 150000, Kredit: 0,
      SaldoSebelumnya: 100000, SaldoAkhir: 250000, PetugasID: 'ADM-001', Keterangan: 'Tabungan pekan 1',
      Status: 'Berhasil', CreatedAt: '2026-12-01'
    },
    {
      No: 2, TabunganID: 'TBG-002', SiswaID: 'SIS-002', NISN: '0145112202', NamaSiswa: 'Siti Aisyah Putri',
      Kelas: 'Kelas 4', Tanggal: '2026-12-02', Jenis: 'Setoran', Debit: 100000, Kredit: 0,
      SaldoSebelumnya: 75000, SaldoAkhir: 175000, PetugasID: 'ADM-001', Keterangan: 'Tabungan rutin',
      Status: 'Berhasil', CreatedAt: '2026-12-02'
    }
  ],
  KAS: [
    {
      KasID: 'KAS-001', Tanggal: '2026-12-02', Kategori: 'SPP Siswa', Jenis: 'Masuk', Masuk: 350000, Keluar: 0,
      Nominal: 350000, Keterangan: 'Penerimaan SPP Ahmad Rizky', Petugas: 'Admin Utama', Referensi: 'PBY-001',
      Status: 'Posted', CreatedAt: '2026-12-02', UpdatedAt: '2026-12-02'
    },
    {
      KasID: 'KAS-002', Tanggal: '2026-12-03', Kategori: 'ATK Ujian', Jenis: 'Keluar', Masuk: 0, Keluar: 185000,
      Nominal: 185000, Keterangan: 'Pembelian kertas dan cetak kartu peserta', Petugas: 'Admin Utama', Referensi: 'PGL-001',
      Status: 'Posted', CreatedAt: '2026-12-03', UpdatedAt: '2026-12-03'
    }
  ],
  PENGELUARAN: [
    {
      PengeluaranID: 'PGL-001', Tanggal: '2026-12-03', Kategori: 'Operasional Ujian',
      NamaPengeluaran: 'Cetak Kartu Peserta & ATK Panitia', Nominal: 185000, Penerima: 'Percetakan Jaya',
      MetodePembayaran: 'Tunai', BuktiUrl: '', PetugasID: 'ADM-001', Keterangan: 'Nota terlampir',
      Status: 'Disetujui', CreatedAt: '2026-12-03', UpdatedAt: '2026-12-03'
    }
  ],
  PENDAPATAN: [
    {
      PendapatanID: 'PDT-001', Tanggal: '2026-12-02', SumberDana: 'Iuran SPP', Kategori: 'Pendidikan',
      Uraian: 'Pembayaran SPP Desember Kelas 4', Nominal: 500000, MetodePembayaran: 'Transfer & Tunai',
      NoBukti: 'BKM-2026-1201', PenanggungJawab: 'Admin Utama', Keterangan: 'Rekap harian',
      Status: 'Terverifikasi', CreatedAt: '2026-12-02'
    }
  ],
  BERKAS_KEUANGAN: [
    {
      BerkasID: 'BKW-001', NomorBerkas: 'SPJ/XII/2026/01', NamaBerkas: 'Laporan Kas & Kwitansi Desember 2026',
      Kategori: 'SPJ Operasional', TahunAnggaran: '2026', TanggalUpload: '2026-12-04',
      DiunggahOleh: 'Admin Utama', FileUrl: 'https://drive.google.com/spj-dec-2026', FileSize: '1.8 MB',
      Status: 'Arsip Valid', Keterangan: 'Telah diperiksa bendahara', CreatedAt: '2026-12-04'
    }
  ]
};

export function getSchemaDefaults(key: DataMasterKey | SidebarModuleKey): GenericRecord {
  const schema =
    (DATA_MASTER_SCHEMAS as Record<string, (typeof DATA_MASTER_SCHEMAS)[DataMasterKey]>)[key] ||
    (SIDEBAR_MODULE_SCHEMAS as Record<string, (typeof SIDEBAR_MODULE_SCHEMAS)[SidebarModuleKey]>)[key];
  const record: GenericRecord = {};
  if (!schema) return record;
  schema.columns.forEach(col => {
    record[col] = '';
  });
  return record;
}
