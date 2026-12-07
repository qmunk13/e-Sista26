export type TahunDataRapor = '2026' | '2025' | '2024';

export type JenjangSatuan = 'PKBM' | 'PAUD' | 'SD' | 'SMP' | 'SMA' | 'SMK';

export type LabelCapaianRapor = 'Baik' | 'Sedang' | 'Kurang';

export type IntensitasEds =
  | 'Tidak Pernah'
  | 'Jarang'
  | 'Kadang-kadang'
  | 'Sering'
  | 'Hampir Selalu';

export interface SatuanPendidikanUnit {
  jenjang: JenjangSatuan;
  labelJenjang: string;
  namaSatuan: string;
  npsn: string;
  statusAkreditasi: string;
  masaBerlakuAkreditasi: string;
  kotaKabupaten: string;
}

export interface AkarMasalahSubItem {
  kode: string;
  nama: string;
  skor: number;
  labelCapaian: LabelCapaianRapor;
  penjelasanSingkat: string;
  isLanjutan?: boolean;
  isPrioritasPaud?: boolean;
}

export interface InspirasiBenahiItem {
  id: string;
  standarSNP: string;
  kodeKegiatanARKAS: string;
  namaKegiatanARKAS: string;
  kegiatanBenahi: string;
  penjelasanImplementasi: string;
  membutuhkanBiaya: boolean;
  jenjangTarget: 'Semua' | 'Dasar' | 'Menengah';
  materiJudul: string;
  materiUrl: string;
}

export interface RaporIndikator2026 {
  raporMutuId: string;
  tahunData: TahunDataRapor;
  npsn: string;
  satuanPendidikan: string;
  jenjang: JenjangSatuan;
  kode: string;
  nama: string;
  dimensi: string;
  kategori: 'Prioritas' | 'Pendukung' | 'Baru Maret 2026' | string;
  skorCapaian: number;
  labelCapaian: LabelCapaianRapor;
  skorTahunLalu: number;
  deltaPerubahan: number;
  peringkatKabKota: string;
  peringkatNasional: string;
  sumberData: string;
  rekomendasiPBD: string;
  artiCapaian: string;
  isBaruMaret2026?: boolean;
  akarMasalahLevel1: AkarMasalahSubItem[];
  akarMasalahLevel2: AkarMasalahSubItem[];
  inspirasiBenahi: InspirasiBenahiItem[];
  updatedAt: string;
}

export interface RktPbdRow {
  RktID: string;
  TahunData: TahunDataRapor | string;
  NPSN: string;
  SatuanPendidikan: string;
  Jenjang: JenjangSatuan | string;
  IdentifikasiMasalah: string;
  AkarMasalah: string;
  StandarSNP: string;
  KegiatanBenahi: string;
  PenjelasanImplementasi: string;
  KodeKegiatan: string;
  MembutuhkanBiaya: 'Ya' | 'Tidak' | string;
  KegiatanTanpaAnggaran: string;
  SumberInspirasi: string;
  Status: 'Direncanakan' | 'Berjalan' | 'Selesai' | string;
  CreatedAt: string;
  UpdatedAt: string;
}

export interface ArkasPbdRow {
  ArkasPbdID: string;
  RktID: string;
  TahunData: TahunDataRapor | string;
  NPSN: string;
  SatuanPendidikan: string;
  Jenjang: JenjangSatuan | string;
  ProgramSNP: string;
  SubProgram: string;
  KodeKegiatan: string;
  KegiatanARKAS: string;
  PenjelasanImplementasi: string;
  UraianKegiatan: string;
  BulanDianggarkan: string;
  Jumlah: number;
  Satuan: string;
  HargaSatuan: number;
  TotalAnggaran: number;
  SumberDana: string;
  Status: 'Draf RKAS' | 'Disetujui' | 'Direalisasikan' | string;
  UpdatedAt: string;
}

export interface EdsButirRow {
  EdsID: string;
  TahunData: TahunDataRapor | string;
  NPSN: string;
  SatuanPendidikan: string;
  Jenjang: JenjangSatuan | string;
  NomorButir: string;
  StandarSNP: string;
  IndikatorTerkait: string;
  Pernyataan: string;
  Intensitas: IntensitasEds;
  SkorIntensitas: number;
  LabelCapaian: LabelCapaianRapor;
  FokusPerencanaan: 'Ya' | 'Tidak';
  CatatanRefleksi: string;
  UpdatedAt: string;
}

export interface MonevPbdRow {
  MonevID: string;
  TahunData: TahunDataRapor | string;
  NPSN: string;
  SatuanPendidikan: string;
  Jenjang: JenjangSatuan | string;
  Tahap: string;
  NamaTahapan: string;
  Tujuan: string;
  Status: 'Belum Dimulai' | 'Berproses' | 'Tuntas';
  RealisasiPersen: number;
  SerapanAnggaranPersen: number;
  BuktiPerubahan: string;
  RekomendasiTindakLanjut: string;
  UpdatedAt: string;
}

export const SATUAN_SATU_ATAP_DEFAULT: SatuanPendidikanUnit[] = [
  {
    jenjang: 'PKBM',
    labelJenjang: 'PKBM / Kesetaraan (Paket A, B, C)',
    namaSatuan: 'ROMBEL KARANG TARUNA KECAMATAN TAMBORA',
    npsn: 'P9999001',
    statusAkreditasi: 'A (Unggul)',
    masaBerlakuAkreditasi: '31 Desember 2029',
    kotaKabupaten: 'Kota Adm. Jakarta Barat',
  },
  {
    jenjang: 'PAUD',
    labelJenjang: 'PAUD / Taman Kanak-Kanak',
    namaSatuan: 'PAUD SATU ATAP TAMBORA',
    npsn: 'P9999002',
    statusAkreditasi: 'B (Baik)',
    masaBerlakuAkreditasi: '31 Desember 2028',
    kotaKabupaten: 'Kota Adm. Jakarta Barat',
  },
  {
    jenjang: 'SD',
    labelJenjang: 'Sekolah Dasar (SD)',
    namaSatuan: 'SD / PAKET A TAMBORA',
    npsn: 'P9999003',
    statusAkreditasi: 'A (Unggul)',
    masaBerlakuAkreditasi: '31 Desember 2029',
    kotaKabupaten: 'Kota Adm. Jakarta Barat',
  },
  {
    jenjang: 'SMP',
    labelJenjang: 'Sekolah Menengah Pertama (SMP)',
    namaSatuan: 'SMP / PAKET B TAMBORA',
    npsn: 'P9999004',
    statusAkreditasi: 'A (Unggul)',
    masaBerlakuAkreditasi: '31 Desember 2029',
    kotaKabupaten: 'Kota Adm. Jakarta Barat',
  },
  {
    jenjang: 'SMA',
    labelJenjang: 'Sekolah Menengah Atas (SMA)',
    namaSatuan: 'SMA / PAKET C TAMBORA',
    npsn: 'P9999005',
    statusAkreditasi: 'A (Unggul)',
    masaBerlakuAkreditasi: '31 Desember 2029',
    kotaKabupaten: 'Kota Adm. Jakarta Barat',
  },
  {
    jenjang: 'SMK',
    labelJenjang: 'Sekolah Menengah Kejuruan (SMK)',
    namaSatuan: 'SMK / VOKASI TAMBORA',
    npsn: 'P9999006',
    statusAkreditasi: 'B (Baik)',
    masaBerlakuAkreditasi: '31 Desember 2028',
    kotaKabupaten: 'Kota Adm. Jakarta Barat',
  },
];

export const INTENSITAS_EDS_OPTIONS: Array<{
  label: IntensitasEds;
  skor: number;
  capaian: LabelCapaianRapor;
  keterangan: string;
}> = [
  {
    label: 'Tidak Pernah',
    skor: 1,
    capaian: 'Kurang',
    keterangan: 'Praktik belum dilaksanakan di satuan pendidikan sepanjang tahun berjalan.',
  },
  {
    label: 'Jarang',
    skor: 2,
    capaian: 'Kurang',
    keterangan: 'Praktik baru dilakukan sesekali oleh sebagian kecil pendidik tanpa pola terstruktur.',
  },
  {
    label: 'Kadang-kadang',
    skor: 3,
    capaian: 'Sedang',
    keterangan: 'Praktik sudah berjalan pada beberapa kelas namun belum merata di seluruh rombel.',
  },
  {
    label: 'Sering',
    skor: 4,
    capaian: 'Baik',
    keterangan: 'Praktik dilaksanakan secara konsisten oleh mayoritas pendidik dan terdokumentasi.',
  },
  {
    label: 'Hampir Selalu',
    skor: 5,
    capaian: 'Baik',
    keterangan: 'Praktik telah membudaya menyeluruh, dievaluasi berkala, dan berdampak nyata.',
  },
];

