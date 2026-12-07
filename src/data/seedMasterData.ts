export const SEED_CLASSES = [
  { id: '4', name: 'Kelas 4 (Paket A)', tingkat: '4', jenjang: 'Paket A', shift: 'Pagi', waliKelas: '', kapasitas: 35 },
  { id: '5', name: 'Kelas 5 (Paket A)', tingkat: '5', jenjang: 'Paket A', shift: 'Pagi', waliKelas: '', kapasitas: 35 },
  { id: '6', name: 'Kelas 6 (Paket A)', tingkat: '6', jenjang: 'Paket A', shift: 'Pagi', waliKelas: '', kapasitas: 35 },
  { id: '7', name: 'Kelas 7 (Paket B)', tingkat: '7', jenjang: 'Paket B', shift: 'Siang', waliKelas: '', kapasitas: 40 },
  { id: '8', name: 'Kelas 8 (Paket B)', tingkat: '8', jenjang: 'Paket B', shift: 'Siang', waliKelas: '', kapasitas: 40 },
  { id: '9', name: 'Kelas 9 (Paket B)', tingkat: '9', jenjang: 'Paket B', shift: 'Siang', waliKelas: '', kapasitas: 40 },
  { id: '10', name: 'Kelas 10 (Paket C)', tingkat: '10', jenjang: 'Paket C', shift: 'Sore', waliKelas: '', kapasitas: 45 },
  { id: '11', name: 'Kelas 11 (Paket C)', tingkat: '11', jenjang: 'Paket C', shift: 'Sore', waliKelas: '', kapasitas: 45 },
  { id: '12', name: 'Kelas 12 (Paket C)', tingkat: '12', jenjang: 'Paket C', shift: 'Sore', waliKelas: '', kapasitas: 45 },
];

export const SEED_MAPEL = [
  { id: 'MP-01', kode: 'PAI', nama: 'Pendidikan Agama Islam', kategori: 'Umum', kkm: 75, jenjang: 'Semua' },
  { id: 'MP-02', kode: 'PPKN', nama: 'Pendidikan Pancasila', kategori: 'Umum', kkm: 75, jenjang: 'Semua' },
  { id: 'MP-03', kode: 'BIND', nama: 'Bahasa Indonesia', kategori: 'Umum', kkm: 75, jenjang: 'Semua' },
  { id: 'MP-04', kode: 'MTK', nama: 'Matematika', kategori: 'Umum', kkm: 72, jenjang: 'Semua' },
  { id: 'MP-05', kode: 'BING', nama: 'Bahasa Inggris', kategori: 'Umum', kkm: 75, jenjang: 'Semua' },
  { id: 'MP-06', kode: 'IPA', nama: 'Ilmu Pengetahuan Alam', kategori: 'Umum', kkm: 75, jenjang: 'Paket A/B' },
  { id: 'MP-07', kode: 'IPS', nama: 'Ilmu Pengetahuan Sosial', kategori: 'Umum', kkm: 75, jenjang: 'Paket A/B' },
  { id: 'MP-08', kode: 'SBK', nama: 'Seni Budaya', kategori: 'Keterampilan', kkm: 75, jenjang: 'Semua' },
  { id: 'MP-09', kode: 'PJOK', nama: 'Pendidikan Jasmani, Olahraga & Kesehatan', kategori: 'Umum', kkm: 75, jenjang: 'Semua' },
  { id: 'MP-10', kode: 'PKR', nama: 'Prakarya & Pemberdayaan', kategori: 'Keterampilan', kkm: 75, jenjang: 'Semua' },
  { id: 'MP-11', kode: 'PLBJ', nama: 'Pendidikan Lingkungan & Budaya Jakarta', kategori: 'Muatan Lokal', kkm: 75, jenjang: 'Paket A' },
  { id: 'MP-12', kode: 'BT', nama: 'Baca Tulis', kategori: 'Khusus', kkm: 75, jenjang: 'Paket A' },
  { id: 'MP-13', kode: 'EKO', nama: 'Ekonomi', kategori: 'Peminatan', kkm: 75, jenjang: 'Paket C' },
  { id: 'MP-14', kode: 'GEO', nama: 'Geografi', kategori: 'Peminatan', kkm: 75, jenjang: 'Paket C' },
  { id: 'MP-15', kode: 'SOS', nama: 'Sosiologi', kategori: 'Peminatan', kkm: 75, jenjang: 'Paket C' },
  { id: 'MP-16', kode: 'SEJ', nama: 'Sejarah Indonesia', kategori: 'Umum', kkm: 75, jenjang: 'Paket C' },
  { id: 'MP-17', kode: 'TEK', nama: 'Teknologi Informasi (TEKNO)', kategori: 'Keterampilan', kkm: 75, jenjang: 'Paket B/C' },
];

export const SEED_TAHUN_AJARAN = [
  { id: 'TA-2025', tahun: '2025/2026', nama: '2025/2026', status: 'Selesai', tanggalMulai: '2025-07-14', tanggalSelesai: '2026-06-20' },
  { id: 'TA-2026', tahun: '2026/2027', nama: '2026/2027', status: 'Aktif', tanggalMulai: '2026-07-13', tanggalSelesai: '2027-06-19' },
];

export const SEED_SEMESTER = [
  { id: 'SEM-1', semester: 'Ganjil', nama: 'Semester Ganjil 2026/2027', tahunAjaran: '2026/2027', status: 'Aktif' },
  { id: 'SEM-2', semester: 'Genap', nama: 'Semester Genap 2026/2027', tahunAjaran: '2026/2027', status: 'Non-Aktif' },
];

export const SEED_HARI_LIBUR = [
  { id: 'LIB-1', tanggal: '2026-08-17', nama: 'Hari Kemerdekaan RI ke-81', keterangan: 'Libur Nasional', kategori: 'Nasional' },
  { id: 'LIB-2', tanggal: '2026-12-25', nama: 'Hari Raya Natal', keterangan: 'Libur Nasional', kategori: 'Keagamaan' },
  { id: 'LIB-3', tanggal: '2027-01-01', nama: 'Tahun Baru Masehi 2027', keterangan: 'Libur Nasional', kategori: 'Nasional' },
];

export const SEED_JENJANG = [
  { id: 'JJG-PA', nama: 'Paket A (Setara SD)', kode: 'PA', kelasList: '4, 5, 6', status: 'Aktif' },
  { id: 'JJG-PB', nama: 'Paket B (Setara SMP)', kode: 'PB', kelasList: '7, 8, 9', status: 'Aktif' },
  { id: 'JJG-PC', nama: 'Paket C (Setara SMA)', kode: 'PC', kelasList: '10, 11, 12', status: 'Aktif' },
];
