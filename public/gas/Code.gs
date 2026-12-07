/**
 * SISTA ROMBEL — Google Apps Script Backend (Code.gs)
 * Mencakup:
 * 1. CBT Engine (5 Tipe AKM: PG, PG_KOMPLEKS, BS, JODOH, Esai + Acak Soal + Anti-Curang)
 * 2. Filter Kelas & Mapel (Jadwal, Bank Soal, Laporan & Nilai, Monitor, Koreksi Esai Saja)
 * 3. Foto Siswa terintegrasi di Users, Monitor, Hasil & Nilai, dan Koreksi Esai
 * 4. Ekspor Rekap Terfilter (Excel/PDF) & Ekspor Jawaban Excel Terfilter
 * 5. 13 Sheet Data Master (termasuk SISWA 99 Kolom) + 20 Modul Sidebar (Ulang Tahun, Kesiswaan, Akademik, Keuangan)
 */

const SS = SpreadsheetApp.openById('1M5YKQxRwy4zesnBTj6sCMf_gd7gzkTGpfgxcNGRZkw0');
const TEMPLATE_ID = '1hItakEwl6M4arJjCYj1O3_b454FuOVqkYzZSjtYfY5c';
const FOLDER_ID   = '1LR0cswfCR9kDrV3sOgNT9uUlBS42fh6k';

/* ===========================================================
   1. DEFINISI SKEMA LENGKAP (CBT + 13 DATA MASTER + 20 MODUL)
   =========================================================== */
function getAllSchemas_() {
  return {
    // --- CORE CBT SHEETS ---
    'Users': ['UserID', 'Nama', 'Password', 'Role', 'Class', 'SessionToken', 'IsActive', 'PhotoUrl', 'NISN'],
    'Exams': ['ExamID', 'Subject', 'Class', 'Date', 'Duration', 'PIN', 'Status', 'EndDate', 'ShuffleConfig', 'JenisUjian'],
    'Questions': ['QuestionID', 'ExamID', 'Type', 'Content', 'ImageURL', 'Options', 'CorrectAnswer', 'IsRequired', 'Point'],
    'Responses': ['ResponseID', 'UserID', 'ExamID', 'AnswersJSON', 'Score', 'StartTime', 'SubmitTime', 'Status', 'ViolationCount'],
    'Logs': ['LogID', 'UserID', 'ExamID', 'ViolationCount', 'Details', 'Timestamp'],
    'Gambar': ['ImageID', 'FileName', 'DirectLink', 'Preview', 'FolderID', 'DateAdded'],
    'Konfigurasi': ['Key', 'Value'],
    'Master_Data': ['List_Kelas', 'List_Mapel'],

    // --- 13 DATA MASTER ---
    'SISWA': [
      'NoPDKT','TahunMasuk','NISN','NamaLengkap','JenisKelamin','TempatLahir','TanggalLahir','NIK',
      'AnakKe','Saudara','Agama','GolonganDarah','TinggiBadan','BeratBadan','Prestasi','Hobi',
      'CatatanPenting','Alamat','RT','RW','Kelurahan','Kecamatan','Kota','Provinsi','KodePos',
      'JenisTinggal','AlatTransportasi','NomorHP','Email','AsalSekolah','SKHUN','PenerimaKPS',
      'PenerimaKJP','NomorKJP','BankKJP','NoRekeningKJP','PenerimaPIP','NomorPIP','PenerimaSantunan',
      'PasFoto','NomorKartuKeluarga','NamaAyah','NIKAyah','TempatLahirAyah','TanggalLahirAyah',
      'PendidikanAyah','PekerjaanAyah','PenghasilanAyah','TeleponAyah','StatusAyah','NamaIbu','NIKIbu',
      'TempatLahirIbu','TanggalLahirIbu','PendidikanIbu','PekerjaanIbu','PenghasilanIbu','TeleponIbu',
      'StatusIbu','StatusYatim','NamaWali','TempatLahirWali','TanggalLahirWali','PendidikanWali',
      'PekerjaanWali','PenghasilanWali','Hubungan','TeleponWali','AktaKelahiran','KartuKeluarga','KIA',
      'KTPAyah','KTPIbu','Ijazah','SKL','KTPWali','Rapor','SuratPindah','SuratKeterangan',
      'SuratDomisili','SKTMUrl','KartuKJPUrl','BukuRekeningKJPUrl','SuratKematianAyahUrl',
      'SuratKematianIbuUrl','StatusBekerja','KelompokBelajar','CatatanSosial','FormPendaftaran',
      'SPernyataan','SKesanggupan','BerkasLainnya','Status','KelasSaatIni',
      '2023','2024','2025','2026','2027'
    ],
    'BERKAS_SISWA': ['BerkasID','NoPDKT','NISN','NamaSiswa','Kelas','Kategori','NamaDokumen','FileUrl','TipeFile','Keterangan','TanggalUpload','DiunggahOleh','CreatedAt','UpdatedAt'],
    'ORANG_TUA': ['OrtuID','SiswaID','NamaSiswa','NISN','Hubungan','Nama','NIK','TempatLahir','TanggalLahir','Pendidikan','Pekerjaan','Penghasilan','NoHP','Alamat','StatusHidup','CreatedAt','UpdatedAt'],
    'TAHUN_AJARAN': ['TAID','Nama','TahunMulai','TahunSelesai','TanggalMulai','TanggalSelesai','Aktif'],
    'SEMESTER': ['SemesterID','Nama','TahunAjaranID','TahunPelajaran','Semester','TanggalMulai','TanggalSelesai','Aktif'],
    'JENJANG': ['JenjangID','Kode','NamaJenjang','TingkatAwal','TingkatTengah','TingkatAkhir','Keterangan','Aktif'],
    'KELAS': ['KelasID','NamaKelas','JenjangID','Tingkat','WaliKelasID','NamaWaliKelas','NamaTutor','Ruangan','Kapasitas','TahunAjaran','Status'],
    'MATA PELAJARAN': ['MapelID','Kode','NamaMapel','Kategori','KKM','GuruID','GuruPengampu','Jenjang','Kelas','Kelompok','Fase','BebanJP','Status'],
    'JENIS_UJIAN': ['JenisUjianID','Kode','NamaJenisUjian','BobotNilai','MinimalKKM','DurasiDefaultMenit','Keterangan','Status'],
    'BERKAS_RAPOR': ['BerkasRaporID','NoPDKT','NISN','NamaSiswa','Kelas','TahunPelajaran','Semester','JenisRapor','NamaDokumen','FileUrl','TipeFile','Catatan','TanggalUpload','DiunggahOleh','CreatedAt','UpdatedAt'],
    'MATERI_DIGITAL': ['MateriID','Judul','Mapel','Kelas','Guru','Deskripsi','FileUrl','TipeMateri','UkuranFile','Status','CreatedAt'],
    'MASTER_SILABUS': ['id','no','kodeJenjang','Jenjang','kelas','semester','kodeMapel','NamaMapel','noModul','temaModul','subKe','kodeSubTugas','topikSubTugas','status','keterangan','fileUrl','fileName'],
    'BIAYA': ['No','BiayaID','KodeBiaya','NamaBiaya','Kategori','Jenjang','Target_Kelas','KelasID','SiswaID','NamaSiswa','Nominal','Periode','Wajib','Status','Keterangan','CreatedAt','UpdatedAt'],

    // --- 19 MODUL SIDEBAR PERSISTEN (ULANG TAHUN diambil live dari SISWA) ---
    'YATIM_PIATU': ['YatimID','NoPDKT','NISN','NamaSiswa','Kelas','StatusYatim','NamaAyah','StatusAyah','NamaIbu','StatusIbu','NamaWali','NoHPWali','Alamat','PenerimaKPS_PIP','PenerimaPIP','NomorPIP','PenerimaKJP','NomorKJP','BankKJP','NoRekeningKJP','PenerimaSantunan','SKTMUrl','Keterangan','CreatedAt','UpdatedAt'],
    'REKAP_SISWA_KELURAHAN': ['RekapKelurahanID','NamaSiswa','NISN','RW','RT','Kelurahan','Kecamatan','Kota','Kelas','Status','JenisKelamin','Alamat','NamaAyah','NamaIbu','NoHP','StatusYatim','CreatedAt','UpdatedAt'],
    'PRESTASI_SISWA': ['PrestasiID','SiswaID','NISN','NamaSiswa','Kelas','NamaPrestasi','Bidang','Tingkat','Peringkat','Tahun','Penyelenggara','NoSertifikat','SertifikatUrl','PoinReward','Status','CreatedAt'],
    'KENAIKAN_KELAS': ['KenaikanID','SiswaID','NISN','NamaSiswa','KelasAsal','KelasTujuan','TahunAjaran','Semester','StatusKenaikan','CatatanKeputusan','TanggalProses','CreatedAt','UpdatedAt','TAHUNMASUK'],
    'KELULUSAN': ['KelulusanID','SiswaID','NISN','NamaSiswa','KelasTerakhir','TahunLulus','NomorSKL','NomorIjazah','NilaiAkhir','Predikat','StatusKelulusan','Keterangan','TanggalLulus','CreatedAt','UpdatedAt'],
    'ALUMNI': ['AlumniID','Nama','NISN','JenisKelamin','KelasTerakhir','TahunLulus','StatusLanjut','NamaKampus_Instansi','Jurusan_Pekerjaan','Kontak','Email','Alamat','CreatedAt'],
    'ABSENSI': ['AbsenID','Tanggal','SiswaID','NISN','NamaSiswa','KelasID','NamaKelas','JamMasuk','JamPulang','Status','Keterangan','Lokasi','Latitude','Longitude','QRCode','PetugasID','CreatedAt','UpdatedAt'],
    'TUGAS': ['TugasID','Judul','MapelID','Mapel','KelasID','Kelas','GuruID','NamaGuru','Deskripsi','TipeTugas','FileSoalUrl','TanggalTerbit','Deadline','MaxPoin','BobotNilai','IzinkanTerlambat','Status','CreatedAt','UpdatedAt','LinkYoutube','LinkMateri','LinkTambahan1','LinkTambahan2','LinkTambahan3','LinkTambahan4'],
    'PENGUMPULAN_TUGAS': ['PengumpulanID','TugasID','JudulTugas','SiswaID','NISN','NamaSiswa','Kelas','TanggalKumpul','FileJawabanUrl','CatatanSiswa','Status','Nilai','CreatedAt'],
    'NILAI TUGAS': ['NilaiID','TugasID','JudulTugas','Mapel','Kelas','SiswaID','NISN','NamaSiswa','TanggalKumpul','FileJawabanUrl','Nilai','Predikat','FeedbackGuru','StatusKoreksi','DikoreksiOleh','TanggalKoreksi','CreatedAt','UpdatedAt','LinkYoutube','LinkMateri','LinkTambahan1','LinkTambahan2','LinkTambahan3','LinkTambahan4'],
    'RAPOR': ['RaporID','SiswaID','NISN','NamaSiswa','Kelas','TahunAjaran','Semester','Mapel','NilaiPengetahuan','NilaiKeterampilan','NilaiAkhir','Predikat'],
    'TAGIHAN': ['TagihanID','NoPDKT','NamaSiswa','Kelas','KodeBiaya','NamaBiaya','TahunAjaran','Semester','TanggalTagihan','JatuhTempo','Nominal','Diskon','TotalTagihan','TanggalBayar','TotalBayar','SisaTagihan','Status','Keterangan'],
    'PEMBAYARAN': ['PembayaranID','TagihanID','InvoiceID','SiswaID','NamaSiswa','Kelas','Tanggal','MetodePembayaran','Nominal','Status','Catatan'],
    'INVOICE': ['InvoiceID','PembayaranID','TagihanID','SiswaID','NamaSiswa','Kelas','Tanggal','MetodePembayaran','Total','Status','Catatan'],
    'TABUNGAN': ['No','TabunganID','SiswaID','NISN','NamaSiswa','Kelas','Tanggal','Jenis','Debit','Kredit','SaldoSebelumnya','SaldoAkhir','PetugasID','Keterangan','Status','CreatedAt'],
    'KAS': ['KasID','Tanggal','Kategori','Jenis','Masuk','Keluar','Nominal','Keterangan','Petugas','Referensi','Status','CreatedAt','UpdatedAt'],
    'PENGELUARAN': ['PengeluaranID','Tanggal','Kategori','NamaPengeluaran','Nominal','Penerima','MetodePembayaran','BuktiUrl','PetugasID','Keterangan','Status','CreatedAt','UpdatedAt'],
    'PENDAPATAN': ['PendapatanID','Tanggal','SumberDana','Kategori','Uraian','Nominal','MetodePembayaran','NoBukti','PenanggungJawab','Keterangan','Status','CreatedAt'],
    'BERKAS_KEUANGAN': ['BerkasID','NomorBerkas','NamaBerkas','Kategori','TahunAnggaran','TanggalUpload','DiunggahOleh','FileUrl','FileSize','Status','Keterangan','CreatedAt']
  };
}