export const GLOSARIUM_RAPOR_2026: Array<{
  abjad: string;
  istilah: string;
  kategori: string;
  definisi: string;
}> = [
  {
    abjad: 'A',
    istilah: 'ARKAS (Aplikasi Rencana Kegiatan dan Anggaran Sekolah)',
    kategori: 'Perencanaan & Anggaran',
    definisi: 'Sistem resmi Kemendikdasmen untuk menyusun RKAS berdasar hasil Identifikasi, Refleksi, dan Benahi Rapor Pendidikan.',
  },
  {
    abjad: 'A',
    istilah: 'Asesmen Nasional (AN)',
    kategori: 'Sumber Data',
    definisi: 'Evaluasi sistem pendidikan yang memetakan mutu input, proses, dan hasil belajar melalui AKM, Survei Karakter, dan Sulingjar.',
  },
  {
    abjad: 'B',
    istilah: 'Benahi (PBD)',
    kategori: 'Siklus PBD',
    definisi: 'Tahap penentuan program dan kegiatan perbaikan untuk mengatasi akar masalah, baik yang membutuhkan biaya (ARKAS) maupun tanpa biaya.',
  },
  {
    abjad: 'C',
    istilah: 'Cek Materi (RGTK)',
    kategori: 'Pembaruan 2026',
    definisi: 'Tautan materi pembelajaran terkurasi pada Ruang Guru dan Tenaga Kependidikan yang pada Tahun Data 2026 menggantikan label "Lihat Materi".',
  },
  {
    abjad: 'D',
    istilah: 'D.18 Kesiapsiagaan Bencana & Perubahan Iklim',
    kategori: 'Indikator Baru Maret 2026',
    definisi: 'Indikator baru rilis Maret 2026 yang mengukur kesiapan satuan pendidikan menghadapi risiko bencana dan pendidikan perubahan iklim.',
  },
  {
    abjad: 'D',
    istilah: 'D.19 Kebiasaan Anak Indonesia Hebat (7 Kebiasaan)',
    kategori: 'Indikator Baru Maret 2026',
    definisi: 'Indikator baru yang mengukur pembiasaan bangun pagi, beribadah, berolahraga, makan sehat, gemar belajar, bermasyarakat, dan tidur cepat.',
  },
  {
    abjad: 'E',
    istilah: 'E.6 Pengelolaan Buku Pendidikan',
    kategori: 'Indikator Baru Maret 2026',
    definisi: 'Indikator baru rilis Maret 2026 yang menilai rasio kecukupan, ketersediaan, serta pemanfaatan buku teks dan buku bacaan bermutu.',
  },
  {
    abjad: 'E',
    istilah: 'EDS / EDSP (Evaluasi Diri Satuan Pendidikan)',
    kategori: 'Instrumen Internal',
    definisi: 'Lembar evaluasi internal 5 skala intensitas (maksimal 6 Fokus Perencanaan) bagi satuan pendidikan yang belum memiliki data AN lengkap.',
  },
  {
    abjad: 'I',
    istilah: 'IRB (Identifikasi – Refleksi – Benahi)',
    kategori: 'Siklus PBD',
    definisi: 'Kerangka kerja utama Perencanaan Berbasis Data untuk memilih indikator prioritas, menganalisis akar masalah Level 1–2, dan menyusun RKT/RKAS.',
  },
  {
    abjad: 'K',
    istilah: 'Kombel (Komunitas Belajar)',
    kategori: 'Implementasi Benahi',
    definisi: 'Wadah kolaborasi rutin pendidik di satuan pendidikan untuk menelaah capaian Rapor Pendidikan dan menerapkan pembelajaran berdiferensiasi.',
  },
  {
    abjad: 'L',
    istilah: 'Label Capaian',
    kategori: 'Metrik Rapor',
    definisi: 'Klasifikasi status capaian indikator/sub-indikator ke dalam rentang Baik (≥70), Sedang (45–69,99), atau Kurang (<45).',
  },
  {
    abjad: 'P',
    istilah: 'PBD (Perencanaan Berbasis Data)',
    kategori: 'Tata Kelola',
    definisi: 'Bentuk pemanfaatan data pada platform Rapor Pendidikan sebagai bahan penyusunan RKT dan RKAS guna meningkatkan kualitas layanan.',
  },
  {
    abjad: 'R',
    istilah: 'RKT (Rencana Kerja Tahunan)',
    kategori: 'Dokumen Perencanaan',
    definisi: 'Dokumen perencanaan operasional satu tahun yang menampung seluruh kegiatan benahi PBD, baik berbiaya maupun non-anggaran.',
  },
  {
    abjad: 'S',
    istilah: 'Satu Atap / Multi-Jenjang',
    kategori: 'Penyelenggaraan',
    definisi: 'Pengelolaan beberapa jenjang layanan pendidikan dalam satu naungan kelembagaan dengan pemilihan unit masing-masing di header Rapor.',
  },
];

export const FAQ_RAPOR_2026: Array<{ q: string; a: string }> = [
  {
    q: 'Apa yang baru di Rapor Pendidikan Tahun Data 2026 (rilis Maret 2026)?',
    a: 'Terdapat 3 indikator baru yaitu D.18 (Kesiapsiagaan Bencana & Perubahan Iklim), D.19 (7 Kebiasaan Anak Indonesia Hebat dengan filter Jenjang Dasar & Menengah), dan E.6 (Pengelolaan Buku Pendidikan), serta pembaruan tombol "Cek Materi" ke RGTK.',
  },
  {
    q: 'Bagaimana satuan pendidikan PKBM/PAUD yang belum lengkap datanya melakukan PBD?',
    a: 'Satuan pendidikan dapat mengisi Tab 4 Lembar EDS (5 skala intensitas) dan memilih maksimal 6 butir sebagai Fokus Perencanaan untuk diturunkan langsung ke RKT dan RKAS/ARKAS.',
  },
  {
    q: 'Apakah semua kegiatan Benahi di RKT harus dianggarkan di ARKAS?',
    a: 'Tidak. Kegiatan Benahi tanpa anggaran seperti diskusi mingguan Kombel atau penataan pojok baca tetap dicatat di Lembar Kerja RKT dengan penanda "Tanpa Anggaran", sedangkan kegiatan berbiaya dipetakan kode kegiatannya ke ARKAS.',
  },
  {
    q: 'Bagaimana sinkronisasi data Rapor Pendidikan antara aplikasi, Supabase, dan Spreadsheet?',
    a: 'Setiap perubahan skor, RKT, ARKAS, EDS, maupun Monev langsung disimpan ke database utama Supabase dan dicadangkan otomatis ke sheet RAPOR_PENDIDIKAN, RAPOR_PBD_RKT, RAPOR_PBD_ARKAS, RAPOR_EDS, dan RAPOR_MONEV.',
  },
];

export function scoreToLabel(skor: number): LabelCapaianRapor {
  const num = Number(skor);
  if (!Number.isFinite(num)) return 'Sedang';
  if (num >= 70) return 'Baik';
  if (num >= 45) return 'Sedang';
  return 'Kurang';
}

function yearOffset(tahunData: TahunDataRapor): number {
  if (tahunData === '2024') return -4.2;
  if (tahunData === '2025') return -1.8;
  return 0;
}

function clampScore(val: number): number {
  return Number(Math.max(15, Math.min(98, val)).toFixed(2));
}

