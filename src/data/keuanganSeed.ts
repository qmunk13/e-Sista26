import { db } from './db';

export interface KeuanganKelas {
  id: string;
  nama: string;
  jenjang?: string;
  kapasitas?: number;
  [key: string]: any;
}

export interface KeuanganBiaya {
  id: string;
  biayaId?: string;
  kodeBiaya?: string;
  nama: string;
  namaBiaya?: string;
  kategori?: string;
  jenjang?: string;
  targetKelas?: string;
  kelasId?: string;
  kelasNama?: string;
  siswaId?: string;
  namaSiswa?: string;
  nominal: number;
  periode?: string;
  wajib?: string;
  status?: string;
  aktif?: boolean;
  keterangan?: string;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: any;
}

export interface KeuanganTagihan {
  id: string;
  tagihanId?: string;
  invoiceId?: string;
  siswaId: string;
  nopdkt?: string;
  namaSiswa: string;
  nis?: string;
  kelasId?: string;
  kelasNama?: string;
  kodeBiaya?: string;
  biayaId?: string;
  namaBiaya: string;
  tahunAjaranId?: string;
  semesterId?: string;
  tanggalTagihan?: string;
  tanggalJatuhTempo?: string;
  jatuhTempo?: string;
  tanggalBayar?: string;
  nominal: number;
  nominalAsli?: number;
  diskon?: number;
  denda?: number;
  totalTagihan?: number;
  totalBayar?: number;
  paidAmount?: number;
  sisaTagihan: number;
  tunggakan?: number;
  periode?: string;
  status: 'BELUM' | 'SEBAGIAN' | 'LUNAS' | string;
  keterangan?: string;
  petugasId?: string;
  paidAt?: string;
  paidBy?: string;
  paymentType?: string;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: any;
}

export interface KeuanganInvoice {
  id: string;
  pembayaranId?: string;
  tagihanId?: string;
  invoiceId?: string;
  siswaId: string;
  namaSiswa: string;
  kelasId?: string;
  namaKelas?: string;
  tanggal?: string;
  tglBayar?: string;
  nominal: number;
  total?: number;
  metodePembayaran?: string;
  metode?: string;
  noReferensi?: string;
  bank?: string;
  petugasId?: string;
  createdBy?: string;
  keterangan?: string;
  catatan?: string;
  status?: string;
  tagihanIds?: string[];
  tahunAjaranId?: string;
  semesterId?: string;
  items?: Array<{ namaBiaya: string; periode?: string; nominal: number }>;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: any;
}

export interface KeuanganTabungan {
  id: string;
  no?: number;
  No?: number;
  tabunganId?: string;
  TabunganID?: string;
  siswaId: string;
  nopdkt?: string;
  nisn?: string;
  namaSiswa: string;
  studentClass?: string;
  kelasNama?: string;
  tanggal: string;
  tglTransaksi?: string;
  jenisTransaksi?: 'SETOR' | 'TARIK' | string;
  jenis: 'SETOR' | 'TARIK' | string;
  debit?: number;
  kredit?: number;
  nominal: number;
  saldoSebelumnya?: number;
  saldoSesudahnya?: number;
  saldoSetelahnya?: number;
  saldoAkhir?: number;
  saldo: number;
  petugasId?: string;
  catatan?: string;
  keterangan?: string;
  status?: string;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: any;
}

export interface KeuanganKas {
  id: string;
  tanggal: string;
  kategori: string;
  jenis: 'MASUK' | 'KELUAR' | string;
  nominal: number;
  keterangan: string;
  petugas?: string;
  referensi?: string;
  saldo?: number;
  createdAt?: string;
  [key: string]: any;
}