/* ===========================================================
   2. INITIALIZE & AUTO-CREATE SHEETS
   =========================================================== */
function initializeSheets() {
  const schema = getAllSchemas_();
  for (const [name, headers] of Object.entries(schema)) {
    let sheet = SS.getSheetByName(name);
    if (!sheet) {
      sheet = SS.insertSheet(name);
      sheet.appendRow(headers);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#e2e8f0');
      sheet.setFrozenRows(1);

      if (name === 'Konfigurasi') {
        const sampleConfig = [
          ['app_name', 'SISTA ROMBEL'],
          ['app_subtitle', 'Sistem Ujian Online & Manajemen Sekolah Terintegrasi'],
          ['app_logo', 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/9c/Logo_of_Ministry_of_Education_and_Culture_of_Republic_of_Indonesia.svg/250px-Logo_of_Ministry_of_Education_and_Culture_of_Republic_of_Indonesia.svg.png'],
          ['app_background', 'https://images.unsplash.com/photo-1562774053-701939374585?q=80&w=1986&auto=format&fit=crop'],
          ['show_exam_result', 'true']
        ];
        sheet.getRange(2, 1, sampleConfig.length, 2).setValues(sampleConfig);
      }

      if (name === 'Master_Data') {
        const defaultClasses = [['Kelas 4'], ['Kelas 5'], ['Kelas 6'], ['XII-RPL']];
        sheet.getRange(2, 1, defaultClasses.length, 1).setValues(defaultClasses);
        const defaultSubjects = [['Matematika'], ['IPA'], ['Bahasa Indonesia'], ['Pemrograman Dasar']];
        sheet.getRange(2, 2, defaultSubjects.length, 1).setValues(defaultSubjects);
      }
    } else {
      // Pastikan kolom header baru (misal PhotoUrl, NISN di Users, Point di Questions) ikut ditambahkan jika kurang
      const lastCol = Math.max(sheet.getLastColumn(), 1);
      const existingHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
      headers.forEach((h, idx) => {
        if (!existingHeaders[idx]) {
          sheet.getRange(1, idx + 1).setValue(h).setFontWeight('bold').setBackground('#e2e8f0');
        }
      });
    }
  }

  const userSheet = SS.getSheetByName('Users');
  if (userSheet.getLastRow() === 1) {
    userSheet.appendRow(['ADM-001', 'Admin Utama', '123', 'Admin', '-', '', 'TRUE', '', '']);
    userSheet.appendRow(['GURU-01', 'Budi Hartono, S.Pd', '123', 'Guru', 'Matematika:Kelas 4, IPA:Kelas 4', '', 'TRUE', '', '']);
    userSheet.appendRow(['SIS-001', 'Ahmad Rizky Pratama', '123', 'Siswa', 'Kelas 4', '', 'TRUE', '', '0145112201']);
  }

  return { success: true, message: 'Seluruh sheet CBT, 13 Data Master, dan 20 Modul Sidebar siap digunakan.' };
}

function ensureSheet_(name) {
  let sheet = SS.getSheetByName(name);
  if (!sheet) {
    const schemas = getAllSchemas_();
    const headers = schemas[name] || ['ID', 'Nama', 'Status'];
    sheet = SS.insertSheet(name);
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#e2e8f0');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/* ===========================================================
   3. WEB APP ENTRY & CONFIG
   =========================================================== */
function doGet(e) {
  const cfg = getAppConfig().data || {
    app_name: 'SISTA ROMBEL',
    app_subtitle: 'Sistem Ujian Online & Manajemen Sekolah Terintegrasi',
    app_logo: '',
    app_background: '',
    show_exam_result: 'true'
  };
  cfg.timezone = Session.getScriptTimeZone();
  const template = HtmlService.createTemplateFromFile('Index');
  template.cfg = cfg;
  return template.evaluate()
    .setTitle(cfg.app_name || 'SISTA ROMBEL')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function getAppConfig() {
  const sheet = ensureSheet_('Konfigurasi');
  const data = sheet.getDataRange().getValues();
  const obj = {};
  for (let i = 1; i < data.length; i++) {
    if (data[i][0]) obj[String(data[i][0])] = String(data[i][1] || '');
  }
  return { success: true, data: obj };
}

function saveAppConfig(cfgObj, requestorID, requestorToken) {
  verifyRoleAccess_(requestorID, requestorToken, ['Admin']);
  const sheet = ensureSheet_('Konfigurasi');
  sheet.clearContents();
  sheet.appendRow(['Key', 'Value']);
  const rows = Object.entries(cfgObj).map(([k, v]) => [k, String(v ?? '')]);
  if (rows.length > 0) sheet.getRange(2, 1, rows.length, 2).setValues(rows);
  return { success: true, message: 'Konfigurasi berhasil disimpan.' };
}

/* ===========================================================
   4. AUTHENTICATION & FOTO SISWA HELPER
   =========================================================== */
function verifyRoleAccess_(userID, token, allowedRoles) {
  const sheet = ensureSheet_('Users');
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(userID).trim()) {
      const dbToken = String(data[i][5] || '').trim();
      const role = String(data[i][3] || '').trim();
      const isActive = String(data[i][6]).toUpperCase() === 'TRUE';
      if (dbToken !== String(token || '').trim()) throw new Error('Sesi kadaluarsa. Silakan login ulang.');
      if (!isActive) throw new Error('Akun dinonaktifkan.');
      if (allowedRoles && !allowedRoles.includes(role)) throw new Error('Akses ditolak untuk role Anda.');
      return { userID: String(data[i][0]), name: String(data[i][1]), role, userClass: String(data[i][4] || '') };
    }
  }
  throw new Error('User tidak ditemukan.');
}

function getStudentPhotoMap_() {
  const mapById = {};
  const mapByNisn = {};
  const mapByName = {};

  const uSheet = SS.getSheetByName('Users');
  if (uSheet && uSheet.getLastRow() > 1) {
    const uData = uSheet.getDataRange().getValues();
    for (let i = 1; i < uData.length; i++) {
      const uid = String(uData[i][0] || '').trim();
      const uname = String(uData[i][1] || '').trim().toLowerCase();
      const photo = String(uData[i][7] || '').trim();
      const nisn = String(uData[i][8] || '').trim();
      if (photo) {
        if (uid) mapById[uid] = photo;
        if (nisn) mapByNisn[nisn] = photo;
        if (uname) mapByName[uname] = photo;
      }
    }
  }

  const sSheet = SS.getSheetByName('SISWA');
  if (sSheet && sSheet.getLastRow() > 1) {
    const sData = sSheet.getDataRange().getValues();
    const hdr = sData[0].map(String);
    const iNisn = hdr.indexOf('NISN');
    const iNama = hdr.indexOf('NamaLengkap');
    const iFoto = hdr.indexOf('PasFoto');
    if (iFoto >= 0) {
      for (let i = 1; i < sData.length; i++) {
        const foto = String(sData[i][iFoto] || '').trim();
        if (!foto) continue;
        const nisn = iNisn >= 0 ? String(sData[i][iNisn] || '').trim() : '';
        const nama = iNama >= 0 ? String(sData[i][iNama] || '').trim().toLowerCase() : '';
        if (nisn && !mapByNisn[nisn]) mapByNisn[nisn] = foto;
        if (nama && !mapByName[nama]) mapByName[nama] = foto;
      }
    }
  }

  return function resolvePhoto(uid, nisn, nama) {
    if (uid && mapById[String(uid).trim()]) return mapById[String(uid).trim()];
    if (nisn && mapByNisn[String(nisn).trim()]) return mapByNisn[String(nisn).trim()];
    if (nama && mapByName[String(nama).trim().toLowerCase()]) return mapByName[String(nama).trim().toLowerCase()];
    return '';
  };
}

function loginUser(userIdInput, password, pinSesi, isAdminLogin) {
  const sheet = ensureSheet_('Users');
  const data = sheet.getDataRange().getValues();
  const inputID = String(userIdInput || '').toLowerCase().trim();
  const inputPass = String(password || '').trim();
  const resolvePhoto = getStudentPhotoMap_();

  for (let i = 1; i < data.length; i++) {
    const dbID = String(data[i][0]).toLowerCase().trim();
    const dbPass = String(data[i][2]).trim();
    const isActive = String(data[i][6]).toUpperCase() === 'TRUE';

    if (dbID === inputID && dbPass === inputPass) {
      if (!isActive) return { success: false, message: 'Akun Anda dinonaktifkan. Hubungi Admin.' };

      const realID = String(data[i][0]);
      const name = String(data[i][1]);
      const role = String(data[i][3]);
      const userClass = String(data[i][4] || '');
      const nisn = String(data[i][8] || '');
      const photoUrl = resolvePhoto(realID, nisn, name);

      if ((role === 'Admin' || role === 'Guru') && !isAdminLogin) {
        return { success: false, message: 'Harap centang "Login sebagai Admin / Guru".' };
      }
      if (role === 'Siswa' && isAdminLogin) {
        return { success: false, message: 'Akun Siswa wajib login tanpa centang Admin/Guru dan menggunakan PIN Ujian.' };
      }

      let examData = null;
      let viewResultsOnly = false;
      let responseId = null;

      if (role === 'Siswa') {
        if (!pinSesi) return { success: false, message: 'Siswa wajib mengisi PIN Sesi Ujian.' };
        const check = validateExamPIN(pinSesi, userClass);
        if (!check.valid) return { success: false, message: check.message };
        examData = check.data;

        const rSheet = ensureSheet_('Responses');
        const rData = rSheet.getDataRange().getValues();
        for (let r = 1; r < rData.length; r++) {
          if (String(rData[r][1]) === realID && String(rData[r][2]) === String(examData.id)) {
            responseId = String(rData[r][0]);
            const st = String(rData[r][7] || '').toLowerCase();
            if (st === 'completed' || st === 'selesai') viewResultsOnly = true;
            if (st === 'curang') return { success: false, message: 'Akun ujian terkunci. Hubungi pengawas.' };
            break;
          }
        }
      }

      const token = Utilities.getUuid();
      sheet.getRange(i + 1, 6).setValue(token);
      const cfg = getAppConfig().data || {};

      return {
        success: true,
        token,
        role,
        userID: realID,
        username: name,
        userClass,
        photoUrl,
        examData,
        viewResultsOnly,
        responseId,
        showExamResult: String(cfg.show_exam_result || 'true').toLowerCase() !== 'false'
      };
    }
  }
  return { success: false, message: 'User ID atau Password salah.' };
}

function validateExamPIN(pin, userClass) {
  const sheet = ensureSheet_('Exams');
  const data = sheet.getDataRange().getValues();
  const now = new Date();
  for (let i = 1; i < data.length; i++) {
    const [id, subject, cls, startDate, rawDur, examPin, status, endDate] = data[i];
    const allowedClasses = String(cls || '').split(',').map(c => c.trim().toLowerCase());
    if (String(examPin).trim() === String(pin).trim() && allowedClasses.includes(String(userClass).trim().toLowerCase())) {
      if (String(status).toLowerCase() !== 'aktif') continue;
      const startObj = startDate ? new Date(startDate) : null;
      const endObj = endDate ? new Date(endDate) : null;
      if (startObj && !isNaN(startObj.getTime()) && now < startObj) {
        return { valid: false, message: 'Ujian belum dimulai.' };
      }
      if (endObj && !isNaN(endObj.getTime()) && now > endObj) {
        return { valid: false, message: 'Waktu ujian telah berakhir.' };
      }
      return { valid: true, data: { id: String(id), subject: String(subject), duration: parseInt(rawDur) || 60 } };
    }
  }
  return { valid: false, message: 'PIN tidak valid, kelas tidak sesuai, atau ujian non-aktif.' };
}

/* ===========================================================
   5. DATA PENGGUNA, MONITOR (DENGAN FOTO SISWA) & JADWAL
   =========================================================== */
function getAllUsers(requestorID, requestorToken) {
  const auth = verifyRoleAccess_(requestorID, requestorToken, ['Admin', 'Guru']);
  const resolvePhoto = getStudentPhotoMap_();
  const sheet = ensureSheet_('Users');
  const data = sheet.getDataRange().getValues();
  const guruClasses = [];

  if (auth.role === 'Guru') {
    auth.userClass.split(',').forEach(part => {
      const p = part.split(':');
      if (p[1]) guruClasses.push(p[1].trim().toLowerCase());
    });
  }

  const users = [];
  for (let i = 1; i < data.length; i++) {
    const role = String(data[i][3] || '').trim();
    const cls = String(data[i][4] || '').trim();
    if (auth.role === 'Guru') {
      if (role !== 'Siswa' || !guruClasses.includes(cls.toLowerCase())) continue;
    }
    const id = String(data[i][0]);
    const name = String(data[i][1]);
    const nisn = String(data[i][8] || '');
    users.push({
      id,
      name,
      password: String(data[i][2]),
      role,
      class: cls,
      isActive: String(data[i][6]).toUpperCase() === 'TRUE',
      photoUrl: resolvePhoto(id, nisn, name),
      nisn
    });
  }
  return users;
}

function saveUserRecord(uObj, requestorID, requestorToken) {
  verifyRoleAccess_(requestorID, requestorToken, ['Admin']);
  const sheet = ensureSheet_('Users');
  const data = sheet.getDataRange().getValues();
  const rowValues = [
    uObj.id,
    uObj.name,
    uObj.password || '123',
    uObj.role || 'Siswa',
    uObj.class || '-',
    '',
    uObj.isActive === false ? 'FALSE' : 'TRUE',
    uObj.photoUrl || '',
    uObj.nisn || ''
  ];
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(uObj.id)) {
      rowValues[5] = data[i][5]; // pertahankan token
      sheet.getRange(i + 1, 1, 1, 9).setValues([rowValues]);
      return { success: true };
    }
  }
  sheet.appendRow(rowValues);
  return { success: true };
}