export function buildDefaultIndikatorForUnit(
  unit: SatuanPendidikanUnit,
  tahunData: TahunDataRapor
): RaporIndikator2026[] {
  const shift = yearOffset(tahunData);
  const nowIso = new Date().toISOString();
  const isPaud = unit.jenjang === 'PAUD';
  const isSmk = unit.jenjang === 'SMK';

  const mkInd = (cfg: {
    kode: string;
    nama: string;
    dimensi: string;
    kategori: RaporIndikator2026['kategori'];
    baseSkor: number;
    basePrev: number;
    kab: string;
    nas: string;
    rekom: string;
    arti: string;
    isBaruMaret2026?: boolean;
    l1: AkarMasalahSubItem[];
    l2: AkarMasalahSubItem[];
    benahi: InspirasiBenahiItem[];
  }): RaporIndikator2026 => {
    const skor = clampScore(cfg.baseSkor + shift);
    const skorLalu = clampScore(cfg.basePrev + shift);
    return {
      raporMutuId: `RPT-${tahunData}-${unit.jenjang}-${cfg.kode}`,
      tahunData,
      npsn: unit.npsn,
      satuanPendidikan: unit.namaSatuan,
      jenjang: unit.jenjang,
      kode: cfg.kode,
      nama: cfg.nama,
      dimensi: cfg.dimensi,
      kategori: cfg.kategori,
      skorCapaian: skor,
      labelCapaian: scoreToLabel(skor),
      skorTahunLalu: skorLalu,
      deltaPerubahan: Number((skor - skorLalu).toFixed(2)),
      peringkatKabKota: cfg.kab,
      peringkatNasional: cfg.nas,
      sumberData: cfg.isBaruMaret2026 ? 'Rapor Pendidikan Maret 2026' : 'ANBK & Sulingjar Dapodik 2026',
      rekomendasiPBD: cfg.rekom,
      artiCapaian: cfg.arti,
      isBaruMaret2026: cfg.isBaruMaret2026,
      akarMasalahLevel1: cfg.l1,
      akarMasalahLevel2: cfg.l2,
      inspirasiBenahi: cfg.benahi,
      updatedAt: nowIso,
    };
  };

  const baseList: RaporIndikator2026[] = [
    mkInd({
      kode: 'A.1',
      nama: 'Kemampuan Literasi',
      dimensi: 'Dimensi A — Mutu dan Relevansi Hasil Belajar Peserta Didik',
      kategori: 'Prioritas',
      baseSkor: isPaud ? 72.4 : 74.8,
      basePrev: 69.5,
      kab: 'Peringkat Menengah Atas (40% teratas Kab/Kota)',
      nas: 'Peringkat Menengah Atas Nasional',
      rekom: 'Penguatan pembiasaan membaca teks informasi & modul ajar berbasis konteks keseharian peserta didik.',
      arti: 'Sebagian besar peserta didik telah mencapai kompetensi minimum literasi membaca serta mampu memahami informasi tersurat dan inferensi teks.',
      l1: [
        {
          kode: 'A.1.1',
          nama: 'Kompetensi Membaca Teks Informasi',
          skor: clampScore(75.2 + shift),
          labelCapaian: scoreToLabel(clampScore(75.2 + shift)),
          penjelasanSingkat: 'Kemampuan menemukan, mengevaluasi, dan merefleksikan gagasan pada teks informasional.',
          isPrioritasPaud: isPaud,
        },
        {
          kode: 'A.1.2',
          nama: 'Kompetensi Membaca Teks Sastra',
          skor: clampScore(73.1 + shift),
          labelCapaian: scoreToLabel(clampScore(73.1 + shift)),
          penjelasanSingkat: 'Kemampuan menginterpretasikan pesan, alur, dan sudut pandang dalam teks sastra.',
          isPrioritasPaud: isPaud,
        },
        {
          kode: 'A.1.3',
          nama: 'Kompetensi Mengakses dan Menemukan Isi Teks',
          skor: clampScore(76.4 + shift),
          labelCapaian: scoreToLabel(clampScore(76.4 + shift)),
          penjelasanSingkat: 'Ketepatan mengidentifikasi detail informasi faktual secara cepat.',
          isLanjutan: true,
        },
      ],
      l2: [
        {
          kode: 'D.1.1',
          nama: 'Manajemen Kelas & Dukungan Afektif',
          skor: clampScore(71.5 + shift),
          labelCapaian: scoreToLabel(clampScore(71.5 + shift)),
          penjelasanSingkat: 'Keteraturan suasana kelas serta penguatan literasi lintas mata pelajaran.',
        },
        {
          kode: 'D.2.1',
          nama: 'Refleksi dan Perbaikan Pembelajaran oleh Pendidik',
          skor: clampScore(68.4 + shift),
          labelCapaian: scoreToLabel(clampScore(68.4 + shift)),
          penjelasanSingkat: 'Frekuensi tutor/guru mengevaluasi asesmen diagnostik literasi siswa.',
          isLanjutan: true,
        },
      ],
      benahi: [
        {
          id: 'BEN-A1-1',
          standarSNP: 'Standar Proses',
          kodeKegiatanARKAS: '03.03.11',
          namaKegiatanARKAS: 'Penguatan Literasi Lintas Mata Pelajaran & Kombel',
          kegiatanBenahi: 'Optimalisasi 15 Menit Membaca & Diskusi Teks Kontekstual di Setiap Awal Sesi',
          penjelasanImplementasi: 'Tutor menyisipkan bacaan modul tematik 15 menit sebelum materi inti dan mendiskusikan kosakata baru.',
          membutuhkanBiaya: false,
          jenjangTarget: 'Semua',
          materiJudul: 'Strategi Literasi Lintas Mapel — RGTK',
          materiUrl: 'https://guru.kemdikbud.go.id/',
        },
        {
          id: 'BEN-A1-2',
          standarSNP: 'Standar Sarpras',
          kodeKegiatanARKAS: '05.02.04',
          namaKegiatanARKAS: 'Pengadaan Pojok Baca & Modul Cetak Literasi',
          kegiatanBenahi: 'Pengayaan Koleksi Bahan Bacaan Non-Fiksi & Modul Cetak Rombel',
          penjelasanImplementasi: 'Menambah koleksi buku pengayaan dan modul cetak berjenjang sesuai tingkat Paket A/B/C.',
          membutuhkanBiaya: true,
          jenjangTarget: 'Semua',
          materiJudul: 'Pengelolaan Lingkungan Kaya Teks — RGTK',
          materiUrl: 'https://guru.kemdikbud.go.id/',
        },
      ],
    }),
    mkInd({
      kode: 'A.2',
      nama: 'Kemampuan Numerasi',
      dimensi: 'Dimensi A — Mutu dan Relevansi Hasil Belajar Peserta Didik',
      kategori: 'Prioritas',
      baseSkor: 63.4,
      basePrev: 59.8,
      kab: 'Peringkat Menengah (41–60% Kab/Kota)',
      nas: 'Peringkat Menengah Nasional',
      rekom: 'Integrasi latihan pemecahan masalah numerasi nyata (keuangan harian, pengukuran, data tabel) dalam pembelajaran.',
      arti: 'Capaian numerasi berada pada kategori Sedang; peserta didik sudah menguasai operasi dasar namun perlu penguatan pada penalaran data & aljabar kontekstual.',
      l1: [
        {
          kode: 'A.2.1',
          nama: 'Kompetensi pada Domain Bilangan',
          skor: clampScore(66.8 + shift),
          labelCapaian: scoreToLabel(clampScore(66.8 + shift)),
          penjelasanSingkat: 'Penguasaan operasi bilangan cacah, pecahan, rasio, dan persentase.',
          isPrioritasPaud: isPaud,
        },
        {
          kode: 'A.2.2',
          nama: 'Kompetensi pada Domain Aljabar & Geometri',
          skor: clampScore(60.5 + shift),
          labelCapaian: scoreToLabel(clampScore(60.5 + shift)),
          penjelasanSingkat: 'Kemampuan memodelkan masalah sehari-hari ke bentuk persamaan & bangun datar/ruang.',
        },
        {
          kode: 'A.2.3',
          nama: 'Kompetensi Data dan Ketidakpastian',
          skor: clampScore(62.9 + shift),
          labelCapaian: scoreToLabel(clampScore(62.9 + shift)),
          penjelasanSingkat: 'Interpretasi grafik, rata-rata, dan peluang sederhana.',
          isLanjutan: true,
        },
      ],
      l2: [
        {
          kode: 'D.1.3',
          nama: 'Metode Pembelajaran Interaktif & Kontekstual',
          skor: clampScore(64.0 + shift),
          labelCapaian: scoreToLabel(clampScore(64.0 + shift)),
          penjelasanSingkat: 'Penerapan metode demonstrasi dan latihan soal berbasis masalah nyata.',
        },
        {
          kode: 'D.3.2',
          nama: 'Pengelolaan Kurikulum & Asesmen Formatif',
          skor: clampScore(65.4 + shift),
          labelCapaian: scoreToLabel(clampScore(65.4 + shift)),
          penjelasanSingkat: 'Keterpaduan ATP numerasi dan umpan balik berkala.',
          isLanjutan: true,
        },
      ],
      benahi: [
        {
          id: 'BEN-A2-1',
          standarSNP: 'Standar Proses',
          kodeKegiatanARKAS: '03.03.14',
          namaKegiatanARKAS: 'Workshop & Praktik Numerasi Kontekstual Kombel',
          kegiatanBenahi: 'Klinik Numerasi Harian Berbasis Studi Kasus Usaha & Keuangan Sederhana',
          penjelasanImplementasi: 'Mengintegrasikan latihan soal cerita perhitungan harga, diskon, dan diagram ke tugas mingguan.',
          membutuhkanBiaya: true,
          jenjangTarget: 'Semua',
          materiJudul: 'Pembelajaran Numerasi Kontekstual — RGTK',
          materiUrl: 'https://guru.kemdikbud.go.id/',
        },
      ],
    }),
    mkInd({
      kode: 'A.3',
      nama: 'Karakter',
      dimensi: 'Dimensi A — Mutu dan Relevansi Hasil Belajar Peserta Didik',
      kategori: 'Prioritas',
      baseSkor: 76.2,
      basePrev: 74.1,
      kab: 'Peringkat Atas (25% teratas Kab/Kota)',
      nas: 'Peringkat Atas Nasional',
      rekom: 'Pertahankan penguatan profil pelajar gotong royong, kemandirian belajar, dan kedisiplinan rombel.',
      arti: 'Peserta didik menunjukkan sikap beriman, berakhlak mulia, gotong royong, dan kemandirian belajar dalam kategori Baik.',
      l1: [
        {
          kode: 'A.3.1',
          nama: 'Beriman, Bertakwa kepada Tuhan YME, dan Berakhlak Mulia',
          skor: clampScore(78.9 + shift),
          labelCapaian: scoreToLabel(clampScore(78.9 + shift)),
          penjelasanSingkat: 'Ketaatan nilai moral, empati, dan etika pergaulan antarsesama siswa.',
        },
        {
          kode: 'A.3.2',
          nama: 'Gotong Royong & Kemandirian',
          skor: clampScore(75.4 + shift),
          labelCapaian: scoreToLabel(clampScore(75.4 + shift)),
          penjelasanSingkat: 'Partisipasi kerja bakti karang taruna dan tanggung jawab menyelesaikan tugas.',
        },
      ],
      l2: [
        {
          kode: 'D.4.1',
          nama: 'Kesejahteraan Psikologis Peserta Didik',
          skor: clampScore(74.8 + shift),
          labelCapaian: scoreToLabel(clampScore(74.8 + shift)),
          penjelasanSingkat: 'Rasa aman dan nyaman peserta didik saat berinteraksi di rombel.',
        },
      ],
      benahi: [
        {
          id: 'BEN-A3-1',
          standarSNP: 'Standar Isi',
          kodeKegiatanARKAS: '03.01.07',
          namaKegiatanARKAS: 'Projek Penguatan Karakter & Bakti Sosial Rombel',
          kegiatanBenahi: 'Integrasi Projek Kolaboratif Komunitas & Pendampingan Wali Kelas',
          penjelasanImplementasi: 'Menjadwalkan kegiatan proyek kelompok tematik tiap akhir bulan tanpa mengganggu jam kerja siswa.',
          membutuhkanBiaya: false,
          jenjangTarget: 'Semua',
          materiJudul: 'Penguatan Profil Karakter Peserta Didik — RGTK',
          materiUrl: 'https://guru.kemdikbud.go.id/',
        },
      ],
    }),
    mkInd({
      kode: 'D.1',
      nama: 'Kualitas Pembelajaran',
      dimensi: 'Dimensi D — Mutu dan Relevansi Pembelajaran',
      kategori: 'Prioritas',
      baseSkor: 71.8,
      basePrev: 68.9,
      kab: 'Peringkat Menengah Atas Kab/Kota',
      nas: 'Peringkat Menengah Atas Nasional',
      rekom: 'Tingkatkan diferensiasi pembelajaran untuk siswa yang aktif bekerja dengan bahan ajar fleksibel.',
      arti: 'Pelaksanaan pembelajaran menunjukkan manajemen kelas yang kondusif, dukungan psikologis guru memadai, dan aktivasi kognitif berjalan Baik.',
      l1: [
        {
          kode: 'D.1.1',
          nama: 'Manajemen Kelas',
          skor: clampScore(74.5 + shift),
          labelCapaian: scoreToLabel(clampScore(74.5 + shift)),
          penjelasanSingkat: 'Keteraturan suasana kelas dan penerapan disiplin positif.',
        },
        {
          kode: 'D.1.2',
          nama: 'Dukungan Psikologis kepada Peserta Didik',
          skor: clampScore(72.3 + shift),
          labelCapaian: scoreToLabel(clampScore(72.3 + shift)),
          penjelasanSingkat: 'Perhatian tutor terhadap kondisi belajar dan umpan balik konstruktif.',
        },
        {
          kode: 'D.1.3',
          nama: 'Aktivasi Kognitif',
          skor: clampScore(68.6 + shift),
          labelCapaian: scoreToLabel(clampScore(68.6 + shift)),
          penjelasanSingkat: 'Pembelajaran interaktif yang menstimulasi nalar kritis dan diskusi dua arah.',
        },
      ],
      l2: [
        {
          kode: 'D.2.2',
          nama: 'Belajar tentang Pembelajaran di Kombel',
          skor: clampScore(69.2 + shift),
          labelCapaian: scoreToLabel(clampScore(69.2 + shift)),
          penjelasanSingkat: 'Berbagi praktik baik antarpendidik minimal dua minggu sekali.',
        },
      ],
      benahi: [
        {
          id: 'BEN-D1-1',
          standarSNP: 'Standar PTK',
          kodeKegiatanARKAS: '04.06.05',
          namaKegiatanARKAS: 'Peningkatan Kompetensi Guru melalui Kombel Satuan',
          kegiatanBenahi: 'Supervisi Rekan Sejawat & Penyusunan Modul Pembelajaran Berdiferensiasi',
          penjelasanImplementasi: 'Sesi observasi kelas dan diskusi refleksi tutor setiap akhir bulan.',
          membutuhkanBiaya: false,
          jenjangTarget: 'Semua',
          materiJudul: 'Pembelajaran Berdiferensiasi — RGTK',
          materiUrl: 'https://guru.kemdikbud.go.id/',
        },
      ],
    }),
    mkInd({
      kode: 'D.4',
      nama: 'Iklim Keamanan Satuan Pendidikan',
      dimensi: 'Dimensi D — Mutu dan Relevansi Pembelajaran',
      kategori: 'Prioritas',
      baseSkor: 79.4,
      basePrev: 77.2,
      kab: 'Peringkat Atas Kab/Kota',
      nas: 'Peringkat Atas Nasional',
      rekom: 'Lanjutkan mekanisme pencegahan perundungan dan sosialisasi TPPK secara berkala.',
      arti: 'Satuan pendidikan memiliki lingkungan belajar yang aman dari perundungan, kekerasan seksual, intoleransi, serta penyalahgunaan zat berbahaya.',
      l1: [
        {
          kode: 'D.4.1',
          nama: 'Kesejahteraan Psikologis (Wellbeing) Peserta Didik',
          skor: clampScore(78.2 + shift),
          labelCapaian: scoreToLabel(clampScore(78.2 + shift)),
          penjelasanSingkat: 'Tingkat kenyamanan dan rasa aman warga belajar selama di kelas.',
        },
        {
          kode: 'D.4.4',
          nama: 'Pemahaman dan Sikap terhadap Perundungan',
          skor: clampScore(80.6 + shift),
          labelCapaian: scoreToLabel(clampScore(80.6 + shift)),
          penjelasanSingkat: 'Komitmen zero-bullying serta kanal pelaporan BK yang responsif.',
        },
      ],
      l2: [
        {
          kode: 'E.1.2',
          nama: 'Partisipasi Orang Tua dan Komite',
          skor: clampScore(73.1 + shift),
          labelCapaian: scoreToLabel(clampScore(73.1 + shift)),
          penjelasanSingkat: 'Keterlibatan orang tua memantau presensi dan kondisi siswa melalui Portal Orang Tua.',
        },
      ],
      benahi: [
        {
          id: 'BEN-D4-1',
          standarSNP: 'Standar Pengelolaan',
          kodeKegiatanARKAS: '06.05.09',
          namaKegiatanARKAS: 'Sosialisasi Tim Pencegahan dan Penanganan Kekerasan (TPPK)',
          kegiatanBenahi: 'Kampanye Anti-Perundungan & Aktivasi Kanal Konseling BK Aman',
          penjelasanImplementasi: 'Pertemuan awal semester bersama orang tua/wali dan peserta didik untuk pakta lingkungan aman.',
          membutuhkanBiaya: true,
          jenjangTarget: 'Semua',
          materiJudul: 'Pencegahan Kekerasan di Satuan Pendidikan — RGTK',
          materiUrl: 'https://guru.kemdikbud.go.id/',
        },
      ],
    }),
    mkInd({
      kode: 'D.8',
      nama: 'Iklim Kebinekaan',
      dimensi: 'Dimensi D — Mutu dan Relevansi Pembelajaran',
      kategori: 'Prioritas',
      baseSkor: 81.1,
      basePrev: 79.6,
      kab: 'Peringkat Atas Kab/Kota',
      nas: 'Peringkat Atas Nasional',
      rekom: 'Pertahankan budaya inklusif lintas usia, latar belakang pekerjaan, dan kesetaraan hak belajar.',
      arti: 'Warga satuan pendidikan menunjukkan toleransi tinggi, kesetaraan gender, dan keterbukaan terhadap keberagaman latar belakang peserta didik.',
      l1: [
        {
          kode: 'D.8.1',
          nama: 'Toleransi Agama dan Budaya',
          skor: clampScore(82.4 + shift),
          labelCapaian: scoreToLabel(clampScore(82.4 + shift)),
          penjelasanSingkat: 'Penghargaan terhadap keragaman keyakinan dan adat warga belajar.',
        },
        {
          kode: 'D.8.2',
          nama: 'Komitmen Kebangsaan',
          skor: clampScore(80.9 + shift),
          labelCapaian: scoreToLabel(clampScore(80.9 + shift)),
          penjelasanSingkat: 'Penerapan nilai Pancasila dan kepedulian sosial di lingkungan Tambora.',
        },
      ],
      l2: [
        {
          kode: 'D.10.1',
          nama: 'Iklim Inklusivitas Layanan Khusus',
          skor: clampScore(77.3 + shift),
          labelCapaian: scoreToLabel(clampScore(77.3 + shift)),
          penjelasanSingkat: 'Akomodasi layanan bagi peserta didik bekerja dan kebutuhan khusus.',
        },
      ],
      benahi: [
        {
          id: 'BEN-D8-1',
          standarSNP: 'Standar Pengelolaan',
          kodeKegiatanARKAS: '03.03.18',
          namaKegiatanARKAS: 'Pentas Budaya & Forum Kebinekaan Warga Belajar',
          kegiatanBenahi: 'Festival Karya & Kolaborasi Lintas Rombel',
          penjelasanImplementasi: 'Mengadakan pameran karya lintas angkatan sekaligus ruang dialog inklusif.',
          membutuhkanBiaya: true,
          jenjangTarget: 'Semua',
          materiJudul: 'Membangun Iklim Kebinekaan Inklusif — RGTK',
          materiUrl: 'https://guru.kemdikbud.go.id/',
        },
      ],
    }),
    mkInd({
      kode: 'D.18',
      nama: 'Kesiapsiagaan Bencana dan Pendidikan Perubahan Iklim',
      dimensi: 'Dimensi D — Mutu dan Relevansi Pembelajaran (Baru Maret 2026)',
      kategori: 'Baru Maret 2026',
      isBaruMaret2026: true,
      baseSkor: 61.5,
      basePrev: 61.5,
      kab: 'Baseline Awal 2026 (Kategori Sedang)',
      nas: 'Baseline Nasional 2026',
      rekom: 'Pasang peta jalur evakuasi kelas, jadwal simulasi tanggap kebakaran/banjir, serta integrasi materi perubahan iklim.',
      arti: 'Indikator rilis Maret 2026 untuk mengukur kesiapan infrastruktur keselamatan bencana, simulasi evakuasi warga belajar, dan kepedulian perubahan iklim.',
      l1: [
        {
          kode: 'D.18.1',
          nama: 'Ketersediaan SOP & Jalur Evakuasi Bencana',
          skor: clampScore(64.0 + shift),
          labelCapaian: scoreToLabel(clampScore(64.0 + shift)),
          penjelasanSingkat: 'Penandaan titik kumpul, APAR, kotak P3K, dan rute evakuasi darurat.',
        },
        {
          kode: 'D.18.2',
          nama: 'Simulasi Tanggap Darurat & Literasi Perubahan Iklim',
          skor: clampScore(59.0 + shift),
          labelCapaian: scoreToLabel(clampScore(59.0 + shift)),
          penjelasanSingkat: 'Pelatihan kesiapsiagaan kebakaran pemukiman padat, banjir, serta pengelolaan sampah.',
        },
      ],
      l2: [
        {
          kode: 'E.5.2',
          nama: 'Pemeliharaan Sarana Keamanan Gedung',
          skor: clampScore(65.5 + shift),
          labelCapaian: scoreToLabel(clampScore(65.5 + shift)),
          penjelasanSingkat: 'Inspeksi instalasi listrik, ventilasi, dan perlengkapan darurat tiap semester.',
        },
      ],
      benahi: [
        {
          id: 'BEN-D18-1',
          standarSNP: 'Standar Sarpras',
          kodeKegiatanARKAS: '05.08.02',
          namaKegiatanARKAS: 'Pengadaan Rambu Evakuasi, APAR & P3K Satuan Pendidikan Aman Bencana',
          kegiatanBenahi: 'Pemasangan Peta Jalur Evakuasi, Pengisian APAR & Simulasi SPAB Semesteran',
          penjelasanImplementasi: 'Bekerja sama dengan petugas Damkar/BPBD setempat untuk simulasi evakuasi darurat 1x per semester.',
          membutuhkanBiaya: true,
          jenjangTarget: 'Semua',
          materiJudul: 'Satuan Pendidikan Aman Bencana (SPAB) — RGTK',
          materiUrl: 'https://guru.kemdikbud.go.id/',
        },
      ],
    }),
    mkInd({
      kode: 'D.19',
      nama: 'Pembiasaan 7 Kebiasaan Anak Indonesia Hebat',
      dimensi: 'Dimensi D — Pembiasaan Karakter Harian (Baru Maret 2026)',
      kategori: 'Baru Maret 2026',
      isBaruMaret2026: true,
      baseSkor: 67.8,
      basePrev: 67.8,
      kab: 'Baseline Awal 2026 (Kategori Sedang)',
      nas: 'Baseline Nasional 2026',
      rekom: 'Gunakan jurnal pemantauan 7 kebiasaan (bangun pagi, beribadah, berolahraga, makan sehat bergizi, gemar belajar, bermasyarakat, tidur cepat).',
      arti: 'Indikator rilis Maret 2026 yang menilai pembudayaan 7 Kebiasaan Anak Indonesia Hebat secara terstruktur untuk jenjang Dasar dan Menengah.',
      l1: [
        {
          kode: 'D.19.1',
          nama: 'Kebiasaan Beribadah, Berolahraga & Pola Hidup Sehat',
          skor: clampScore(70.4 + shift),
          labelCapaian: scoreToLabel(clampScore(70.4 + shift)),
          penjelasanSingkat: 'Senam rutin pagi/sore, edukasi gizi seimbang, dan jam istirahat cukup.',
        },
        {
          kode: 'D.19.2',
          nama: 'Kebiasaan Gemar Belajar & Aktif Bermasyarakat',
          skor: clampScore(65.2 + shift),
          labelCapaian: scoreToLabel(clampScore(65.2 + shift)),
          penjelasanSingkat: 'Kemandirian belajar daring/luring serta keterlibatan bakti karang taruna.',
        },
      ],
      l2: [
        {
          kode: 'E.1.3',
          nama: 'Kemitraan Orang Tua dalam Pemantauan Kebiasaan',
          skor: clampScore(66.5 + shift),
          labelCapaian: scoreToLabel(clampScore(66.5 + shift)),
          penjelasanSingkat: 'Sinergi wali kelas dan orang tua memantau jurnal harian siswa.',
        },
      ],
      benahi: [
        {
          id: 'BEN-D19-DASAR',
          standarSNP: 'Standar Proses',
          kodeKegiatanARKAS: '03.03.21',
          namaKegiatanARKAS: 'Gerakan 7 Kebiasaan Anak Indonesia Hebat — Jenjang Dasar',
          kegiatanBenahi: 'Jurnal Harian 7 Kebiasaan & Senam Pagi Ceria (Paket A / SD)',
          penjelasanImplementasi: 'Pemantauan buku penghubung kebiasaan bangun pagi, sarapan bergizi, dan membaca bersama orang tua.',
          membutuhkanBiaya: false,
          jenjangTarget: 'Dasar',
          materiJudul: 'Panduan 7 Kebiasaan Jenjang Dasar — RGTK',
          materiUrl: 'https://guru.kemdikbud.go.id/',
        },
        {
          id: 'BEN-D19-MENENGAH',
          standarSNP: 'Standar Pengelolaan',
          kodeKegiatanARKAS: '03.03.22',
          namaKegiatanARKAS: 'Gerakan 7 Kebiasaan Anak Indonesia Hebat — Jenjang Menengah',
          kegiatanBenahi: 'Tantangan Kebugaran, Literasi Mandiri & Bakti Sosial Remaja (Paket B–C / SMP–SMA)',
          penjelasanImplementasi: 'Pelaporan refleksi mingguan kebiasaan gemar belajar, aktivitas sosial komunitas, dan manajemen tidur.',
          membutuhkanBiaya: true,
          jenjangTarget: 'Menengah',
          materiJudul: 'Panduan 7 Kebiasaan Jenjang Menengah — RGTK',
          materiUrl: 'https://guru.kemdikbud.go.id/',
        },
      ],
    }),
    mkInd({
      kode: 'E.6',
      nama: 'Pengelolaan Buku Pendidikan',
      dimensi: 'Dimensi E — Pengelolaan Sumber Daya Sekolah (Baru Maret 2026)',
      kategori: 'Baru Maret 2026',
      isBaruMaret2026: true,
      baseSkor: 64.9,
      basePrev: 64.9,
      kab: 'Baseline Awal 2026 (Kategori Sedang)',
      nas: 'Baseline Nasional 2026',
      rekom: 'Lakukan inventarisasi buku teks/modul cetak dan digital di Perpustakaan serta penataan rasio 1:1 untuk mapel utama.',
      arti: 'Indikator rilis Maret 2026 yang mengukur kecukupan rasio buku pendidikan terhadap jumlah siswa serta keteraturan pemeliharaan dan peminjamannya.',
      l1: [
        {
          kode: 'E.6.1',
          nama: 'Rasio Ketersediaan Buku Teks Utama & Modul',
          skor: clampScore(66.2 + shift),
          labelCapaian: scoreToLabel(clampScore(66.2 + shift)),
          penjelasanSingkat: 'Perbandingan jumlah buku teks pelajaran bermutu dengan peserta didik aktif.',
        },
        {
          kode: 'E.6.2',
          nama: 'Sirkulasi Peminjaman & Perawatan Koleksi Buku',
          skor: clampScore(63.6 + shift),
          labelCapaian: scoreToLabel(clampScore(63.6 + shift)),
          penjelasanSingkat: 'Keteraturan katalog perpustakaan digital, pelabelan, dan sirkulasi rutin.',
        },
      ],
      l2: [
        {
          kode: 'E.5.1',
          nama: 'Penganggaran Belanja Buku pada RKAS/BOP',
          skor: clampScore(65.0 + shift),
          labelCapaian: scoreToLabel(clampScore(65.0 + shift)),
          penjelasanSingkat: 'Alokasi dana pengadaan koleksi buku teks & pengayaan secara proporsional.',
        },
      ],
      benahi: [
        {
          id: 'BEN-E6-1',
          standarSNP: 'Standar Sarpras',
          kodeKegiatanARKAS: '05.02.03',
          namaKegiatanARKAS: 'Pengadaan & Katalogisasi Buku Teks Utama serta Bacaan Bermutu',
          kegiatanBenahi: 'Audit Katalog Perpustakaan & Pemenuhan Rasio Modul Cetak/Digital Siswa',
          penjelasanImplementasi: 'Mendata ulang buku yang tersedia di rak maupun repositori PDF Drive serta mengalokasikan anggaran belanja buku tahun berjalan.',
          membutuhkanBiaya: true,
          jenjangTarget: 'Semua',
          materiJudul: 'Tata Kelola Buku Pendidikan & Perpustakaan — RGTK',
          materiUrl: 'https://guru.kemdikbud.go.id/',
        },
      ],
    }),
  ];

  if (isPaud) {
    baseList.splice(
      3,
      0,
      mkInd({
        kode: 'A.4',
        nama: 'Kesiapan Bersekolah (PAUD)',
        dimensi: 'Dimensi A — Perkembangan Anak Usia Dini',
        kategori: 'Prioritas',
        baseSkor: 73.5,
        basePrev: 70.1,
        kab: 'Peringkat Menengah Atas PAUD Kab/Kota',
        nas: 'Peringkat Menengah Atas PAUD Nasional',
        rekom: 'Perkuat stimulasi motorik, prakeaksaraan, dan transisi PAUD ke SD yang menyenangkan.',
        arti: 'Anak menunjukkan kesiapan sosial emosional dan dasar literasi-numerasi awal melalui bermain bermakna.',
        l1: [
          {
            kode: 'A.4.1',
            nama: 'Kematangan Sosial Emosional & Kemandirian',
            skor: clampScore(74.8 + shift),
            labelCapaian: scoreToLabel(clampScore(74.8 + shift)),
            penjelasanSingkat: 'Kemampuan mengenali emosi, berbagi, dan bekerja sama dalam kelompok.',
            isPrioritasPaud: true,
          },
        ],
        l2: [
          {
            kode: 'D.1.1',
            nama: 'Pendekatan Bermain Sambil Belajar',
            skor: clampScore(72.1 + shift),
            labelCapaian: scoreToLabel(clampScore(72.1 + shift)),
            penjelasanSingkat: 'Rencana pembelajaran berpusat pada minat eksplorasi anak.',
          },
        ],
        benahi: [
          {
            id: 'BEN-A4-PAUD',
            standarSNP: 'Standar Proses',
            kodeKegiatanARKAS: '03.03.02',
            namaKegiatanARKAS: 'Penguatan Transisi PAUD ke SD Menyenangkan',
            kegiatanBenahi: 'Penyediaan Alat Permainan Edukatif (APE) & Asesmen Bermain Anak',
            penjelasanImplementasi: 'Mengganti tes calistung formal dengan observasi portofolio bermain anak.',
            membutuhkanBiaya: true,
            jenjangTarget: 'Dasar',
            materiJudul: 'Transisi PAUD-SD Menyenangkan — RGTK',
            materiUrl: 'https://guru.kemdikbud.go.id/',
          },
        ],
      })
    );
  }

  if (isSmk) {
    baseList.push(
      mkInd({
        kode: 'A.4',
        nama: 'Penyerapan Lulusan & Kesiapan Kerja (SMK/Vokasi)',
        dimensi: 'Dimensi A — Keterserapan Dunia Kerja',
        kategori: 'Prioritas',
        baseSkor: 69.2,
        basePrev: 66.4,
        kab: 'Peringkat Menengah Atas Vokasi Kab/Kota',
        nas: 'Peringkat Menengah Vokasi Nasional',
        rekom: 'Perluas kemitraan DUDI dan sertifikasi kompetensi keterampilan praktis peserta didik.',
        arti: 'Lulusan menunjukkan kesiapan bekerja, berwirausaha, atau melanjutkan studi sesuai bidang vokasi.',
        l1: [
          {
            kode: 'A.4.1',
            nama: 'Bekerja / Berwirausaha / Melanjutkan (BMW)',
            skor: clampScore(69.2 + shift),
            labelCapaian: scoreToLabel(clampScore(69.2 + shift)),
            penjelasanSingkat: 'Proporsi lulusan terserap di dunia kerja atau membuka usaha mandiri.',
          },
        ],
        l2: [
          {
            kode: 'D.17.1',
            nama: 'Link and Match dengan Dunia Usaha/Industri',
            skor: clampScore(67.4 + shift),
            labelCapaian: scoreToLabel(clampScore(67.4 + shift)),
            penjelasanSingkat: 'Penyelarasan kurikulum kejuruan bersama mitra industri lokal.',
          },
        ],
        benahi: [
          {
            id: 'BEN-A4-SMK',
            standarSNP: 'Standar Proses',
            kodeKegiatanARKAS: '03.05.01',
            namaKegiatanARKAS: 'Pelatihan Kewirausahaan & Uji Kompetensi Keahlian Vokasi',
            kegiatanBenahi: 'Inkubasi Usaha Mandiri Siswa & Magang Mitra Lokal Tambora',
            penjelasanImplementasi: 'Menghubungkan peserta didik dengan pelaku UMKM sekitar untuk proyek produksi nyata.',
            membutuhkanBiaya: true,
            jenjangTarget: 'Menengah',
            materiJudul: 'Link and Match Vokasi — RGTK',
            materiUrl: 'https://guru.kemdikbud.go.id/',
          },
        ],
      })
    );
  }

  return baseList;
}

