import { DataMasterKey, SidebarModuleKey, TableSchema } from '../types/index';

export const SISWA_COLUMNS: string[] = [
  'NoPDKT', 'TahunMasuk', 'NISN', 'NamaLengkap', 'JenisKelamin', 'TempatLahir', 'TanggalLahir', 'NIK',
  'AnakKe', 'Saudara', 'Agama', 'GolonganDarah', 'TinggiBadan', 'BeratBadan', 'Prestasi', 'Hobi',
  'CatatanPenting', 'Alamat', 'RT', 'RW', 'Kelurahan', 'Kecamatan', 'Kota', 'Provinsi', 'KodePos',
  'JenisTinggal', 'AlatTransportasi', 'NomorHP', 'Email', 'AsalSekolah', 'SKHUN', 'PenerimaKPS',
  'PenerimaKJP', 'NomorKJP', 'BankKJP', 'NoRekeningKJP', 'PenerimaPIP', 'NomorPIP', 'PenerimaSantunan',
  'PasFoto', 'NomorKartuKeluarga', 'NamaAyah', 'NIKAyah', 'TempatLahirAyah', 'TanggalLahirAyah',
  'PendidikanAyah', 'PekerjaanAyah', 'PenghasilanAyah', 'TeleponAyah', 'StatusAyah', 'NamaIbu', 'NIKIbu',
  'TempatLahirIbu', 'TanggalLahirIbu', 'PendidikanIbu', 'PekerjaanIbu', 'PenghasilanIbu', 'TeleponIbu',
  'StatusIbu', 'StatusYatim', 'NamaWali', 'TempatLahirWali', 'TanggalLahirWali', 'PendidikanWali',
  'PekerjaanWali', 'PenghasilanWali', 'Hubungan', 'TeleponWali', 'AktaKelahiran', 'KartuKeluarga', 'KIA',
  'KTPAyah', 'KTPIbu', 'Ijazah', 'SKL', 'KTPWali', 'Rapor', 'SuratPindah', 'SuratKeterangan',
  'SuratDomisili', 'SKTMUrl', 'KartuKJPUrl', 'BukuRekeningKJPUrl', 'SuratKematianAyahUrl',
  'SuratKematianIbuUrl', 'StatusBekerja', 'KelompokBelajar', 'CatatanSosial', 'FormPendaftaran',
  'SPernyataan', 'SKesanggupan', 'BerkasLainnya', 'Status', 'KelasSaatIni',
  '2023', '2024', '2025', '2026', '2027'
];