function deleteUserRecord(userId, requestorID, requestorToken) {
  verifyRoleAccess_(requestorID, requestorToken, ['Admin']);
  const sheet = ensureSheet_('Users');
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(userId)) {
      sheet.deleteRow(i + 1);
      return { success: true };
    }
  }
  return { success: false, message: 'User tidak ditemukan.' };
}

function getMasterDropdowns() {
  const classes = new Set();
  const subjects = new Set();

  const md = SS.getSheetByName('Master_Data');
  if (md && md.getLastRow() > 1) {
    md.getRange(2, 1, md.getLastRow() - 1, 2).getValues().forEach(r => {
      if (r[0]) classes.add(String(r[0]).trim());
      if (r[1]) subjects.add(String(r[1]).trim());
    });
  }
  const kSheet = SS.getSheetByName('KELAS');
  if (kSheet && kSheet.getLastRow() > 1) {
    kSheet.getRange(2, 2, kSheet.getLastRow() - 1, 1).getValues().forEach(r => {
      if (r[0]) classes.add(String(r[0]).trim());
    });
  }
  const mSheet = SS.getSheetByName('MATA PELAJARAN');
  if (mSheet && mSheet.getLastRow() > 1) {
    mSheet.getRange(2, 3, mSheet.getLastRow() - 1, 1).getValues().forEach(r => {
      if (r[0]) subjects.add(String(r[0]).trim());
    });
  }
  const exSheet = SS.getSheetByName('Exams');
  if (exSheet && exSheet.getLastRow() > 1) {
    exSheet.getRange(2, 2, exSheet.getLastRow() - 1, 2).getValues().forEach(r => {
      if (r[0]) subjects.add(String(r[0]).trim());
      if (r[1]) String(r[1]).split(',').forEach(c => { if (c.trim()) classes.add(c.trim()); });
    });
  }
  return {
    classes: [...classes].sort(),
    subjects: [...subjects].sort()
  };
}

