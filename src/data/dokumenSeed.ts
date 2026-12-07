import { db } from './db';

export interface ArsipDigital {
  id: string;
  nomorDokumen: string;
  judulDokumen: string;
  kategori: string;
  tahunAjaran: string;
  tahunTerbit: string;
  formatFile: string;
  ukuranFile: string;
  fileUrl: string;
  pengunggah: string;
  tingkatAkses: string;
  deskripsi: string;
  tags: string[];
  createdAt?: string;
}

export interface SuratMasuk {
  id: string;
  noAgenda: string;
  noSuratAsal: string;
  tanggalSurat: string;
  tanggalDiterima: string;
  pengirim: string;
  kategoriPengirim: string;
  perihal: string;
  sifat: string;
  statusDisposisi: string;
  instruksiDisposisi: string;
  diteruskanKepada: string;
  tenggatWaktu: string;
  catatanKepsek: string;
  lampiranNama: string;
  lampiranUrl: string;
  penerimaBerkas: string;
  createdAt?: string;
}

export interface SuratKeluar {
  id: string;
  noSurat: string;
  kodeKlasifikasi: string;
  tanggalSurat: string;
  jenisSurat: string;
  penerima: string;
  alamatPenerima: string;
  perihal: string;
  isiSurat: string;
  penandatangan: string;
  jabatanPenandatangan: string;
  status: string;
  namaSiswa?: string;
  nisn?: string;
  kelas?: string;
  keperluan?: string;
  tembusan?: string;
  createdAt?: string;
}

export interface MasterTemplateSurat {
  id: string;
  kodeTemplate: string;
  namaTemplate: string;
  kategori: string;
  deskripsi: string;
  variabel: string[];
  penandatanganDefault: string;
  jabatanDefault: string;
  formatKop: string;
  strukturIsi: string;
  status: string;
  updatedAt?: string;
}

export function ensureDokumenSeedData() {
  if (!Array.isArray(db.get('arsip'))) db.set('arsip', [], { skipPush: true });
  if (!Array.isArray(db.get('surat_masuk'))) db.set('surat_masuk', [], { skipPush: true });
  if (!Array.isArray(db.get('surat_keluar'))) db.set('surat_keluar', [], { skipPush: true });
  if (!Array.isArray(db.get('template_surat'))) db.set('template_surat', [], { skipPush: true });
}