export const DATA_MASTER_SCHEMAS: Record<DataMasterKey, TableSchema> = {
  SISWA: {
    key: 'SISWA',
    title: 'Data Master Siswa (99 Kolom)',
    description: 'Database lengkap profil siswa, domisili, keluarga, bantuan sosial, berkas, dan histori kelas.',
    category: 'master',
    columns: SISWA_COLUMNS,
    idColumn: 'NoPDKT',
    classColumn: 'KelasSaatIni',
    studentNameColumn: 'NamaLengkap',
    studentIdColumn: 'NISN',
    photoColumn: 'PasFoto',
    statusColumn: 'Status',
    dateColumn: 'TanggalLahir',
    groups: [
      {
        id: 'identitas',
        label: 'Identitas & Fisik',
        columns: [
          'NoPDKT', 'TahunMasuk', 'NISN', 'NamaLengkap', 'JenisKelamin', 'TempatLahir', 'TanggalLahir',
          'NIK', 'AnakKe', 'Saudara', 'Agama', 'GolonganDarah', 'TinggiBadan', 'BeratBadan', 'PasFoto',
          'Prestasi', 'Hobi', 'CatatanPenting', 'Status', 'KelasSaatIni', 'KelompokBelajar'
        ]
      },
      {
        id: 'alamat',
        label: 'Alamat & Kontak',
        columns: [
          'Alamat', 'RT', 'RW', 'Kelurahan', 'Kecamatan', 'Kota', 'Provinsi', 'KodePos',
          'JenisTinggal', 'AlatTransportasi', 'NomorHP', 'Email', 'AsalSekolah', 'SKHUN', 'StatusBekerja'
        ]
      },
      {
        id: 'bantuan',
        label: 'Bantuan KPS / KJP / PIP',
        columns: [
          'PenerimaKPS', 'PenerimaKJP', 'NomorKJP', 'BankKJP', 'NoRekeningKJP',
          'PenerimaPIP', 'NomorPIP', 'PenerimaSantunan', 'StatusYatim', 'CatatanSosial'
        ]
      },
      {
        id: 'keluarga',
        label: 'Ayah, Ibu & Wali',
        columns: [
          'NomorKartuKeluarga', 'NamaAyah', 'NIKAyah', 'TempatLahirAyah', 'TanggalLahirAyah',
          'PendidikanAyah', 'PekerjaanAyah', 'PenghasilanAyah', 'TeleponAyah', 'StatusAyah',
          'NamaIbu', 'NIKIbu', 'TempatLahirIbu', 'TanggalLahirIbu', 'PendidikanIbu', 'PekerjaanIbu',
          'PenghasilanIbu', 'TeleponIbu', 'StatusIbu', 'NamaWali', 'TempatLahirWali', 'TanggalLahirWali',
          'PendidikanWali', 'PekerjaanWali', 'PenghasilanWali', 'Hubungan', 'TeleponWali'
        ]
      },
      {
        id: 'berkas',
        label: 'Dokumen & Berkas',
        columns: [
          'AktaKelahiran', 'KartuKeluarga', 'KIA', 'KTPAyah', 'KTPIbu', 'Ijazah', 'SKL', 'KTPWali',
          'Rapor', 'SuratPindah', 'SuratKeterangan', 'SuratDomisili', 'SKTMUrl', 'KartuKJPUrl',
          'BukuRekeningKJPUrl', 'SuratKematianAyahUrl', 'SuratKematianIbuUrl', 'FormPendaftaran',
          'SPernyataan', 'SKesanggupan', 'BerkasLainnya'
        ]
      },
      {
        id: 'riwayat',
        label: 'Riwayat Tahun (2023-2027)',
        columns: ['2023', '2024', '2025', '2026', '2027']
      }
    ]
  },
  BERKAS_SISWA: {
    key: 'BERKAS_SISWA',
    title: 'Berkas Siswa',
    description: 'Arsip digital dokumen pendukung peserta didik.',
    category: 'master',
    columns: ['BerkasID', 'NoPDKT', 'NISN', 'NamaSiswa', 'Kelas', 'Kategori', 'NamaDokumen', 'FileUrl', 'TipeFile', 'Keterangan', 'TanggalUpload', 'DiunggahOleh', 'CreatedAt', 'UpdatedAt'],
    idColumn: 'BerkasID',
    classColumn: 'Kelas',
    studentNameColumn: 'NamaSiswa',
    studentIdColumn: 'NISN',
    dateColumn: 'TanggalUpload'
  },
  ORANG_TUA: {
    key: 'ORANG_TUA',
    title: 'Data Orang Tua / Wali',
    description: 'Data induk ayah, ibu, dan wali murid.',
    category: 'master',
    columns: ['OrtuID', 'SiswaID', 'NamaSiswa', 'NISN', 'Hubungan', 'Nama', 'NIK', 'TempatLahir', 'TanggalLahir', 'Pendidikan', 'Pekerjaan', 'Penghasilan', 'NoHP', 'Alamat', 'StatusHidup', 'CreatedAt', 'UpdatedAt'],
    idColumn: 'OrtuID',
    studentNameColumn: 'NamaSiswa',
    studentIdColumn: 'NISN',
    statusColumn: 'StatusHidup'
  },
  TAHUN_AJARAN: {
    key: 'TAHUN_AJARAN',
    title: 'Tahun Ajaran',
    description: 'Pengaturan periode tahun pelajaran aktif.',
    category: 'master',
    columns: ['TAID', 'Nama', 'TahunMulai', 'TahunSelesai', 'TanggalMulai', 'TanggalSelesai', 'Aktif'],
    idColumn: 'TAID',
    statusColumn: 'Aktif'
  },
  SEMESTER: {
    key: 'SEMESTER',
    title: 'Semester',
    description: 'Konfigurasi semester ganjil dan genap per tahun ajaran.',
    category: 'master',
    columns: ['SemesterID', 'Nama', 'TahunAjaranID', 'TahunPelajaran', 'Semester', 'TanggalMulai', 'TanggalSelesai', 'Aktif'],
    idColumn: 'SemesterID',
    statusColumn: 'Aktif'
  },
  JENJANG: {
    key: 'JENJANG',
    title: 'Jenjang Pendidikan',
    description: 'Referensi jenjang pendidikan dan rentang tingkat.',
    category: 'master',
    columns: ['JenjangID', 'Kode', 'NamaJenjang', 'TingkatAwal', 'TingkatTengah', 'TingkatAkhir', 'Keterangan', 'Aktif'],
    idColumn: 'JenjangID',
    statusColumn: 'Aktif'
  },
  KELAS: {
    key: 'KELAS',
    title: 'Data Kelas / Rombel',
    description: 'Daftar kelas, wali kelas, tutor, ruangan, dan kapasitas.',
    category: 'master',
    columns: ['KelasID', 'NamaKelas', 'JenjangID', 'Tingkat', 'WaliKelasID', 'NamaWaliKelas', 'NamaTutor', 'Ruangan', 'Kapasitas', 'TahunAjaran', 'Status'],
    idColumn: 'KelasID',
    classColumn: 'NamaKelas',
    statusColumn: 'Status'
  },
  'MATA PELAJARAN': {
    key: 'MATA PELAJARAN',
    title: 'Mata Pelajaran',
    description: 'Daftar mata pelajaran, KKM, guru pengampu, fase, dan beban JP.',
    category: 'master',
    columns: ['MapelID', 'Kode', 'NamaMapel', 'Kategori', 'KKM', 'GuruID', 'GuruPengampu', 'Jenjang', 'Kelas', 'Kelompok', 'Fase', 'BebanJP', 'Status'],
    idColumn: 'MapelID',
    classColumn: 'Kelas',
    subjectColumn: 'NamaMapel',
    statusColumn: 'Status'
  },
  JENIS_UJIAN: {
    key: 'JENIS_UJIAN',
    title: 'Jenis Ujian',
    description: 'Kategori evaluasi seperti PTS, PAS, ASAT, Try Out, dan bobot nilai.',
    category: 'master',
    columns: ['JenisUjianID', 'Kode', 'NamaJenisUjian', 'BobotNilai', 'MinimalKKM', 'DurasiDefaultMenit', 'Keterangan', 'Status'],
    idColumn: 'JenisUjianID',
    statusColumn: 'Status'
  },
  BERKAS_RAPOR: {
    key: 'BERKAS_RAPOR',
    title: 'Berkas Rapor',
    description: 'Arsip file rapor semester siswa.',
    category: 'master',
    columns: ['BerkasRaporID', 'NoPDKT', 'NISN', 'NamaSiswa', 'Kelas', 'TahunPelajaran', 'Semester', 'JenisRapor', 'NamaDokumen', 'FileUrl', 'TipeFile', 'Catatan', 'TanggalUpload', 'DiunggahOleh', 'CreatedAt', 'UpdatedAt'],
    idColumn: 'BerkasRaporID',
    classColumn: 'Kelas',
    studentNameColumn: 'NamaSiswa',
    studentIdColumn: 'NISN'
  },
  MATERI_DIGITAL: {
    key: 'MATERI_DIGITAL',
    title: 'Materi Digital',
    description: 'Repository modul ajar, PDF, dan media pembelajaran per mapel & kelas.',
    category: 'master',
    columns: ['MateriID', 'Judul', 'Mapel', 'Kelas', 'Guru', 'Deskripsi', 'FileUrl', 'TipeMateri', 'UkuranFile', 'Status', 'CreatedAt'],
    idColumn: 'MateriID',
    classColumn: 'Kelas',
    subjectColumn: 'Mapel',
    statusColumn: 'Status'
  },
  MASTER_SILABUS: {
    key: 'MASTER_SILABUS',
    title: 'Master Silabus',
    description: 'Pemetaan silabus modul, tema, dan sub-tugas per jenjang & mata pelajaran.',
    category: 'master',
    columns: ['id', 'no', 'kodeJenjang', 'Jenjang', 'kelas', 'semester', 'kodeMapel', 'NamaMapel', 'noModul', 'temaModul', 'subKe', 'kodeSubTugas', 'topikSubTugas', 'status', 'keterangan', 'fileUrl', 'fileName'],
    idColumn: 'id',
    classColumn: 'kelas',
    subjectColumn: 'NamaMapel',
    statusColumn: 'status'
  },
  BIAYA: {
    key: 'BIAYA',
    title: 'Master Biaya',
    description: 'Daftar komponen tarif SPP, ujian, kegiatan, dan biaya pendidikan.',
    category: 'master',
    columns: ['No', 'BiayaID', 'KodeBiaya', 'NamaBiaya', 'Kategori', 'Jenjang', 'Target_Kelas', 'KelasID', 'SiswaID', 'NamaSiswa', 'Nominal', 'Periode', 'Wajib', 'Status', 'Keterangan', 'CreatedAt', 'UpdatedAt'],
    idColumn: 'BiayaID',
    classColumn: 'Target_Kelas',
    studentNameColumn: 'NamaSiswa',
    currencyColumns: ['Nominal'],
    statusColumn: 'Status'
  }
};