function getExamList(userID, token) {
  const auth = verifyRoleAccess_(userID, token, ['Admin', 'Guru']);
  const sheet = ensureSheet_('Exams');
  if (sheet.getLastRow() <= 1) return [];
  const data = sheet.getDataRange().getValues();
  const tz = Session.getScriptTimeZone();
  const teacherRules = auth.role === 'Guru'
    ? auth.userClass.split(',').map(s => {
        const p = s.split(':');
        return { sub: (p[0] || '').trim().toLowerCase(), cls: (p[1] || '').trim().toLowerCase() };
      })
    : [];

  const result = [];
  for (let i = 1; i < data.length; i++) {
    const r = data[i];
    if (!r[0]) continue;
    if (auth.role === 'Guru') {
      const ok = teacherRules.some(t =>
        String(r[1]).toLowerCase().includes(t.sub) || String(r[2]).toLowerCase().includes(t.cls)
      );
      if (!ok) continue;
    }
    result.push({
      id: String(r[0]),
      subject: String(r[1]),
      class: String(r[2]),
      date: r[3] instanceof Date ? Utilities.formatDate(r[3], tz, "yyyy-MM-dd'T'HH:mm") : String(r[3] || ''),
      duration: Number(r[4]) || 60,
      pin: String(r[5] || ''),
      status: String(r[6] || 'Aktif'),
      endDate: r[7] instanceof Date ? Utilities.formatDate(r[7], tz, "yyyy-MM-dd'T'HH:mm") : String(r[7] || ''),
      shuffleConfig: r[8] ? JSON.parse(r[8]) : { PG: false, PG_KOMPLEKS: false, BS: false, JODOH: false, Esai: false },
      jenisUjian: String(r[9] || 'Sumatif')
    });
  }
  return result;
}

function saveExamRecord(examObj, requestorID, requestorToken) {
  verifyRoleAccess_(requestorID, requestorToken, ['Admin', 'Guru']);
  const sheet = ensureSheet_('Exams');
  const data = sheet.getDataRange().getValues();
  const id = examObj.id || 'EXM-' + Date.now();
  const rowVals = [
    id,
    examObj.subject,
    examObj.class,
    examObj.date ? new Date(examObj.date) : new Date(),
    Number(examObj.duration) || 60,
    examObj.pin,
    examObj.status || 'Aktif',
    examObj.endDate ? new Date(examObj.endDate) : new Date(),
    JSON.stringify(examObj.shuffleConfig || {}),
    examObj.jenisUjian || 'Sumatif'
  ];
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(id)) {
      sheet.getRange(i + 1, 1, 1, 10).setValues([rowVals]);
      return { success: true };
    }
  }
  sheet.appendRow(rowVals);
  return { success: true };
}

function deleteExamRecord(examId, requestorID, requestorToken) {
  verifyRoleAccess_(requestorID, requestorToken, ['Admin', 'Guru']);
  const sheet = ensureSheet_('Exams');
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(examId)) {
      sheet.deleteRow(i + 1);
      return { success: true };
    }
  }
  return { success: false };
}

function getExamMonitorData(requestorID, requestorToken) {
  const auth = verifyRoleAccess_(requestorID, requestorToken, ['Admin', 'Guru']);
  const resolvePhoto = getStudentPhotoMap_();
  const users = getAllUsers(requestorID, requestorToken).filter(u => u.role === 'Siswa');
  const exams = getExamList(requestorID, requestorToken);
  const rData = ensureSheet_('Responses').getDataRange().getValues();
  const tz = Session.getScriptTimeZone();

  const respMap = {};
  for (let i = 1; i < rData.length; i++) {
    const key = String(rData[i][1]) + '|' + String(rData[i][2]);
    respMap[key] = {
      responseId: String(rData[i][0]),
      score: rData[i][4],
      submitTime: rData[i][6] instanceof Date ? Utilities.formatDate(rData[i][6], tz, 'dd/MM/yyyy HH:mm') : String(rData[i][6] || '-'),
      status: String(rData[i][7] || ''),
      violationCount: Number(rData[i][8]) || 0
    };
  }

  const uSheetData = ensureSheet_('Users').getDataRange().getValues();
  const tokenMap = {};
  for (let i = 1; i < uSheetData.length; i++) {
    tokenMap[String(uSheetData[i][0])] = String(uSheetData[i][5] || '').length >= 10;
  }

  const rows = [];
  exams.forEach(ex => {
    const clsSet = ex.class.split(',').map(c => c.trim().toLowerCase());
    users.forEach(stu => {
      if (!clsSet.includes(stu.class.toLowerCase())) return;
      const resp = respMap[stu.id + '|' + ex.id];
      let statusCat = 'Belum Login';
      if (resp) {
        const st = resp.status.toLowerCase();
        if (st === 'curang') statusCat = 'Curang';
        else if (st === 'completed' || st === 'selesai') statusCat = 'Selesai';
        else statusCat = 'Mengerjakan';
      } else if (tokenMap[stu.id]) {
        statusCat = 'Sudah Login';
      }
      rows.push({
        studentId: stu.id,
        nama: stu.name,
        nisn: stu.nisn,
        kelas: stu.class,
        photoUrl: resolvePhoto(stu.id, stu.nisn, stu.name),
        examId: ex.id,
        subject: ex.subject,
        statusCategory: statusCat,
        responseId: resp ? resp.responseId : null,
        score: resp ? resp.score : '-',
        violationCount: resp ? resp.violationCount : 0,
        submitTime: resp ? resp.submitTime : '-'
      });
    });
  });

  return { success: true, rows, role: auth.role };
}

/* ===========================================================
   6. BANK SOAL (FILTER MAPEL, FILTER KELAS, SEMUA, CRUD)
   =========================================================== */
function getQuestionsFiltered(filterSubject, filterClass, filterExamId, requestorID, requestorToken) {
  verifyRoleAccess_(requestorID, requestorToken, ['Admin', 'Guru']);
  const exams = getExamList(requestorID, requestorToken);
  const examMap = {};
  exams.forEach(e => { examMap[e.id] = e; });

  const qData = ensureSheet_('Questions').getDataRange().getValues();
  const res = [];
  for (let i = 1; i < qData.length; i++) {
    const r = qData[i];
    if (!r[0]) continue;
    const ex = examMap[String(r[1])];
    if (!ex) continue;

    if (filterSubject && filterSubject !== 'Semua' && ex.subject.toLowerCase() !== filterSubject.toLowerCase()) continue;
    if (filterClass && filterClass !== 'Semua') {
      const clsList = ex.class.split(',').map(c => c.trim().toLowerCase());
      if (!clsList.includes(filterClass.toLowerCase())) continue;
    }
    if (filterExamId && filterExamId !== 'Semua' && ex.id !== filterExamId) continue;

    res.push({
      id: String(r[0]),
      examId: String(r[1]),
      subject: ex.subject,
      examClass: ex.class,
      type: String(r[2]),
      content: String(r[3]),
      image: String(r[4] || ''),
      options: r[5] ? JSON.parse(r[5]) : [],
      key: String(r[6] || ''),
      isRequired: String(r[7]).toUpperCase() !== 'FALSE',
      point: Number(r[8]) || 10
    });
  }
  return res;
}

function saveQuestionRecord(qObj, requestorID, requestorToken) {
  verifyRoleAccess_(requestorID, requestorToken, ['Admin', 'Guru']);
  const sheet = ensureSheet_('Questions');
  const data = sheet.getDataRange().getValues();
  const id = qObj.id || 'Q-' + Date.now();
  const rowVals = [
    id,
    qObj.examId,
    qObj.type,
    qObj.content,
    qObj.image || '',
    JSON.stringify(qObj.options || []),
    qObj.key || '',
    qObj.isRequired ? 'TRUE' : 'FALSE',
    Number(qObj.point) || 10
  ];
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(id)) {
      sheet.getRange(i + 1, 1, 1, 9).setValues([rowVals]);
      return { success: true };
    }
  }
  sheet.appendRow(rowVals);
  return { success: true };
}

function deleteQuestionRecord(qId, requestorID, requestorToken) {
  verifyRoleAccess_(requestorID, requestorToken, ['Admin', 'Guru']);
  const sheet = ensureSheet_('Questions');
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(qId)) {
      sheet.deleteRow(i + 1);
      return { success: true };
    }
  }
  return { success: false };
}

/* ===========================================================
   7. SCORING, LAPORAN & NILAI TERFILTER, KOREKSI ESAI SAJA
   =========================================================== */