export function buildDefaultRktForUnit(
  unit: SatuanPendidikanUnit,
  tahunData: TahunDataRapor
): RktPbdRow[] {
  const nowIso = new Date().toISOString();
  return [
    {
      RktID: `RKT-${tahunData}-${unit.jenjang}-001`,
      TahunData: tahunData,
      NPSN: unit.npsn,
      SatuanPendidikan: unit.namaSatuan,
      Jenjang: unit.jenjang,
      IdentifikasiMasalah: 'A.2 Kemampuan Numerasi (Capaian: Sedang)',
      AkarMasalah: 'D.1.3 Aktivasi Kognitif & Pemodelan Numerasi Kontekstual',
      StandarSNP: 'Standar Proses',
      KegiatanBenahi: 'Klinik Numerasi Harian Berbasis Masalah Nyata & Kombel Tutor',
      PenjelasanImplementasi: 'Mengintegrasikan latihan soal kontekstual keuangan & data pada setiap pekan KBM.',
      KodeKegiatan: '03.03.14',
      MembutuhkanBiaya: 'Ya',
      KegiatanTanpaAnggaran: 'Berbagi praktik baik numerasi di Kombel rutin',
      SumberInspirasi: 'Inspirasi Benahi A.2 Rapor Pendidikan 2026',
      Status: 'Berjalan',
      CreatedAt: nowIso,
      UpdatedAt: nowIso,
    },
    {
      RktID: `RKT-${tahunData}-${unit.jenjang}-002`,
      TahunData: tahunData,
      NPSN: unit.npsn,
      SatuanPendidikan: unit.namaSatuan,
      Jenjang: unit.jenjang,
      IdentifikasiMasalah: 'D.18 Kesiapsiagaan Bencana & Perubahan Iklim (Baru 2026)',
      AkarMasalah: 'D.18.1 Ketersediaan Jalur Evakuasi, APAR & Simulasi SPAB',
      StandarSNP: 'Standar Sarpras',
      KegiatanBenahi: 'Pemasangan Rambu Jalur Evakuasi & Simulasi Tanggap Bencana',
      PenjelasanImplementasi: 'Pemetaan titik kumpul aman dan latihan evakuasi darurat setiap semester.',
      KodeKegiatan: '05.08.02',
      MembutuhkanBiaya: 'Ya',
      KegiatanTanpaAnggaran: 'Sosialisasi rute evakuasi di apel pembukaan semester',
      SumberInspirasi: 'Indikator Baru Maret 2026 (D.18)',
      Status: 'Direncanakan',
      CreatedAt: nowIso,
      UpdatedAt: nowIso,
    },
    {
      RktID: `RKT-${tahunData}-${unit.jenjang}-003`,
      TahunData: tahunData,
      NPSN: unit.npsn,
      SatuanPendidikan: unit.namaSatuan,
      Jenjang: unit.jenjang,
      IdentifikasiMasalah: 'D.19 Pembiasaan 7 Kebiasaan Anak Indonesia Hebat (Baru 2026)',
      AkarMasalah: 'D.19.2 Pembudayaan Gemar Belajar, Olahraga & Bermasyarakat',
      StandarSNP: 'Standar Proses',
      KegiatanBenahi: 'Jurnal Pemantauan 7 Kebiasaan & Senam Sehat Rombel',
      PenjelasanImplementasi: 'Kolaborasi wali kelas dan orang tua memantau pembiasaan positif tanpa biaya tambahan.',
      KodeKegiatan: '03.03.21',
      MembutuhkanBiaya: 'Tidak',
      KegiatanTanpaAnggaran: 'Pengisian jurnal digital kebiasaan mingguan melalui Portal Siswa',
      SumberInspirasi: 'Indikator Baru Maret 2026 (D.19)',
      Status: 'Berjalan',
      CreatedAt: nowIso,
      UpdatedAt: nowIso,
    },
    {
      RktID: `RKT-${tahunData}-${unit.jenjang}-004`,
      TahunData: tahunData,
      NPSN: unit.npsn,
      SatuanPendidikan: unit.namaSatuan,
      Jenjang: unit.jenjang,
      IdentifikasiMasalah: 'E.6 Pengelolaan Buku Pendidikan (Baru 2026)',
      AkarMasalah: 'E.6.1 Rasio Ketersediaan Modul Teks & Katalog Bacaan',
      StandarSNP: 'Standar Sarpras',
      KegiatanBenahi: 'Audit Katalog Perpustakaan & Pengadaan Modul Belajar Siswa',
      PenjelasanImplementasi: 'Menyamakan inventaris buku teks cetak serta repositori PDF modul digital.',
      KodeKegiatan: '05.02.03',
      MembutuhkanBiaya: 'Ya',
      KegiatanTanpaAnggaran: 'Kurasi tautan modul PDF terbuka di Perpustakaan Digital',
      SumberInspirasi: 'Indikator Baru Maret 2026 (E.6)',
      Status: 'Direncanakan',
      CreatedAt: nowIso,
      UpdatedAt: nowIso,
    },
  ];
}