export const MASTER_BIAYA_ROMBEL_37: KeuanganBiaya[] = [
  {
    id: 'BIAYA_001',
    biayaId: 'BIAYA_001',
    kodeBiaya: 'BYA_SPP_A',
    nama: 'Iuran SPP Bulanan Paket A',
    namaBiaya: 'Iuran SPP Bulanan Paket A',
    kategori: 'Iuran',
    jenjang: 'Paket A',
    targetKelas: 'Paket A',
    kelasId: 'A4-A6',
    kelasNama: 'Paket A',
    siswaId: '',
    namaSiswa: 'Semua Siswa',
    nominal: 100000,
    periode: 'Bulanan',
    wajib: 'Wajib',
    status: 'AKTIF',
    aktif: true,
    keterangan: 'Iuran pendidikan bulanan warga belajar Paket A (Kelas 4–6)',
  },
  {
    id: 'BIAYA_002',
    biayaId: 'BIAYA_002',
    kodeBiaya: 'BYA_SPP_B',
    nama: 'Iuran SPP Bulanan Paket B',
    namaBiaya: 'Iuran SPP Bulanan Paket B',
    kategori: 'Iuran',
    jenjang: 'Paket B',
    targetKelas: 'Paket B',
    kelasId: 'B7-B9',
    kelasNama: 'Paket B',
    siswaId: '',
    namaSiswa: 'Semua Siswa',
    nominal: 125000,
    periode: 'Bulanan',
    wajib: 'Wajib',
    status: 'AKTIF',
    aktif: true,
    keterangan: 'Iuran pendidikan bulanan warga belajar Paket B (Kelas 7–9)',
  },
  {
    id: 'BIAYA_003',
    biayaId: 'BIAYA_003',
    kodeBiaya: 'BYA_SPP_C',
    nama: 'Iuran SPP Bulanan Paket C',
    namaBiaya: 'Iuran SPP Bulanan Paket C',
    kategori: 'Iuran',
    jenjang: 'Paket C',
    targetKelas: 'Paket C',
    kelasId: 'C10-C12',
    kelasNama: 'Paket C',
    siswaId: '',
    namaSiswa: 'Semua Siswa',
    nominal: 150000,
    periode: 'Bulanan',
    wajib: 'Wajib',
    status: 'AKTIF',
    aktif: true,
    keterangan: 'Iuran pendidikan bulanan warga belajar Paket C (Kelas 10–12)',
  },
  {
    id: 'BIAYA_004',
    biayaId: 'BIAYA_004',
    kodeBiaya: 'BYA_PANGKAL',
    nama: 'Uang Pangkal & Administrasi Awal',
    namaBiaya: 'Uang Pangkal & Administrasi Awal',
    kategori: 'Uang Pangkal',
    jenjang: 'Semua Jenjang',
    targetKelas: 'Semua Kelas',
    kelasId: '',
    kelasNama: 'Semua Kelas',
    siswaId: '',
    namaSiswa: 'Semua Siswa',
    nominal: 250000,
    periode: 'Sekali Bayar',
    wajib: 'Wajib',
    status: 'AKTIF',
    aktif: true,
    keterangan: 'Biaya registrasi siswa baru',
  },
  {
    id: 'BIAYA_005',
    biayaId: 'BIAYA_005',
    kodeBiaya: 'BYA_MODUL',
    nama: 'Paket Modul Pembelajaran Semester',
    namaBiaya: 'Paket Modul Pembelajaran Semester',
    kategori: 'Modul/Buku',
    jenjang: 'Semua Jenjang',
    targetKelas: 'Semua Kelas',
    kelasId: '',
    kelasNama: 'Semua Kelas',
    siswaId: '',
    namaSiswa: 'Semua Siswa',
    nominal: 150000,
    periode: 'Semester',
    wajib: 'Wajib',
    status: 'AKTIF',
    aktif: true,
    keterangan: 'Bahan ajar modul cetak dan digital per semester',
  },
  {
    id: 'BIAYA_006',
    biayaId: 'BIAYA_006',
    kodeBiaya: 'BYA_UJIAN',
    nama: 'Biaya Asesmen & Ujian Akhir Semester (CBT)',
    namaBiaya: 'Biaya Asesmen & Ujian Akhir Semester (CBT)',
    kategori: 'Ujian',
    jenjang: 'Semua Jenjang',
    targetKelas: 'Semua Kelas',
    kelasId: '',
    kelasNama: 'Semua Kelas',
    siswaId: '',
    namaSiswa: 'Semua Siswa',
    nominal: 100000,
    periode: 'Semester',
    wajib: 'Wajib',
    status: 'AKTIF',
    aktif: true,
    keterangan: 'Pelaksanaan PTS/PAS/STS berbasis CBT',
  },
  {
    id: 'BIAYA_043',
    biayaId: 'BIAYA_043',
    kodeBiaya: 'BYA_Rapor_A',
    nama: 'Buku Rapor Paket A',
    namaBiaya: 'Buku Rapor Paket A',
    kategori: 'Modul/Buku',
    jenjang: 'Paket A',
    targetKelas: 'Paket A',
    kelasId: 'A4-A6',
    kelasNama: 'Paket A',
    siswaId: '',
    namaSiswa: 'Semua Siswa',
    nominal: 70000,
    periode: 'Sekali per Jenjang',
    wajib: 'Wajib',
    status: 'AKTIF',
    aktif: true,
    keterangan: 'Buku Rapor Paket A (Kelas 4–6)',
  },
  {
    id: 'BIAYA_044',
    biayaId: 'BIAYA_044',
    kodeBiaya: 'BYA_Rapor_B',
    nama: 'Buku Rapor Paket B',
    namaBiaya: 'Buku Rapor Paket B',
    kategori: 'Modul/Buku',
    jenjang: 'Paket B',
    targetKelas: 'Paket B',
    kelasId: 'B7-B9',
    kelasNama: 'Paket B',
    siswaId: '',
    namaSiswa: 'Semua Siswa',
    nominal: 70000,
    periode: 'Sekali per Jenjang',
    wajib: 'Wajib',
    status: 'AKTIF',
    aktif: true,
    keterangan: 'Buku Rapor Paket B (Kelas 7–9)',
  },
  {
    id: 'BIAYA_045',
    biayaId: 'BIAYA_045',
    kodeBiaya: 'BYA_Rapor_C',
    nama: 'Buku Rapor Paket C',
    namaBiaya: 'Buku Rapor Paket C',
    kategori: 'Modul/Buku',
    jenjang: 'Paket C',
    targetKelas: 'Paket C',
    kelasId: 'C10-C12',
    kelasNama: 'Paket C',
    siswaId: '',
    namaSiswa: 'Semua Siswa',
    nominal: 70000,
    periode: 'Sekali per Jenjang',
    wajib: 'Wajib',
    status: 'AKTIF',
    aktif: true,
    keterangan: 'Buku Rapor Paket C (Kelas 10–12)',
  },
];