function stripHtml_(str) {
  return String(str || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
}

function gradeAnswers_(answers, examQuestions) {
  let totalPoints = 0;
  let maxPoints = 0;
  const essayQs = examQuestions.filter(q => q.type === 'Esai');
  const totalEssayWeight = essayQs.reduce((s, q) => s + (q.point || 10), 0);
  const perEssayMap = (answers && answers._essay_scores) || null;
  const manualTotal = (answers && answers._manual_essay_score !== undefined && answers._manual_essay_score !== null)
    ? Number(answers._manual_essay_score)
    : null;

  const details = examQuestions.map((q, idx) => {
    const w = Number(q.point) > 0 ? Number(q.point) : 10;
    maxPoints += w;
    const rawAns = answers ? answers[q.id] : undefined;
    let point = 0;
    let statusText = 'SALAH';
    let stuDisplay = '-';
    let keyDisplay = String(q.key || '-');

    if (q.type === 'PG') {
      const opts = Array.isArray(q.options) ? q.options : [];
      const uClean = stripHtml_(rawAns);
      const kClean = String(q.key || '').trim();
      const mapH = ['A', 'B', 'C', 'D', 'E'];
      const kIdx = mapH.indexOf(kClean.toUpperCase());
      let ok = false;
      if (kIdx !== -1 && opts[kIdx]) {
        keyDisplay = mapH[kIdx] + '. ' + stripHtml_(opts[kIdx]);
        if (uClean === stripHtml_(opts[kIdx]) && uClean !== '') ok = true;
      } else if (uClean && uClean === stripHtml_(kClean)) {
        ok = true;
      }
      stuDisplay = rawAns ? String(rawAns) : '(Tidak Dijawab)';
      if (ok) { point = w; statusText = 'BENAR'; }
    } else if (q.type === 'PG_KOMPLEKS') {
      const opts = Array.isArray(q.options) ? q.options : [];
      let kArr = [];
      try { kArr = JSON.parse(q.key); } catch (e) { kArr = String(q.key || '').split(',').map(s => s.trim()).filter(Boolean); }
      const uArr = Array.isArray(rawAns) ? rawAns : String(rawAns || '').split(',').map(s => s.trim()).filter(Boolean);
      const mapH = ['A', 'B', 'C', 'D', 'E'];
      const rKeys = kArr.map(k => {
        const i = mapH.indexOf(String(k).trim().toUpperCase());
        return (i !== -1 && opts[i]) ? stripHtml_(opts[i]) : stripHtml_(k);
      }).filter(Boolean);
      const rUser = uArr.map(stripHtml_).filter(Boolean);
      let m = 0, bad = 0;
      rUser.forEach(u => rKeys.includes(u) ? m++ : bad++);
      if (bad === 0 && m > 0 && rKeys.length > 0) {
        point = Number(((m / rKeys.length) * w).toFixed(2));
        statusText = m === rKeys.length ? 'BENAR' : 'BENAR SEBAGIAN';
      }
      stuDisplay = uArr.length ? uArr.join(', ') : '(Tidak Dijawab)';
      keyDisplay = rKeys.join(', ');
    } else if (q.type === 'BS') {
      let kObj = {};
      try { kObj = JSON.parse(q.key || '{}'); } catch (e) {}
      const uObj = (rawAns && typeof rawAns === 'object') ? rawAns : {};
      const keys = Object.keys(kObj);
      if (keys.length > 0) {
        let m = 0;
        keys.forEach(k => { if (String(kObj[k]).trim().toLowerCase() === String(uObj[k] || '').trim().toLowerCase()) m++; });
        point = Number(((m / keys.length) * w).toFixed(2));
        statusText = m === keys.length ? 'BENAR' : point > 0 ? 'BENAR SEBAGIAN' : 'SALAH';
      }
      stuDisplay = Object.entries(uObj).map(([k, v]) => (Number(k) + 1) + '. ' + v).join(' | ') || '(Tidak Dijawab)';
      keyDisplay = Object.entries(kObj).map(([k, v]) => (Number(k) + 1) + '. ' + v).join(' | ');
    } else if (q.type === 'JODOH') {
      const pairs = Array.isArray(q.options) ? q.options : [];
      const uObj = (rawAns && typeof rawAns === 'object') ? rawAns : {};
      if (pairs.length > 0) {
        let m = 0;
        pairs.forEach(p => { if (stripHtml_(uObj[p.q]) === stripHtml_(p.a)) m++; });
        point = Number(((m / pairs.length) * w).toFixed(2));
        statusText = m === pairs.length ? 'BENAR' : point > 0 ? 'BENAR SEBAGIAN' : 'SALAH';
      }
      stuDisplay = Object.entries(uObj).map(([k, v]) => k + ' -> ' + v).join(' | ') || '(Tidak Dijawab)';
      keyDisplay = pairs.map(p => p.q + ' -> ' + p.a).join(' | ');
    } else if (q.type === 'Esai') {
      stuDisplay = rawAns ? String(rawAns) : '(Tidak Dijawab)';
      if (perEssayMap && perEssayMap[q.id] !== undefined) {
        point = Number(perEssayMap[q.id]);
        statusText = 'DINILAI (' + point + ')';
      } else if (manualTotal !== null && totalEssayWeight > 0) {
        point = Number(((w / totalEssayWeight) * manualTotal).toFixed(2));
        statusText = 'DINILAI (' + point + ')';
      } else {
        statusText = 'MENUNGGU KOREKSI';
      }
    }

    totalPoints += point;
    return {
      no: idx + 1,
      id: q.id,
      type: q.type,
      question: stripHtml_(q.content),
      rawStudentAns: rawAns || '',
      studentAnsDisplay: stuDisplay,
      keyDisplay,
      point,
      maxPoint: w,
      statusText
    };
  });

  const finalScore = maxPoints > 0 ? Math.round((totalPoints / maxPoints) * 100) : 0;
  return { finalScore, totalPoints, maxPoints, details };
}

function getFilteredExamResults(filterSubject, filterClass, filterRecap, requestorID, requestorToken) {
  verifyRoleAccess_(requestorID, requestorToken, ['Admin', 'Guru']);
  const resolvePhoto = getStudentPhotoMap_();
  const users = getAllUsers(requestorID, requestorToken).filter(u => u.role === 'Siswa');
  const exams = getExamList(requestorID, requestorToken);
  const allQuestions = getQuestionsFiltered('Semua', 'Semua', 'Semua', requestorID, requestorToken);
  const rData = ensureSheet_('Responses').getDataRange().getValues();
  const tz = Session.getScriptTimeZone();

  const respMap = {};
  for (let i = 1; i < rData.length; i++) {
    const key = String(rData[i][1]) + '|' + String(rData[i][2]);
    let ans = {};
    try { ans = JSON.parse(rData[i][3] || '{}'); } catch (e) {}
    respMap[key] = {
      responseId: String(rData[i][0]),
      answers: ans,
      score: Number(rData[i][4]) || 0,
      submitTime: rData[i][6] instanceof Date ? Utilities.formatDate(rData[i][6], tz, 'dd/MM/yyyy HH:mm') : String(rData[i][6] || '-'),
      status: String(rData[i][7] || ''),
      violationCount: Number(rData[i][8]) || 0
    };
  }

  const baseRows = [];
  exams.forEach(ex => {
    if (filterSubject && filterSubject !== 'Semua' && ex.subject.toLowerCase() !== filterSubject.toLowerCase()) return;
    const exQs = allQuestions.filter(q => q.examId === ex.id);
    const hasEssay = exQs.some(q => q.type === 'Esai');
    const clsList = ex.class.split(',').map(c => c.trim().toLowerCase());

    users.forEach(stu => {
      if (!clsList.includes(stu.class.toLowerCase())) return;
      if (filterClass && filterClass !== 'Semua' && stu.class.toLowerCase() !== filterClass.toLowerCase()) return;

      const resp = respMap[stu.id + '|' + ex.id] || null;
      const isDone = resp && (resp.status.toLowerCase() === 'completed' || resp.status.toLowerCase() === 'selesai');
      const isPendingEssay = Boolean(
        isDone && hasEssay &&
        resp.answers._manual_essay_score === undefined &&
        (!resp.answers._essay_scores || Object.keys(resp.answers._essay_scores).length === 0)
      );
      const graded = isDone ? gradeAnswers_(resp.answers, exQs) : { finalScore: 0, details: [] };

      baseRows.push({
        studentId: stu.id,
        nisn: stu.nisn,
        studentName: stu.name,
        studentClass: stu.class,
        photoUrl: resolvePhoto(stu.id, stu.nisn, stu.name),
        examId: ex.id,
        subject: ex.subject,
        jenisUjian: ex.jenisUjian,
        responseId: resp ? resp.responseId : null,
        recapStatus: isDone ? 'Selesai' : (resp && resp.status === 'Curang' ? 'Curang' : 'Belum'),
        needsEssayGrading: isPendingEssay,
        hasEssay,
        statusLabel: isPendingEssay
          ? 'Selesai (Perlu Koreksi Esai)'
          : isDone ? 'Selesai' : (resp && resp.status === 'Curang' ? 'Terkunci' : 'Belum Mengerjakan'),
        submitTime: resp ? resp.submitTime : '-',
        finalScore: isDone ? graded.finalScore : '-',
        violationCount: resp ? resp.violationCount : 0,
        details: graded.details,
        answers: resp ? resp.answers : {}
      });
    });
  });

  const recapCounts = {
    semua: baseRows.length,
    selesai: baseRows.filter(r => r.recapStatus === 'Selesai').length,
    belum: baseRows.filter(r => r.recapStatus !== 'Selesai').length,
    perluKoreksi: baseRows.filter(r => r.needsEssayGrading).length
  };

  let filteredRows = baseRows;
  if (filterRecap === 'Selesai') filteredRows = baseRows.filter(r => r.recapStatus === 'Selesai');
  else if (filterRecap === 'Belum') filteredRows = baseRows.filter(r => r.recapStatus !== 'Selesai');
  else if (filterRecap === 'PerluKoreksi') filteredRows = baseRows.filter(r => r.needsEssayGrading);

  return { success: true, recapCounts, rows: filteredRows };
}

function saveEssayScores(responseId, perQuestionScores, totalEssayScore, requestorID, requestorToken) {
  verifyRoleAccess_(requestorID, requestorToken, ['Admin', 'Guru']);
  const rSheet = ensureSheet_('Responses');
  const rData = rSheet.getDataRange().getValues();

  for (let i = 1; i < rData.length; i++) {
    if (String(rData[i][0]) === String(responseId)) {
      const examId = String(rData[i][2]);
      let ans = {};
      try { ans = JSON.parse(rData[i][3] || '{}'); } catch (e) {}
      ans._essay_scores = perQuestionScores || {};
      ans._manual_essay_score = Number(totalEssayScore) || 0;

      const allQs = getQuestionsFiltered('Semua', 'Semua', examId, requestorID, requestorToken);
      const graded = gradeAnswers_(ans, allQs);

      rSheet.getRange(i + 1, 4).setValue(JSON.stringify(ans));
      rSheet.getRange(i + 1, 5).setValue(graded.finalScore);
      SpreadsheetApp.flush();
      return { success: true, finalScore: graded.finalScore };
    }
  }
  return { success: false, message: 'Response tidak ditemukan.' };
}

function unlockOrResetResponse(actionType, responseId, requestorID, requestorToken) {
  verifyRoleAccess_(requestorID, requestorToken, ['Admin', 'Guru']);
  const rSheet = ensureSheet_('Responses');
  const rData = rSheet.getDataRange().getValues();
  for (let i = 1; i < rData.length; i++) {
    if (String(rData[i][0]) === String(responseId)) {
      if (actionType === 'unlock') {
        rSheet.getRange(i + 1, 8).setValue('In Progress');
        rSheet.getRange(i + 1, 9).setValue(0);
        return { success: true, message: 'Sesi siswa di-unlock.' };
      } else if (actionType === 'reset') {
        rSheet.deleteRow(i + 1);
        return { success: true, message: 'Data pengerjaan siswa di-reset.' };
      }
    }
  }
  return { success: false, message: 'Data tidak ditemukan.' };
}

/* ===========================================================
   8. CBT STUDENT RUNNER ENDPOINTS
   =========================================================== */
function getStudentExamBundle(examID, userID, token) {
  verifyRoleAccess_(userID, token, ['Siswa']);
  const qData = ensureSheet_('Questions').getDataRange().getValues();
  const qs = [];
  for (let i = 1; i < qData.length; i++) {
    if (String(qData[i][1]) === String(examID)) {
      qs.push({
        id: String(qData[i][0]),
        type: String(qData[i][2]),
        content: String(qData[i][3]),
        image: String(qData[i][4] || ''),
        options: qData[i][5] ? JSON.parse(qData[i][5]) : [],
        point: Number(qData[i][8]) || 10
      });
    }
  }
  let savedAnswers = {};
  const rData = ensureSheet_('Responses').getDataRange().getValues();
  for (let i = 1; i < rData.length; i++) {
    if (String(rData[i][1]) === String(userID) && String(rData[i][2]) === String(examID)) {
      try { savedAnswers = JSON.parse(rData[i][3] || '{}'); } catch (e) {}
      break;
    }
  }
  return { success: true, questions: qs, savedAnswers };
}

function submitStudentAnswers(examID, userID, token, answers, isFinalSubmit) {
  verifyRoleAccess_(userID, token, ['Siswa']);
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const rSheet = ensureSheet_('Responses');
    const rData = rSheet.getDataRange().getValues();
    let rowIdx = -1;
    for (let i = 1; i < rData.length; i++) {
      if (String(rData[i][1]) === String(userID) && String(rData[i][2]) === String(examID)) {
        rowIdx = i + 1;
        break;
      }
    }

    let finalScore = 0;
    if (isFinalSubmit) {
      const qData = ensureSheet_('Questions').getDataRange().getValues();
      const qs = [];
      for (let i = 1; i < qData.length; i++) {
        if (String(qData[i][1]) === String(examID)) {
          qs.push({
            id: String(qData[i][0]),
            type: String(qData[i][2]),
            content: String(qData[i][3]),
            options: qData[i][5] ? JSON.parse(qData[i][5]) : [],
            key: String(qData[i][6] || ''),
            point: Number(qData[i][8]) || 10
          });
        }
      }
      finalScore = gradeAnswers_(answers, qs).finalScore;
    }

    if (rowIdx === -1) {
      rSheet.appendRow([
        'RSP-' + Date.now(),
        userID,
        examID,
        JSON.stringify(answers || {}),
        finalScore,
        new Date(),
        isFinalSubmit ? new Date() : '',
        isFinalSubmit ? 'Completed' : 'In Progress',
        0
      ]);
    } else {
      rSheet.getRange(rowIdx, 4).setValue(JSON.stringify(answers || {}));
      if (isFinalSubmit) {
        rSheet.getRange(rowIdx, 5).setValue(finalScore);
        rSheet.getRange(rowIdx, 7).setValue(new Date());
        rSheet.getRange(rowIdx, 8).setValue('Completed');
      }
    }
    SpreadsheetApp.flush();
    return { success: true, score: finalScore };
  } finally {
    lock.releaseLock();
  }
}