export function buildDefaultArkasForUnit(
  unit: SatuanPendidikanUnit,
  tahunData: TahunDataRapor
): ArkasPbdRow[] {
  const nowIso = new Date().toISOString();
  return [
    {
      ArkasPbdID: `ARK-${tahunData}-${unit.jenjang}-001`,
      RktID: `RKT-${tahunData}-${unit.jenjang}-001`,
      TahunData: tahunData,
      NPSN: unit.npsn,
      SatuanPendidikan: unit.namaSatuan,
      Jenjang: unit.jenjang,
      ProgramSNP: 'Pengembangan Standar Proses',
      SubProgram: 'Peningkatan Kompetensi Numerasi & Literasi',
      KodeKegiatan: '03.03.14',
      KegiatanARKAS: 'Workshop & Penyusunan Modul Latihan Numerasi Kontekstual',
      PenjelasanImplementasi: 'Penggandaan lembar kerja numerasi kontekstual & pertemuan Kombel tutor.',
      UraianKegiatan: 'Cetak Lembar Kerja & Konsumsi Kombel Tutor',
      BulanDianggarkan: 'Juli',
      Jumlah: 2,
      Satuan: 'Kegiatan',
      HargaSatuan: 750000,
      TotalAnggaran: 1500000,
      SumberDana: 'BOP Kesetaraan / BOS Reguler',
      Status: 'Disetujui',
      UpdatedAt: nowIso,
    },
    {
      ArkasPbdID: `ARK-${tahunData}-${unit.jenjang}-002`,
      RktID: `RKT-${tahunData}-${unit.jenjang}-002`,
      TahunData: tahunData,
      NPSN: unit.npsn,
      SatuanPendidikan: unit.namaSatuan,
      Jenjang: unit.jenjang,
      ProgramSNP: 'Pengembangan Sarana dan Prasarana',
      SubProgram: 'Satuan Pendidikan Aman Bencana (SPAB)',
      KodeKegiatan: '05.08.02',
      KegiatanARKAS: 'Pengadaan Papan Jalur Evakuasi, Isi Ulang APAR & P3K',
      PenjelasanImplementasi: 'Menunjang indikator baru D.18 Kesiapsiagaan Bencana.',
      UraianKegiatan: 'Paket Rambu Evakuasi & Perlengkapan Keselamatan Kelas',
      BulanDianggarkan: 'Agustus',
      Jumlah: 1,
      Satuan: 'Paket',
      HargaSatuan: 1250000,
      TotalAnggaran: 1250000,
      SumberDana: 'BOP Kesetaraan / BOS Reguler',
      Status: 'Draf RKAS',
      UpdatedAt: nowIso,
    },
    {
      ArkasPbdID: `ARK-${tahunData}-${unit.jenjang}-003`,
      RktID: `RKT-${tahunData}-${unit.jenjang}-004`,
      TahunData: tahunData,
      NPSN: unit.npsn,
      SatuanPendidikan: unit.namaSatuan,
      Jenjang: unit.jenjang,
      ProgramSNP: 'Pengembangan Sarana dan Prasarana',
      SubProgram: 'Pengelolaan Buku Pendidikan (E.6)',
      KodeKegiatan: '05.02.03',
      KegiatanARKAS: 'Pengadaan Modul Cetak & Buku Bacaan Bermutu',
      PenjelasanImplementasi: 'Menutup kesenjangan rasio ketersediaan buku per rombel.',
      UraianKegiatan: 'Paket Modul Pelajaran & Buku Literasi Rombel',
      BulanDianggarkan: 'September',
      Jumlah: 50,
      Satuan: 'Eksemplar',
      HargaSatuan: 45000,
      TotalAnggaran: 2250000,
      SumberDana: 'BOP Kesetaraan / BOS Reguler',
      Status: 'Draf RKAS',
      UpdatedAt: nowIso,
    },
  ];
}

