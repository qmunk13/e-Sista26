import { db } from './db';

export function getAllAppDataForSync(): Record<string, any[]> {
  return {
    SISWA: db.get('students') || [],
    GURU: db.get('teachers') || [],
    KELAS: db.get('classes') || [],
    MAPEL: db.get('subjects') || [],
    ABSENSI: db.get('absensi') || [],
    UJIAN: db.get('ujian') || [],
    SOAL: db.get('soal') || [],
    TOKEN: db.get('token') || [],
    HASIL_UJIAN: db.get('hasil_ujian') || [],
    PENILAIAN_KARAKTER: db.get('penilaian_non_dapodik') || [],
    BIAYA: db.get('keuangan_biaya') || [],
    TAGIHAN: db.get('keuangan_tagihan') || [],
    PEMBAYARAN: db.get('keuangan_pembayaran') || [],
    TABUNGAN: db.get('keuangan_tabungan') || [],
    KAS: db.get('keuangan_kas') || [],
    SPMB_PENDAFTAR: db.get('spmb') || [],
    MUTASI: db.get('mutasi') || [],
    ALUMNI: db.get('alumni') || [],
    ARSIP_DOKUMEN: db.get('arsip_dokumen') || [],
    AUDIT_LOG: db.get('audit_logs') || [],
    RAPOR_PENDIDIKAN: db.get('rapor_pendidikan') || [],
  };
}