/* ===========================================================
   9. GENERIC CRUD + EXCEL IMPORT (13 DATA MASTER & 20 MODUL)
   =========================================================== */
function getGenericModuleData(sheetName, requestorID, requestorToken) {
  verifyRoleAccess_(requestorID, requestorToken, ['Admin']);
  const resolvePhoto = getStudentPhotoMap_();

  // Khusus ULANG TAHUN: hitung langsung dari SISWA
  if (sheetName === 'ULANG TAHUN') {
    const sSheet = ensureSheet_('SISWA');
    const sData = sSheet.getDataRange().getValues();
    if (sData.length <= 1) return { success: true, columns: ['NoPDKT','NISN','NamaSiswa','Kelas','TanggalLahir','Usia','PasFoto','StatusHariIni'], rows: [] };
    const hdr = sData[0].map(String);
    const iId = hdr.indexOf('NoPDKT');
    const iNisn = hdr.indexOf('NISN');
    const iNama = hdr.indexOf('NamaLengkap');
    const iKelas = hdr.indexOf('KelasSaatIni');
    const iTgl = hdr.indexOf('TanggalLahir');
    const iFoto = hdr.indexOf('PasFoto');

    const now = new Date();
    const curM = now.getMonth() + 1;
    const curD = now.getDate();

    const rows = [];
    for (let i = 1; i < sData.length; i++) {
      const r = sData[i];
      const tglRaw = r[iTgl];
      const tglStr = tglRaw instanceof Date
        ? Utilities.formatDate(tglRaw, Session.getScriptTimeZone(), 'yyyy-MM-dd')
        : String(tglRaw || '');
      const parts = tglStr.split('-');
      const bY = Number(parts[0]) || 0;
      const bM = Number(parts[1]) || 0;
      const bD = Number(parts[2]) || 0;
      const age = bY > 1900 ? (now.getFullYear() - bY) + ' Tahun' : '-';
      let statusHari = 'Terjadwal';
      if (bM === curM && bD === curD) statusHari = 'HARI INI!';
      else if (bM === curM) statusHari = 'Bulan Ini';

      const nama = iNama >= 0 ? String(r[iNama] || '') : '';
      const nisn = iNisn >= 0 ? String(r[iNisn] || '') : '';
      rows.push({
        NoPDKT: iId >= 0 ? String(r[iId] || '') : '',
        NISN: nisn,
        NamaSiswa: nama,
        Kelas: iKelas >= 0 ? String(r[iKelas] || '') : '',
        TanggalLahir: tglStr,
        Usia: age,
        PasFoto: (iFoto >= 0 && r[iFoto]) ? String(r[iFoto]) : resolvePhoto('', nisn, nama),
        StatusHariIni: statusHari
      });
    }
    return {
      success: true,
      columns: ['NoPDKT','NISN','NamaSiswa','Kelas','TanggalLahir','Usia','PasFoto','StatusHariIni'],
      rows
    };
  }

  const schemas = getAllSchemas_();
  const columns = schemas[sheetName];
  if (!columns) return { success: false, message: 'Skema sheet tidak dikenal: ' + sheetName };

  const sheet = ensureSheet_(sheetName);
  const data = sheet.getDataRange().getValues();
  if (data.length <= 1) return { success: true, columns, rows: [] };

  const tz = Session.getScriptTimeZone();
  const rows = [];
  for (let i = 1; i < data.length; i++) {
    const obj = {};
    columns.forEach((col, cIdx) => {
      const val = data[i][cIdx];
      obj[col] = val instanceof Date ? Utilities.formatDate(val, tz, 'yyyy-MM-dd') : (val ?? '');
    });
    // Lampirkan _photoUrl bantu agar frontend tampilkan foto siswa
    const stuName = obj.NamaLengkap || obj.NamaSiswa || obj.Nama || '';
    const stuId = obj.SiswaID || obj.NISN || obj.NoPDKT || '';
    obj._photoUrl = obj.PasFoto || resolvePhoto(stuId, obj.NISN || stuId, stuName);
    rows.push(obj);
  }
  return { success: true, columns, rows };
}