export function buildDefaultEdsForUnit(
  unit: SatuanPendidikanUnit,
  tahunData: TahunDataRapor
): EdsButirRow[] {
  const nowIso = new Date().toISOString();
  const rows: Array<{
    no: string;
    snp: string;
    ind: string;
    pernyataan: string;
    intensitas: IntensitasEds;
    fokus: 'Ya' | 'Tidak';
    catatan: string;
  }> = [
    {
      no: 'EDS-01',
      snp: 'Standar Isi',
      ind: 'A.1',
      pernyataan: 'Pendidik menyusun perangkat ajar dan modul literasi sesuai fase perkembangan peserta didik.',
      intensitas: 'Sering',
      fokus: 'Ya',
      catatan: 'Modul PDF terunggah rapi pada Master Silabus.',
    },
    {
      no: 'EDS-02',
      snp: 'Standar Proses',
      ind: 'A.2',
      pernyataan: 'Pembelajaran numerasi dikaitkan dengan konteks kehidupan nyata dan asesmen formatif berkala.',
      intensitas: 'Kadang-kadang',
      fokus: 'Ya',
      catatan: 'Perlu penambahan soal kontekstual pada kelas Paket B dan C.',
    },
    {
      no: 'EDS-03',
      snp: 'Standar Kompetensi Lulusan',
      ind: 'A.3',
      pernyataan: 'Satuan pendidikan menanamkan nilai karakter gotong royong, akhlak mulia, dan kemandirian belajar.',
      intensitas: 'Sering',
      fokus: 'Tidak',
      catatan: 'Penilaian karakter rutin dicatat tiap semester.',
    },
    {
      no: 'EDS-04',
      snp: 'Standar Proses',
      ind: 'D.1',
      pernyataan: 'Pendidik melaksanakan pembelajaran berdiferensiasi yang memperhatikan jadwal siswa yang bekerja.',
      intensitas: 'Sering',
      fokus: 'Ya',
      catatan: 'Tersedia jadwal reguler dan jadwal fleksibel.',
    },
    {
      no: 'EDS-05',
      snp: 'Standar Pengelolaan',
      ind: 'D.4',
      pernyataan: 'Lingkungan belajar bebas perundungan dan memiliki tim/prosedur penanganan pengaduan siswa.',
      intensitas: 'Hampir Selalu',
      fokus: 'Tidak',
      catatan: 'Kanal konseling BK & pengaduan aktif dipantau.',
    },
    {
      no: 'EDS-06',
      snp: 'Standar Sarpras',
      ind: 'D.18',
      pernyataan: 'Satuan pendidikan memiliki rambu evakuasi darurat dan rutin mensosialisasikan kesiapsiagaan bencana.',
      intensitas: 'Kadang-kadang',
      fokus: 'Ya',
      catatan: 'Simulasi kebakaran & banjir perlu dijadwalkan rutin.',
    },
    {
      no: 'EDS-07',
      snp: 'Standar Proses',
      ind: 'D.19',
      pernyataan: 'Satuan pendidikan membudayakan 7 Kebiasaan Anak Indonesia Hebat bersama orang tua/wali.',
      intensitas: 'Kadang-kadang',
      fokus: 'Ya',
      catatan: 'Jurnal pembiasaan terhubung ke Portal Siswa & Orang Tua.',
    },
    {
      no: 'EDS-08',
      snp: 'Standar Sarpras',
      ind: 'E.6',
      pernyataan: 'Buku teks dan modul pembelajaran tersedia memadai dan terdata sirkulasinya di perpustakaan.',
      intensitas: 'Kadang-kadang',
      fokus: 'Ya',
      catatan: 'Sebagian koleksi sedang dialihkan ke katalog digital.',
    },
  ];

  return rows.map((r, idx) => {
    const opt = INTENSITAS_EDS_OPTIONS.find((o) => o.label === r.intensitas) || INTENSITAS_EDS_OPTIONS[2];
    return {
      EdsID: `EDS-${tahunData}-${unit.jenjang}-${String(idx + 1).padStart(3, '0')}`,
      TahunData: tahunData,
      NPSN: unit.npsn,
      SatuanPendidikan: unit.namaSatuan,
      Jenjang: unit.jenjang,
      NomorButir: r.no,
      StandarSNP: r.snp,
      IndikatorTerkait: r.ind,
      Pernyataan: r.pernyataan,
      Intensitas: opt.label,
      SkorIntensitas: opt.skor,
      LabelCapaian: opt.capaian,
      FokusPerencanaan: r.fokus,
      CatatanRefleksi: r.catatan,
      UpdatedAt: nowIso,
    };
  });
}