export const SIDEBAR_MODULE_SCHEMAS: Record<SidebarModuleKey, TableSchema> = {
  'ULANG TAHUN': {
    key: 'ULANG TAHUN',
    title: 'Ulang Tahun Siswa',
    description: 'Daftar siswa yang berulang tahun hari ini, bulan ini, atau tanggal tertentu.',
    category: 'kesiswaan',
    columns: ['NoPDKT', 'NISN', 'NamaLengkap', 'KelasSaatIni', 'TanggalLahir', 'Usia', 'HariLagi', 'NomorHP', 'Status'],
    idColumn: 'NoPDKT',
    classColumn: 'KelasSaatIni',
    studentNameColumn: 'NamaLengkap',
    studentIdColumn: 'NISN',
    dateColumn: 'TanggalLahir',
    statusColumn: 'Status'
  },
  YATIM_PIATU: {
    key: 'YATIM_PIATU',
    title: 'Data Yatim Piatu & Bantuan',
    description: 'Pendataan status orang tua dan penerima bantuan KPS, PIP, KJP, dan santunan.',
    category: 'kesiswaan',
    columns: ['YatimID', 'NoPDKT', 'NISN', 'NamaSiswa', 'Kelas', 'StatusYatim', 'NamaAyah', 'StatusAyah', 'NamaIbu', 'StatusIbu', 'NamaWali', 'NoHPWali', 'Alamat', 'PenerimaKPS_PIP', 'PenerimaPIP', 'NomorPIP', 'PenerimaKJP', 'NomorKJP', 'BankKJP', 'NoRekeningKJP', 'PenerimaSantunan', 'SKTMUrl', 'Keterangan', 'CreatedAt', 'UpdatedAt'],
    idColumn: 'YatimID',
    classColumn: 'Kelas',
    studentNameColumn: 'NamaSiswa',
    studentIdColumn: 'NISN',
    statusColumn: 'StatusYatim'
  },
  REKAP_SISWA_KELURAHAN: {
    key: 'REKAP_SISWA_KELURAHAN',
    title: 'Rekap Siswa Per Kelurahan',
    description: 'Sebaran demografis siswa berdasarkan RT, RW, Kelurahan, Kecamatan, dan Kota.',
    category: 'kesiswaan',
    columns: ['RekapKelurahanID', 'NamaSiswa', 'NISN', 'RW', 'RT', 'Kelurahan', 'Kecamatan', 'Kota', 'Kelas', 'Status', 'JenisKelamin', 'Alamat', 'NamaAyah', 'NamaIbu', 'NoHP', 'StatusYatim', 'CreatedAt', 'UpdatedAt'],
    idColumn: 'RekapKelurahanID',
    classColumn: 'Kelas',
    studentNameColumn: 'NamaSiswa',
    studentIdColumn: 'NISN',
    statusColumn: 'Status'
  },
  PRESTASI_SISWA: {
    key: 'PRESTASI_SISWA',
    title: 'Prestasi Siswa',
    description: 'Catatan prestasi akademik dan non-akademik beserta poin penghargaan.',
    category: 'kesiswaan',
    columns: ['PrestasiID', 'SiswaID', 'NISN', 'NamaSiswa', 'Kelas', 'NamaPrestasi', 'Bidang', 'Tingkat', 'Peringkat', 'Tahun', 'Penyelenggara', 'NoSertifikat', 'SertifikatUrl', 'PoinReward', 'Status', 'CreatedAt'],
    idColumn: 'PrestasiID',
    classColumn: 'Kelas',
    studentNameColumn: 'NamaSiswa',
    studentIdColumn: 'NISN',
    statusColumn: 'Status'
  },
  KENAIKAN_KELAS: {
    key: 'KENAIKAN_KELAS',
    title: 'Kenaikan Kelas',
    description: 'Proses dan keputusan kenaikan kelas peserta didik per tahun ajaran.',
    category: 'kesiswaan',
    columns: ['KenaikanID', 'SiswaID', 'NISN', 'NamaSiswa', 'KelasAsal', 'KelasTujuan', 'TahunAjaran', 'Semester', 'StatusKenaikan', 'CatatanKeputusan', 'TanggalProses', 'CreatedAt', 'UpdatedAt', 'TAHUNMASUK'],
    idColumn: 'KenaikanID',
    classColumn: 'KelasAsal',
    studentNameColumn: 'NamaSiswa',
    studentIdColumn: 'NISN',
    statusColumn: 'StatusKenaikan',
    dateColumn: 'TanggalProses'
  },
  KELULUSAN: {
    key: 'KELULUSAN',
    title: 'Kelulusan',
    description: 'Penetapan kelulusan, nomor SKL, nomor ijazah, nilai akhir, dan predikat.',
    category: 'kesiswaan',
    columns: ['KelulusanID', 'SiswaID', 'NISN', 'NamaSiswa', 'KelasTerakhir', 'TahunLulus', 'NomorSKL', 'NomorIjazah', 'NilaiAkhir', 'Predikat', 'StatusKelulusan', 'Keterangan', 'TanggalLulus', 'CreatedAt', 'UpdatedAt'],
    idColumn: 'KelulusanID',
    classColumn: 'KelasTerakhir',
    studentNameColumn: 'NamaSiswa',
    studentIdColumn: 'NISN',
    statusColumn: 'StatusKelulusan',
    dateColumn: 'TanggalLulus'
  },
  ALUMNI: {
    key: 'ALUMNI',
    title: 'Data Alumni',
    description: 'Tracer study lulusan beserta informasi studi lanjut dan pekerjaan.',
    category: 'kesiswaan',
    columns: ['AlumniID', 'Nama', 'NISN', 'JenisKelamin', 'KelasTerakhir', 'TahunLulus', 'StatusLanjut', 'NamaKampus_Instansi', 'Jurusan_Pekerjaan', 'Kontak', 'Email', 'Alamat', 'CreatedAt'],
    idColumn: 'AlumniID',
    classColumn: 'KelasTerakhir',
    studentNameColumn: 'Nama',
    studentIdColumn: 'NISN',
    statusColumn: 'StatusLanjut'
  },
  ABSENSI: {
    key: 'ABSENSI',
    title: 'Absensi Siswa',
    description: 'Log kehadiran harian, jam masuk/pulang, koordinat lokasi, dan QRCode.',
    category: 'akademik',
    columns: ['AbsenID', 'Tanggal', 'SiswaID', 'NISN', 'NamaSiswa', 'KelasID', 'NamaKelas', 'JamMasuk', 'JamPulang', 'Status', 'Keterangan', 'Lokasi', 'Latitude', 'Longitude', 'QRCode', 'PetugasID', 'CreatedAt', 'UpdatedAt'],
    idColumn: 'AbsenID',
    classColumn: 'NamaKelas',
    studentNameColumn: 'NamaSiswa',
    studentIdColumn: 'NISN',
    statusColumn: 'Status',
    dateColumn: 'Tanggal'
  },
  TUGAS: {
    key: 'TUGAS',
    title: 'Manajemen Tugas',
    description: 'Penugasan siswa terintegrasi silabus, tenggat, dan status publikasi.',
    category: 'akademik',
    columns: ['TugasID', 'Judul', 'Mapel', 'Kelas', 'Guru', 'Tenggat', 'Kategori', 'Petunjuk', 'Kumpul', 'TotalSiswa', 'Status', 'NilaiRataRata', 'CreatedAt', 'UpdatedAt', 'TanggalMulai', 'PublishStatus', 'ShowScoreToStudent', 'SilabusID', 'KodeSubTugas', 'TemaModul', 'TopikSubTugas', 'Semester', 'FileUrl', 'FileName', 'JumlahSoal'],
    idColumn: 'TugasID',
    classColumn: 'Kelas',
    subjectColumn: 'Mapel',
    statusColumn: 'Status',
    dateColumn: 'Tenggat'
  },
  PENGUMPULAN_TUGAS: {
    key: 'PENGUMPULAN_TUGAS',
    title: 'Pengumpulan Tugas',
    description: 'Daftar pengumpulan berkas tugas siswa dan catatan penilaian guru.',
    category: 'akademik',
    columns: ['PengumpulanID', 'TugasID', 'JudulTugas', 'SiswaID', 'NISN', 'NamaSiswa', 'Kelas', 'Status', 'Nilai', 'CatatanGuru', 'FileUrl', 'WaktuKumpul', 'CreatedAt'],
    idColumn: 'PengumpulanID',
    classColumn: 'Kelas',
    studentNameColumn: 'NamaSiswa',
    studentIdColumn: 'NISN',
    statusColumn: 'Status',
    dateColumn: 'WaktuKumpul'
  },
  'NILAI TUGAS': {
    key: 'NILAI TUGAS',
    title: 'Nilai Tugas & Evaluasi',
    description: 'Rekap nilai formatif, UTS/STS, UAS/SAS, nilai akhir, KKM, dan capaian kompetensi.',
    category: 'akademik',
    columns: ['NilaiID', 'SiswaID', 'NISN', 'NamaSiswa', 'Kelas', 'Mapel', 'Guru', 'Semester', 'TahunAjaran', 'TipePenilaian', 'SumberNilai', 'JudulPenilaian', 'NilaiAngka', 'NilaiFormatif_TP', 'NilaiUTS_STS', 'NilaiUAS_SAS', 'NilaiAkhir', 'KKM', 'Predikat', 'CapaianKompetensi', 'StatusTuntas', 'Keterangan', 'TanggalPenilaian', 'CreatedAt', 'UpdatedAt'],
    idColumn: 'NilaiID',
    classColumn: 'Kelas',
    subjectColumn: 'Mapel',
    studentNameColumn: 'NamaSiswa',
    studentIdColumn: 'NISN',
    statusColumn: 'StatusTuntas',
    dateColumn: 'TanggalPenilaian'
  },
  RAPOR: {
    key: 'RAPOR',
    title: 'Rapor Mutu Pendidikan',
    description: 'Indikator mutu, skor capaian, delta perubahan, dan rekomendasi PBD.',
    category: 'akademik',
    columns: ['RaporMutuID', 'Tahun', 'Jenjang', 'KodeIndikator', 'NamaIndikator', 'SkorCapaian', 'LabelCapaian', 'Kategori', 'SkorTahunLalu', 'DeltaPerubahan', 'RekomendasiPBD', 'UpdatedAt'],
    idColumn: 'RaporMutuID',
    statusColumn: 'LabelCapaian'
  },
  TAGIHAN: {
    key: 'TAGIHAN',
    title: 'Tagihan Siswa',
    description: 'Daftar tagihan biaya pendidikan, diskon, pembayaran masuk, dan sisa tunggakan.',
    category: 'keuangan',
    columns: ['TagihanID', 'NoPDKT', 'NamaSiswa', 'Kelas', 'KodeBiaya', 'NamaBiaya', 'TahunAjaran', 'Semester', 'TanggalTagihan', 'JatuhTempo', 'Nominal', 'Diskon', 'TotalTagihan', 'TanggalBayar', 'TotalBayar', 'SisaTagihan', 'Status', 'Keterangan'],
    idColumn: 'TagihanID',
    classColumn: 'Kelas',
    studentNameColumn: 'NamaSiswa',
    currencyColumns: ['Nominal', 'Diskon', 'TotalTagihan', 'TotalBayar', 'SisaTagihan'],
    statusColumn: 'Status',
    dateColumn: 'TanggalTagihan'
  },
  PEMBAYARAN: {
    key: 'PEMBAYARAN',
    title: 'Pembayaran',
    description: 'Riwayat transaksi pembayaran tagihan siswa.',
    category: 'keuangan',
    columns: ['PembayaranID', 'TagihanID', 'InvoiceID', 'SiswaID', 'NamaSiswa', 'Kelas', 'Tanggal', 'MetodePembayaran', 'Nominal', 'Status', 'Catatan'],
    idColumn: 'PembayaranID',
    classColumn: 'Kelas',
    studentNameColumn: 'NamaSiswa',
    currencyColumns: ['Nominal'],
    statusColumn: 'Status',
    dateColumn: 'Tanggal'
  },
  INVOICE: {
    key: 'INVOICE',
    title: 'Invoice',
    description: 'Daftar faktur tagihan dan bukti transaksi keuangan siswa.',
    category: 'keuangan',
    columns: ['InvoiceID', 'PembayaranID', 'TagihanID', 'SiswaID', 'NamaSiswa', 'Kelas', 'Tanggal', 'MetodePembayaran', 'Total', 'Status', 'Catatan'],
    idColumn: 'InvoiceID',
    classColumn: 'Kelas',
    studentNameColumn: 'NamaSiswa',
    currencyColumns: ['Total'],
    statusColumn: 'Status',
    dateColumn: 'Tanggal'
  },
  TABUNGAN: {
    key: 'TABUNGAN',
    title: 'Tabungan Siswa',
    description: 'Mutasi setoran dan penarikan saldo tabungan peserta didik.',
    category: 'keuangan',
    columns: ['No', 'TabunganID', 'SiswaID', 'NISN', 'NamaSiswa', 'Kelas', 'Tanggal', 'Jenis', 'Debit', 'Kredit', 'SaldoSebelumnya', 'SaldoAkhir', 'PetugasID', 'Keterangan', 'Status', 'CreatedAt'],
    idColumn: 'TabunganID',
    classColumn: 'Kelas',
    studentNameColumn: 'NamaSiswa',
    studentIdColumn: 'NISN',
    currencyColumns: ['Debit', 'Kredit', 'SaldoSebelumnya', 'SaldoAkhir'],
    statusColumn: 'Status',
    dateColumn: 'Tanggal'
  },
  KAS: {
    key: 'KAS',
    title: 'Buku Kas Sekolah',
    description: 'Arus kas masuk dan keluar operasional sekolah.',
    category: 'keuangan',
    columns: ['KasID', 'Tanggal', 'Kategori', 'Jenis', 'Masuk', 'Keluar', 'Nominal', 'Keterangan', 'Petugas', 'Referensi', 'Status', 'CreatedAt', 'UpdatedAt'],
    idColumn: 'KasID',
    currencyColumns: ['Masuk', 'Keluar', 'Nominal'],
    statusColumn: 'Status',
    dateColumn: 'Tanggal'
  },
  PENGELUARAN: {
    key: 'PENGELUARAN',
    title: 'Pengeluaran',
    description: 'Catatan belanja dan pengeluaran dana sekolah beserta bukti.',
    category: 'keuangan',
    columns: ['PengeluaranID', 'Tanggal', 'Kategori', 'NamaPengeluaran', 'Nominal', 'Penerima', 'MetodePembayaran', 'BuktiUrl', 'PetugasID', 'Keterangan', 'Status', 'CreatedAt', 'UpdatedAt'],
    idColumn: 'PengeluaranID',
    currencyColumns: ['Nominal'],
    statusColumn: 'Status',
    dateColumn: 'Tanggal'
  },
  PENDAPATAN: {
    key: 'PENDAPATAN',
    title: 'Pendapatan',
    description: 'Catatan sumber penerimaan dan pendapatan sekolah.',
    category: 'keuangan',
    columns: ['PendapatanID', 'Tanggal', 'SumberDana', 'Kategori', 'Uraian', 'Nominal', 'MetodePembayaran', 'NoBukti', 'PenanggungJawab', 'Keterangan', 'Status', 'CreatedAt'],
    idColumn: 'PendapatanID',
    currencyColumns: ['Nominal'],
    statusColumn: 'Status',
    dateColumn: 'Tanggal'
  },
  BERKAS_KEUANGAN: {
    key: 'BERKAS_KEUANGAN',
    title: 'Berkas Keuangan',
    description: 'Arsip dokumen pertanggungjawaban, SPJ, dan laporan anggaran.',
    category: 'keuangan',
    columns: ['BerkasID', 'NomorBerkas', 'NamaBerkas', 'Kategori', 'TahunAnggaran', 'TanggalUpload', 'DiunggahOleh', 'FileUrl', 'FileSize', 'Status', 'Keterangan', 'CreatedAt'],
    idColumn: 'BerkasID',
    statusColumn: 'Status',
    dateColumn: 'TanggalUpload'
  }
};

export const DATA_MASTER_KEYS: DataMasterKey[] = Object.keys(DATA_MASTER_SCHEMAS) as DataMasterKey[];

export const SIDEBAR_MODULE_GROUPS: { label: string; items: SidebarModuleKey[] }[] = [
  {
    label: 'Kesiswaan',
    items: ['ULANG TAHUN', 'YATIM_PIATU', 'REKAP_SISWA_KELURAHAN', 'PRESTASI_SISWA', 'KENAIKAN_KELAS', 'KELULUSAN', 'ALUMNI']
  },
  {
    label: 'Akademik & Tugas',
    items: ['ABSENSI', 'TUGAS', 'PENGUMPULAN_TUGAS', 'NILAI TUGAS', 'RAPOR']
  },
  {
    label: 'Keuangan',
    items: ['TAGIHAN', 'PEMBAYARAN', 'INVOICE', 'TABUNGAN', 'KAS', 'PENGELUARAN', 'PENDAPATAN', 'BERKAS_KEUANGAN']
  }
];