function saveGenericModuleRecord(sheetName, recordObj, originalId, requestorID, requestorToken) {
  verifyRoleAccess_(requestorID, requestorToken, ['Admin']);
  const schemas = getAllSchemas_();
  const columns = schemas[sheetName];
  if (!columns) return { success: false, message: 'Sheet tidak valid.' };

  const sheet = ensureSheet_(sheetName);
  const data = sheet.getDataRange().getValues();
  const idCol = columns[0];
  const targetId = String(originalId || recordObj[idCol] || '').trim();
  const newId = String(recordObj[idCol] || '').trim() || (sheetName.slice(0, 3) + '-' + Date.now());
  recordObj[idCol] = newId;

  const rowValues = columns.map(col => recordObj[col] ?? '');
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === targetId && targetId !== '') {
      sheet.getRange(i + 1, 1, 1, columns.length).setValues([rowValues]);
      SpreadsheetApp.flush();
      return { success: true, message: 'Data diperbarui.' };
    }
  }
  sheet.appendRow(rowValues);
  SpreadsheetApp.flush();
  return { success: true, message: 'Data ditambahkan.' };
}

function deleteGenericModuleRecord(sheetName, idVal, requestorID, requestorToken) {
  verifyRoleAccess_(requestorID, requestorToken, ['Admin']);
  const sheet = ensureSheet_(sheetName);
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(idVal).trim()) {
      sheet.deleteRow(i + 1);
      SpreadsheetApp.flush();
      return { success: true, message: 'Data dihapus.' };
    }
  }
  return { success: false, message: 'Data tidak ditemukan.' };
}

function importGenericModuleRows(sheetName, rowsArray, requestorID, requestorToken) {
  verifyRoleAccess_(requestorID, requestorToken, ['Admin']);
  const schemas = getAllSchemas_();
  const columns = schemas[sheetName];
  if (!columns || !Array.isArray(rowsArray) || rowsArray.length === 0) {
    return { success: false, message: 'Tidak ada data untuk diimport.' };
  }
  const sheet = ensureSheet_(sheetName);
  const idCol = columns[0];
  const values = rowsArray.map((r, idx) => {
    const idVal = String(r[idCol] || '').trim() || (sheetName.slice(0, 3) + '-IMP-' + Date.now() + '-' + idx);
    r[idCol] = idVal;
    return columns.map(col => r[col] ?? '');
  });
  sheet.getRange(sheet.getLastRow() + 1, 1, values.length, columns.length).setValues(values);
  SpreadsheetApp.flush();
  return { success: true, count: values.length };
}

/* ===========================================================
   10. IMPORT & BACKUP MASSAL SEKALIGUS (1 FILE EXCEL MULTI-SHEET)
   =========================================================== */
function getBulkSheetOrder_() {
  return [
    // 13 Data Master
    'SISWA','BERKAS_SISWA','ORANG_TUA','TAHUN_AJARAN','SEMESTER',
    'JENJANG','KELAS','MATA PELAJARAN','JENIS_UJIAN','BERKAS_RAPOR',
    'MATERI_DIGITAL','MASTER_SILABUS','BIAYA',
    // 19 Modul Sidebar Persisten
    'YATIM_PIATU','REKAP_SISWA_KELURAHAN','PRESTASI_SISWA','KENAIKAN_KELAS',
    'KELULUSAN','ALUMNI','ABSENSI','TUGAS','PENGUMPULAN_TUGAS','NILAI TUGAS',
    'RAPOR','TAGIHAN','PEMBAYARAN','INVOICE','TABUNGAN','KAS',
    'PENGELUARAN','PENDAPATAN','BERKAS_KEUANGAN',
    // Users
    'Users'
  ];
}

function exportAllSheetsBundle(requestorID, requestorToken) {
  verifyRoleAccess_(requestorID, requestorToken, ['Admin']);
  const schemas = getAllSchemas_();
  const keys = getBulkSheetOrder_();
  const tz = Session.getScriptTimeZone();
  const sheetsData = {};

  keys.forEach(sheetName => {
    const columns = schemas[sheetName] || [];
    const sheet = ensureSheet_(sheetName);
    const data = sheet.getDataRange().getValues();
    const rows = [];
    for (let i = 1; i < data.length; i++) {
      const obj = {};
      columns.forEach((col, cIdx) => {
        if (sheetName === 'Users' && col === 'SessionToken') {
          obj[col] = '';
          return;
        }
        const val = data[i][cIdx];
        obj[col] = val instanceof Date ? Utilities.formatDate(val, tz, 'yyyy-MM-dd') : (val ?? '');
      });
      rows.push(obj);
    }
    sheetsData[sheetName] = { columns, rows };
  });

  return { success: true, order: keys, sheetsData };
}

