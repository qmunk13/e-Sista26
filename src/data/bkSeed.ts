import { db } from './db';

export interface BkKonseling {
  id: string;
  tanggal: string;
  waktu: string;
  siswaId: string;
  namaSiswa: string;
  nis: string;
  kelas: string;
  konselor: string;
  jenisKonseling: string;
  pokokMasalah: string;
  urgensi: string;
  hasilTindakLanjut: string;
  status: string;
  catatanRahasia: string;
  createdAt?: string;
}

export interface BkPelanggaran {
  id: string;
  tanggal: string;
  jam: string;
  siswaId: string;
  namaSiswa: string;
  nis: string;
  kelas: string;
  klasifikasi: string;
  bentukPelanggaran: string;
  poin: number;
  sanksi: string;
  petugasPelapor: string;
  status: string;
  tindakLanjutOrtu: string;
  createdAt?: string;
}

export interface BkPrestasi {
  id: string;
  tanggal: string;
  siswaId: string;
  namaSiswa: string;
  nis: string;
  kelas: string;
  namaEvent: string;
  bidang: string;
  tingkat: string;
  capaian: string;
  poinReward: number;
  penyelenggara: string;
  noSertifikat: string;
  pembimbing: string;
  createdAt?: string;
}

export interface BkKarir {
  id: string;
  tanggal: string;
  siswaId: string;
  namaSiswa: string;
  nis: string;
  kelas: string;
  tipeKepribadian: string;
  minatBakat: string;
  citaCita: string;
  rekomendasiStudi: string;
  rekomendasiKampusKarir: string;
  catatanKonselor: string;
  status: string;
  createdAt?: string;
}

export function ensureBkSeedData() {
  if (!Array.isArray(db.get('bk_konseling'))) db.set('bk_konseling', [], { skipPush: true });
  if (!Array.isArray(db.get('bk_pelanggaran'))) db.set('bk_pelanggaran', [], { skipPush: true });
  if (!Array.isArray(db.get('bk_prestasi'))) db.set('bk_prestasi', [], { skipPush: true });
  if (!Array.isArray(db.get('bk_karir'))) db.set('bk_karir', [], { skipPush: true });
}
