import {
  CheckSquare,
  FileText,
  Upload,
  Sparkles,
  BookOpen,
  ClipboardList,
  MessageSquare,
  type LucideIcon,
} from 'lucide-react';

export interface JenisTugasItem {
  id: string;
  nama: string;
  sub: string;
  deskripsi: string;
  icon: LucideIcon;
  colorClass: string;
  badgeClass: string;
}

export const DAFTAR_JENIS_TUGAS: JenisTugasItem[] = [
  {
    id: 'Kuis Pilihan Ganda (Auto-Grading)',
    nama: 'Kuis Pilihan Ganda',
    sub: 'Auto-Grading',
    deskripsi: 'Kuis soal pilihan ganda yang dikoreksi otomatis dan langsung masuk rekap nilai.',
    icon: CheckSquare,
    colorClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  {
    id: 'Latihan Modul / LKPD',
    nama: 'Latihan Modul / LKPD',
    sub: 'Terstruktur',
    deskripsi: 'Lembar kerja peserta didik atau latihan soal berdasarkan unit silabus modul.',
    icon: BookOpen,
    colorClass: 'bg-teal-50 text-teal-700 border-teal-200',
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
  },
  {
    id: 'Esai / Refleksi Tulis',
    nama: 'Esai / Refleksi Tulis',
    sub: 'Uraian Tertulis',
    deskripsi: 'Penugasan jawaban uraian singkat maupun rangkuman materi pembelajaran.',
    icon: FileText,
    colorClass: 'bg-amber-50 text-amber-700 border-amber-200',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  {
    id: 'Proyek & Portofolio Karya',
    nama: 'Proyek & Portofolio',
    sub: 'Unjuk Kerja',
    deskripsi: 'Tugas praktik atau pembuatan produk/karya yang diunggah dalam bentuk foto/dokumen.',
    icon: Sparkles,
    colorClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    id: 'Unggah Berkas / Foto Tugas',
    nama: 'Unggah Foto / Berkas',
    sub: 'Foto / PDF',
    deskripsi: 'Siswa mengerjakan di buku tulis lalu mengunggah foto hasil tulisan atau berkas PDF.',
    icon: Upload,
    colorClass: 'bg-sky-50 text-sky-700 border-sky-200',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  {
    id: 'Remedial & Pengayaan',
    nama: 'Remedial / Pengayaan',
    sub: 'Tindak Lanjut',
    deskripsi: 'Tugas perbaikan nilai atau pendalaman kompetensi untuk siswa tertentu.',
    icon: ClipboardList,
    colorClass: 'bg-rose-50 text-rose-700 border-rose-200',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  {
    id: 'Laporan WhatsApp / Luring',
    nama: 'Luring / WhatsApp',
    sub: 'Konfirmasi Guru',
    deskripsi: 'Pengumpulan tugas tatap muka di rombel atau konfirmasi melalui grup kelas.',
    icon: MessageSquare,
    colorClass: 'bg-slate-50 text-slate-700 border-slate-200',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
];

export function getJenisTugasConfig(kategori?: string): JenisTugasItem {
  const q = String(kategori || '').toLowerCase().trim();
  if (!q) return DAFTAR_JENIS_TUGAS[0];
  const exact = DAFTAR_JENIS_TUGAS.find(
    (item) => item.id.toLowerCase() === q || item.nama.toLowerCase() === q
  );
  if (exact) return exact;
  if (q.includes('pilihan ganda') || q.includes('kuis') || q.includes('pg') || q.includes('auto')) {
    return DAFTAR_JENIS_TUGAS[0];
  }
  if (q.includes('modul') || q.includes('lkpd') || q.includes('silabus')) return DAFTAR_JENIS_TUGAS[1];
  if (q.includes('esai') || q.includes('uraian') || q.includes('refleksi')) return DAFTAR_JENIS_TUGAS[2];
  if (q.includes('proyek') || q.includes('portofolio') || q.includes('praktik') || q.includes('karya')) {
    return DAFTAR_JENIS_TUGAS[3];
  }
  if (q.includes('foto') || q.includes('upload') || q.includes('unggah') || q.includes('pdf')) {
    return DAFTAR_JENIS_TUGAS[4];
  }
  if (q.includes('remedial') || q.includes('pengayaan')) return DAFTAR_JENIS_TUGAS[5];
  return DAFTAR_JENIS_TUGAS[6];
}

export function getJenisTugasBadge(kategori?: string): string {
  return getJenisTugasConfig(kategori).badgeClass;
}