function importMultiSheetBundle(bundleArray, syncSiswaToUsers, requestorID, requestorToken) {
  verifyRoleAccess_(requestorID, requestorToken, ['Admin']);
  if (!Array.isArray(bundleArray) || bundleArray.length === 0) {
    return { success: false, message: 'Tidak ada sheet yang cocok untuk diimport.' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const schemas = getAllSchemas_();
    let totalRows = 0;
    let sheetCount = 0;
    let syncedUsersCount = 0;
    let siswaRowsImported = null;

    bundleArray.forEach(item => {
      const sheetName = item.key;
      const rows = Array.isArray(item.rows) ? item.rows : [];
      const columns = schemas[sheetName];
      if (!columns || rows.length === 0) return;

      const sheet = ensureSheet_(sheetName);
      const idCol = columns[0];
      const existingData = sheet.getDataRange().getValues();
      const rowIdxById = {};
      for (let i = 1; i < existingData.length; i++) {
        const keyId = String(existingData[i][0] || '').trim();
        if (keyId) rowIdxById[keyId] = i + 1;
      }

      const toAppend = [];
      rows.forEach((r, idx) => {
        const idVal = String(r[idCol] || '').trim() || (sheetName.slice(0, 3) + '-BULK-' + Date.now() + '-' + idx);
        r[idCol] = idVal;
        const rowValues = columns.map(col => r[col] ?? '');
        if (rowIdxById[idVal]) {
          sheet.getRange(rowIdxById[idVal], 1, 1, columns.length).setValues([rowValues]);
        } else {
          toAppend.push(rowValues);
        }
      });

      if (toAppend.length > 0) {
        sheet.getRange(sheet.getLastRow() + 1, 1, toAppend.length, columns.length).setValues(toAppend);
      }

      if (sheetName === 'SISWA') siswaRowsImported = rows;
      totalRows += rows.length;
      sheetCount++;
    });

    if (syncSiswaToUsers && Array.isArray(siswaRowsImported) && siswaRowsImported.length > 0) {
      const uSheet = ensureSheet_('Users');
      const uData = uSheet.getDataRange().getValues();
      const uRowById = {};
      const uRowByNisn = {};
      for (let i = 1; i < uData.length; i++) {
        const uid = String(uData[i][0] || '').trim();
        const nisn = String(uData[i][8] || '').trim();
        if (uid) uRowById[uid] = i + 1;
        if (nisn) uRowByNisn[nisn] = i + 1;
      }

      const usersToAppend = [];
      siswaRowsImported.forEach((s, idx) => {
        const nama = String(s.NamaLengkap || '').trim();
        if (!nama) return;
        const nisn = String(s.NISN || '').trim();
        const uid = String(s.NoPDKT || nisn || ('SIS-' + Date.now() + '-' + idx)).trim();
        const kelas = String(s.KelasSaatIni || 'Kelas 4').trim();
        const foto = String(s.PasFoto || '').trim();

        const existingRow = uRowById[uid] || (nisn ? uRowByNisn[nisn] : null);
        if (existingRow) {
          uSheet.getRange(existingRow, 2).setValue(nama);
          if (kelas) uSheet.getRange(existingRow, 5).setValue(kelas);
          if (foto) uSheet.getRange(existingRow, 8).setValue(foto);
          if (nisn) uSheet.getRange(existingRow, 9).setValue(nisn);
        } else {
          usersToAppend.push([uid, nama, '123', 'Siswa', kelas, '', 'TRUE', foto, nisn]);
          uRowById[uid] = -1;
          if (nisn) uRowByNisn[nisn] = -1;
          syncedUsersCount++;
        }
      });

      if (usersToAppend.length > 0) {
        uSheet.getRange(uSheet.getLastRow() + 1, 1, usersToAppend.length, 9).setValues(usersToAppend);
      }
    }

    SpreadsheetApp.flush();
    return { success: true, totalRows, sheetCount, syncedUsersCount };
  } finally {
    lock.releaseLock();
  }
}

/* ===========================================================
   11. SINKRONISASI 2-ARAH (POSTGRESQL <-> GAS WEB APP)
   =========================================================== */
function doPost(e) {
  try {
    const payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const props = PropertiesService.getScriptProperties();
    const expectedToken = String(props.getProperty('GAS_SYNC_TOKEN') || '').trim();
    if (expectedToken && String(payload.token || '').trim() !== expectedToken) {
      return ContentService.createTextOutput(JSON.stringify({ success: false, message: 'Token sinkronisasi tidak valid.' }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (payload.action === 'exportSyncBundle') {
      const bundle = buildSyncBundleFromSpreadsheet_();
      return ContentService.createTextOutput(JSON.stringify({ success: true, bundle }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (payload.action === 'syncFromDatabase') {
      const res = applyDatabaseBundleToSpreadsheet_(payload.bundle || {});
      return ContentService.createTextOutput(JSON.stringify(res))
        .setMimeType(ContentService.MimeType.JSON);
    }

    return ContentService.createTextOutput(JSON.stringify({ success: false, message: 'Action tidak dikenal.' }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, message: err.message || String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function buildSyncBundleFromSpreadsheet_() {
  const tz = Session.getScriptTimeZone();
  const schemas = getAllSchemas_();
  const cfg = getAppConfig().data || {};
  const config = {
    appName: cfg.app_name || 'SISTA ROMBEL',
    appSubtitle: cfg.app_subtitle || '',
    appLogo: cfg.app_logo || '',
    appBackground: cfg.app_background || '',
    showExamResult: String(cfg.show_exam_result || 'true') !== 'false'
  };

  const uData = ensureSheet_('Users').getDataRange().getValues();
  const users = [];
  for (let i = 1; i < uData.length; i++) {
    if (!uData[i][0]) continue;
    users.push({
      UserID: String(uData[i][0]),
      Nama: String(uData[i][1] || ''),
      Password: String(uData[i][2] || '123'),
      Role: String(uData[i][3] || 'Siswa'),
      Class: String(uData[i][4] || '-'),
      IsActive: String(uData[i][6] || 'TRUE'),
      PhotoUrl: String(uData[i][7] || ''),
      NISN: String(uData[i][8] || '')
    });
  }

  const exData = ensureSheet_('Exams').getDataRange().getValues();
  const exams = [];
  for (let i = 1; i < exData.length; i++) {
    if (!exData[i][0]) continue;
    exams.push({
      id: String(exData[i][0]),
      subject: String(exData[i][1] || ''),
      class: String(exData[i][2] || ''),
      date: exData[i][3] instanceof Date ? Utilities.formatDate(exData[i][3], tz, "yyyy-MM-dd'T'HH:mm") : String(exData[i][3] || ''),
      duration: Number(exData[i][4]) || 60,
      pin: String(exData[i][5] || ''),
      status: String(exData[i][6] || 'Aktif'),
      endDate: exData[i][7] instanceof Date ? Utilities.formatDate(exData[i][7], tz, "yyyy-MM-dd'T'HH:mm") : String(exData[i][7] || ''),
      shuffleConfig: exData[i][8] ? JSON.parse(exData[i][8]) : { PG: false, PG_KOMPLEKS: false, BS: false, JODOH: false, Esai: false },
      jenisUjian: String(exData[i][9] || 'Sumatif')
    });
  }

  const qData = ensureSheet_('Questions').getDataRange().getValues();
  const questions = [];
  for (let i = 1; i < qData.length; i++) {
    if (!qData[i][0]) continue;
    questions.push({
      id: String(qData[i][0]),
      examId: String(qData[i][1] || ''),
      type: String(qData[i][2] || 'PG'),
      content: String(qData[i][3] || ''),
      image: String(qData[i][4] || ''),
      options: qData[i][5] ? JSON.parse(qData[i][5]) : [],
      key: String(qData[i][6] || ''),
      isRequired: String(qData[i][7] || 'TRUE').toUpperCase() !== 'FALSE',
      point: Number(qData[i][8]) || 10
    });
  }

  const rData = ensureSheet_('Responses').getDataRange().getValues();
  const responses = [];
  for (let i = 1; i < rData.length; i++) {
    if (!rData[i][0]) continue;
    let ans = {};
    try { ans = JSON.parse(rData[i][3] || '{}'); } catch (e) {}
    responses.push({
      responseId: String(rData[i][0]),
      studentId: String(rData[i][1] || ''),
      examId: String(rData[i][2] || ''),
      answers: ans,
      score: Number(rData[i][4]) || 0,
      startTime: String(rData[i][5] || ''),
      submitTime: String(rData[i][6] || ''),
      status: String(rData[i][7] || 'Completed'),
      violationCount: Number(rData[i][8]) || 0
    });
  }

  const masterKeys = [
    'SISWA','BERKAS_SISWA','ORANG_TUA','TAHUN_AJARAN','SEMESTER',
    'JENJANG','KELAS','MATA PELAJARAN','JENIS_UJIAN','BERKAS_RAPOR',
    'MATERI_DIGITAL','MASTER_SILABUS','BIAYA'
  ];
  const sidebarKeys = [
    'YATIM_PIATU','REKAP_SISWA_KELURAHAN','PRESTASI_SISWA','KENAIKAN_KELAS',
    'KELULUSAN','ALUMNI','ABSENSI','TUGAS','PENGUMPULAN_TUGAS','NILAI TUGAS',
    'RAPOR','TAGIHAN','PEMBAYARAN','INVOICE','TABUNGAN','KAS',
    'PENGELUARAN','PENDAPATAN','BERKAS_KEUANGAN'
  ];

  const readGeneric = function(key) {
    const cols = schemas[key] || [];
    const data = ensureSheet_(key).getDataRange().getValues();
    const out = [];
    for (let i = 1; i < data.length; i++) {
      const obj = {};
      cols.forEach((c, cIdx) => {
        const val = data[i][cIdx];
        obj[c] = val instanceof Date ? Utilities.formatDate(val, tz, 'yyyy-MM-dd') : (val ?? '');
      });
      out.push(obj);
    }
    return out;
  };

  const masterData = {};
  masterKeys.forEach(k => { masterData[k] = readGeneric(k); });
  const sidebarModules = {};
  sidebarKeys.forEach(k => { sidebarModules[k] = readGeneric(k); });

  return { config, users, exams, questions, responses, masterData, sidebarModules };
}

function applyDatabaseBundleToSpreadsheet_(bundle) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const schemas = getAllSchemas_();
    const writeRows = function(sheetName, headers, matrix) {
      const sh = ensureSheet_(sheetName);
      sh.clearContents();
      sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold').setBackground('#e2e8f0');
      if (matrix.length > 0) {
        sh.getRange(2, 1, matrix.length, headers.length).setValues(matrix);
      }
    };

    if (bundle.config) {
      writeRows('Konfigurasi', ['Key', 'Value'], [
        ['app_name', String(bundle.config.appName || '')],
        ['app_subtitle', String(bundle.config.appSubtitle || '')],
        ['app_logo', String(bundle.config.appLogo || '')],
        ['app_background', String(bundle.config.appBackground || '')],
        ['show_exam_result', String(bundle.config.showExamResult !== false)]
      ]);
    }

    if (Array.isArray(bundle.users)) {
      const uMatrix = bundle.users.map(u => [
        u.UserID || '', u.Nama || '', u.Password || '', u.Role || 'Siswa',
        u.Class || '-', '', u.IsActive || 'TRUE', u.PhotoUrl || '', u.NISN || ''
      ]);
      writeRows('Users', schemas['Users'], uMatrix);
    }

    if (Array.isArray(bundle.exams)) {
      const exMatrix = bundle.exams.map(e => [
        e.id || '', e.subject || '', e.class || '', e.date || '',
        Number(e.duration) || 60, e.pin || '', e.status || 'Aktif',
        e.endDate || '', JSON.stringify(e.shuffleConfig || {}), e.jenisUjian || 'Sumatif'
      ]);
      writeRows('Exams', schemas['Exams'], exMatrix);
    }

    if (Array.isArray(bundle.questions)) {
      const qMatrix = bundle.questions.map(q => [
        q.id || '', q.examId || '', q.type || 'PG', q.content || '',
        q.image || '', JSON.stringify(q.options || []), q.key || '',
        q.isRequired !== false ? 'TRUE' : 'FALSE', Number(q.point) || 10
      ]);
      writeRows('Questions', schemas['Questions'], qMatrix);
    }

    if (Array.isArray(bundle.responses)) {
      const rMatrix = bundle.responses.map(r => [
        r.responseId || '', r.studentId || '', r.examId || '',
        JSON.stringify(r.answers || {}), Number(r.score) || 0,
        r.startTime || '', r.submitTime || '', r.status || 'Completed', Number(r.violationCount) || 0
      ]);
      writeRows('Responses', schemas['Responses'], rMatrix);
    }

    const writeGenericMap = function(mapObj) {
      if (!mapObj) return;
      Object.entries(mapObj).forEach(([key, rows]) => {
        const cols = schemas[key];
        if (!cols || !Array.isArray(rows)) return;
        const matrix = rows.map(rec => cols.map(c => rec[c] ?? ''));
        writeRows(key, cols, matrix);
      });
    };

    writeGenericMap(bundle.masterData);
    writeGenericMap(bundle.sidebarModules);
    SpreadsheetApp.flush();

    return {
      success: true,
      summary: 'Spreadsheet berhasil disinkronkan dari database utama.'
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Jalankan sekali untuk menyimpan URL Backend Aplikasi & Token Sync di Script Properties,
 * agar Spreadsheet dapat mengirim pembaruan ke PostgreSQL melalui pushSheetToDatabaseWebhook().
 */
function configureSyncProperties(backendWebhookUrl, syncToken) {
  const props = PropertiesService.getScriptProperties();
  props.setProperty('BACKEND_WEBHOOK_URL', String(backendWebhookUrl || '').trim());
  props.setProperty('GAS_SYNC_TOKEN', String(syncToken || '').trim());
  return { success: true, message: 'Properti sinkronisasi GAS tersimpan.' };
}

function pushSheetToDatabaseWebhook() {
  const props = PropertiesService.getScriptProperties();
  const webhookUrl = String(props.getProperty('BACKEND_WEBHOOK_URL') || '').trim();
  const token = String(props.getProperty('GAS_SYNC_TOKEN') || '').trim();
  if (!webhookUrl) throw new Error('BACKEND_WEBHOOK_URL belum disetel via configureSyncProperties().');

  const bundle = buildSyncBundleFromSpreadsheet_();
  const resp = UrlFetchApp.fetch(webhookUrl, {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-sync-token': token },
    payload: JSON.stringify({ token, bundle }),
    muteHttpExceptions: true
  });
  return JSON.parse(resp.getContentText());
}