export function buildDefaultMonevForUnit(
  unit: SatuanPendidikanUnit,
  tahunData: TahunDataRapor
): MonevPbdRow[] {
  const nowIso = new Date().toISOString();
  return [
    {
      MonevID: `MNV-${tahunData}-${unit.jenjang}-01`,
      TahunData: tahunData,
      NPSN: unit.npsn,
      SatuanPendidikan: unit.namaSatuan,
      Jenjang: unit.jenjang,
      Tahap: 'Tahap 1 · Triwulan I',
      NamaTahapan: 'Diseminasi Rapor Pendidikan & Penetapan Prioritas IRB',
      Tujuan: 'Memastikan kepala satuan, tutor, dan bendahara menyepakati fokus RKT & sinkronisasi ARKAS.',
      Status: 'Tuntas',
      RealisasiPersen: 100,
      SerapanAnggaranPersen: 45,
      BuktiPerubahan: 'Berita acara rapat Kombel dan dokumen RKT telah tersimpan di Supabase.',
      RekomendasiTindakLanjut: 'Lanjutkan pelaksanaan klinik numerasi dan audit koleksi buku E.6.',
      UpdatedAt: nowIso,
    },
    {
      MonevID: `MNV-${tahunData}-${unit.jenjang}-02`,
      TahunData: tahunData,
      NPSN: unit.npsn,
      SatuanPendidikan: unit.namaSatuan,
      Jenjang: unit.jenjang,
      Tahap: 'Tahap 2 · Semester Berjalan',
      NamaTahapan: 'Monitoring Implementasi Benahi & Serapan RKAS/ARKAS',
      Tujuan: 'Mengevaluasi pelaksanaan program prioritas D.18, D.19, E.6 dan kemajuan pembelajaran.',
      Status: 'Berproses',
      RealisasiPersen: 65,
      SerapanAnggaranPersen: 60,
      BuktiPerubahan: 'Modul numerasi sudah diterapkan di kelas Paket A–C; simulasi SPAB terjadwal.',
      RekomendasiTindakLanjut: 'Selesaikan pengadaan rambu evakuasi dan laporan bukti foto kegiatan.',
      UpdatedAt: nowIso,
    },
    {
      MonevID: `MNV-${tahunData}-${unit.jenjang}-03`,
      TahunData: tahunData,
      NPSN: unit.npsn,
      SatuanPendidikan: unit.namaSatuan,
      Jenjang: unit.jenjang,
      Tahap: 'Tahap 3 · Evaluasi Akhir Tahun',
      NamaTahapan: 'Refleksi Dampak Perubahan Mutu & Persiapan Siklus Tahun Berikutnya',
      Tujuan: 'Mengukur kenaikan skor capaian literasi, numerasi, dan kualitas tata kelola satuan.',
      Status: 'Belum Dimulai',
      RealisasiPersen: 15,
      SerapanAnggaranPersen: 20,
      BuktiPerubahan: 'Menunggu rekap asesmen sumatif akhir tahun dan Sulingjar terbaru.',
      RekomendasiTindakLanjut: 'Jadwalkan rapat refleksi akhir tahun sebelum rilis Rapor Pendidikan berikutnya.',
      UpdatedAt: nowIso,
    },
  ];
}