export function isKeuanganCleared(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('erp_keuangan_cleared') === 'true';
  } catch {
    return false;
  }
}

export function seedRealBiayaMaster(): KeuanganBiaya[] {
  const existing = db.get<KeuanganBiaya>('keuangan_biaya') || db.get<KeuanganBiaya>('BIAYA') || [];
  if (Array.isArray(existing) && existing.length > 0) {
    return existing;
  }
  const nowIso = new Date().toISOString();
  const seeded = MASTER_BIAYA_ROMBEL_37.map((item) => ({
    ...item,
    createdAt: item.createdAt || nowIso,
    updatedAt: item.updatedAt || nowIso,
  }));
  db.set('keuangan_biaya', seeded, { skipPush: true });
  db.set('BIAYA', seeded, { skipPush: true });
  return seeded;
}

export function seedDefaultKeuanganTransactions(): {
  tagihan: KeuanganTagihan[];
  invoices: KeuanganInvoice[];
  tabungan: KeuanganTabungan[];
} {
  if (isKeuanganCleared()) {
    return { tagihan: [], invoices: [], tabungan: [] };
  }
  const tagihan = (db.get<KeuanganTagihan>('keuangan_tagihan') || db.get<KeuanganTagihan>('TAGIHAN') || []) as KeuanganTagihan[];
  const invoices = (db.get<KeuanganInvoice>('keuangan_invoices') || db.get<KeuanganInvoice>('PEMBAYARAN') || []) as KeuanganInvoice[];
  const tabungan = (db.get<KeuanganTabungan>('keuangan_tabungan') || db.get<KeuanganTabungan>('TABUNGAN') || []) as KeuanganTabungan[];
  return { tagihan, invoices, tabungan };
}

export function purgeAllKeuanganData(): void {
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem('erp_keuangan_cleared', 'true');
    }
  } catch {
    // ignore storage restriction
  }
  const keys = [
    'keuangan_tagihan',
    'TAGIHAN',
    'tagihan',
    'keuangan_invoices',
    'keuangan_pembayaran',
    'PEMBAYARAN',
    'pembayaran',
    'keuangan_tabungan',
    'TABUNGAN',
    'tabungan',
    'keuangan_kas',
    'KAS',
    'kas',
  ];
  for (const k of keys) {
    db.set(k, [], { skipPush: true });
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('erp-keuangan-cleared'));
    window.dispatchEvent(new CustomEvent('erp-db-updated', { detail: { key: 'keuangan_all', skipPush: true } }));
  }
}
