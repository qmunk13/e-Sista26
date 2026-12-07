import { db } from './db';
import { DEFAULT_APP_CONFIG } from './config';

export const GOOGLE_DRIVE_MODUL_FOLDER_ID = DEFAULT_APP_CONFIG.folderModulId || '1xaf825icvAaXO7T1YtxjbWQQw-sud_t0';
export const GOOGLE_DRIVE_MODUL_FOLDER_URL =
  DEFAULT_APP_CONFIG.folderModulUrl || `https://drive.google.com/drive/folders/${GOOGLE_DRIVE_MODUL_FOLDER_ID}`;

export interface SoalPilihanGanda {
  id: number | string;
  mapel?: string;
  Mapel?: string;
  kelas?: string;
  Kelas?: string;
  pertanyaan: string;
  tipe: string;
  opsi: {
    a: string;
    b: string;
    c: string;
    d: string;
    e?: string;
    [key: string]: any;
  };
  kunci: string;
  bobot: number;
  pembahasan?: string;
  gambar?: string;
  gambarUrl?: string;
  imageUrl?: string;
  [key: string]: any;
}

export interface BankSoalPackage {
  id: string;
  BankSoalID?: string;
  mapel: string;
  Mapel?: string;
  kelas: string;
  Kelas?: string;
  kurikulum?: string;
  Kurikulum?: string;
  guru?: string;
  Guru?: string;
  jumlahSoal: number;
  JumlahSoal?: number;
  tipeSoal?: string;
  TipeSoal?: string;
  kesulitan?: string;
  Kesulitan?: string;
  status?: string;
  Status?: string;
  createdAt?: string;
  updatedAt?: string;
  topik?: string;
  temaModul?: string;
  kodeSubTugas?: string;
  durasi?: number;
  Durasi?: number;
  durasiMenit?: number;
  soalList: SoalPilihanGanda[];
  [key: string]: any;
}

export const MAIN_SUBJECTS: string[] = [
  'Bahasa Indonesia',
  'Matematika',
  'Pendidikan Pancasila',
  'Pendidikan Agama dan Budi Pekerti',
  'Ilmu Pengetahuan Alam',
  'Ilmu Pengetahuan Sosial',
  'Bahasa Inggris',
];

export const COMPREHENSIVE_SUBJECTS: string[] = [
  'Pendidikan Agama Islam dan Budi Pekerti',
  'Pendidikan Pancasila',
  'Bahasa Indonesia',
  'Matematika',
  'Ilmu Pengetahuan Alam dan Sosial (IPAS)',
  'Ilmu Pengetahuan Alam (IPA)',
  'Ilmu Pengetahuan Sosial (IPS)',
  'Bahasa Inggris',
  'Pendidikan Jasmani Olahraga dan Kesehatan (PJOK)',
  'Seni Budaya',
  'Prakarya dan Kewirausahaan',
  'Informatika',
  'Pemberdayaan',
  'Keterampilan / Vokasi',
  'Sejarah Indonesia',
  'Geografi',
  'Ekonomi',
  'Sosiologi',
  'Pendidikan Lingkungan dan Budaya Jakarta (PLBJ)',
  'Baca Tulis',
];

export function cleanConceptName(raw?: string): string {
  const s = String(raw || '').trim();
  if (!s) return 'Materi Pembelajaran';
  return s
    .replace(/^(modul|bab|unit|tema)\s*\d*\s*[:.\-]?\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const DUMMY_PATTERNS = [
  'contoh pertanyaan',
  'soal dummy',
  'dummy question',
  'lorem ipsum',
  'pilihan a palsu',
  'test soal',
  'sample question',
  'placeholder',
];

export function isDummyQuestion(q: any): boolean {
  if (!q || typeof q !== 'object') return true;
  const text = String(q.pertanyaan || q.Pertanyaan || '').trim().toLowerCase();
  if (!text || text.length < 4) return true;
  if (q.isDummy === true || q.isSimulation === true) return true;
  return DUMMY_PATTERNS.some((pat) => text.includes(pat));
}

export function isDummyBankSoalPackage(pkg: any): boolean {
  if (!pkg || typeof pkg !== 'object') return true;
  if (pkg.isDummy === true || pkg.isSimulation === true) return true;
  const id = String(pkg.id || pkg.BankSoalID || '').trim().toUpperCase();
  if (id.startsWith('SIM-') || id.startsWith('DUMMY-')) return true;
  const title = `${pkg.topik || ''} ${pkg.temaModul || ''} ${pkg.mapel || pkg.Mapel || ''}`.toLowerCase();
  if (title.includes('dummy') || title.includes('lorem ipsum')) return true;
  return false;
}

export function purgeDummySoalAndPackages(rawPackages?: any[]): {
  cleanedPackages: any[];
  removedCount: number;
} {
  if (Array.isArray(rawPackages)) {
    let removedCount = 0;
    const cleanedPackages: any[] = [];
    for (const pkg of rawPackages) {
      if (isDummyBankSoalPackage(pkg)) {
        removedCount++;
        continue;
      }
      const origSoal = Array.isArray(pkg.soalList) ? pkg.soalList : [];
      const cleanSoal = origSoal.filter((q: any) => !isDummyQuestion(q));
      removedCount += origSoal.length - cleanSoal.length;
      cleanedPackages.push({
        ...pkg,
        soalList: cleanSoal,
        jumlahSoal: cleanSoal.length,
        JumlahSoal: cleanSoal.length,
      });
    }
    return { cleanedPackages, removedCount };
  }

  let removedCount = 0;
  let cleanedPackages: any[] = [];
  const bankKeys = ['cbt_bank_soal', 'cbt_questions', 'BANK_SOAL'];
  for (const key of bankKeys) {
    const raw = db.get<any>(key);
    if (Array.isArray(raw)) {
      const cleaned = raw
        .filter((pkg) => {
          const dummy = isDummyBankSoalPackage(pkg);
          if (dummy) removedCount++;
          return !dummy;
        })
        .map((pkg) => {
          const origSoal = Array.isArray(pkg.soalList) ? pkg.soalList : [];
          const cleanSoal = origSoal.filter((q: any) => !isDummyQuestion(q));
          removedCount += origSoal.length - cleanSoal.length;
          return {
            ...pkg,
            soalList: cleanSoal,
          };
        });
      if (key === 'cbt_bank_soal') cleanedPackages = cleaned;
      db.set(key, cleaned, { skipPush: true });
    }
  }
  const qKeys = ['cbt_exam_questions', 'soal', 'SOAL'];
  for (const key of qKeys) {
    const raw = db.get<any>(key);
    if (Array.isArray(raw)) {
      const cleanQ = raw.filter((q) => !isDummyQuestion(q));
      removedCount += raw.length - cleanQ.length;
      db.set(key, cleanQ, { skipPush: true });
    }
  }
  return { cleanedPackages, removedCount };
}

export function parseBulkQuestions(text: string, defaultBobot: number = 5): SoalPilihanGanda[] {
  const raw = String(text || '').replace(/\r\n/g, '\n').trim();
  if (!raw) return [];

  const blocks = raw.split(/\n(?=\s*(?:\d{1,3}[.)]\s+|SOAL\s*\d+[:.\s]))/i).map((b) => b.trim()).filter(Boolean);
  const results: SoalPilihanGanda[] = [];

  blocks.forEach((block, idx) => {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) return;

    const questionLines: string[] = [];
    const opsi = { a: '', b: '', c: '', d: '', e: '' };
    let kunci = 'a';
    let pembahasan = '';

    for (let i = 0; i < lines.length; i++) {
      let line = lines[i];
      if (i === 0) {
        line = line.replace(/^(?:\d{1,3}[.)]|SOAL\s*\d+[:.]?)\s*/i, '').trim();
      }

      const optMatch = line.match(/^([A-Ea-e])[.)]\s+(.+)$/);
      if (optMatch) {
        const letter = optMatch[1].toLowerCase() as keyof typeof opsi;
        opsi[letter] = optMatch[2].trim();
        continue;
      }

      const keyMatch = line.match(/^(?:Kunci(?:\s+Jawaban)?|Jawaban)\s*[:=\-]\s*([A-Ea-e])\b/i);
      if (keyMatch) {
        kunci = keyMatch[1].toLowerCase();
        continue;
      }

      const explMatch = line.match(/^(?:Pembahasan|Penjelasan|Rasional)\s*[:=\-]\s*(.+)$/i);
      if (explMatch) {
        pembahasan = explMatch[1].trim();
        continue;
      }

      if (!opsi.a && !opsi.b) {
        questionLines.push(line);
      } else if (pembahasan) {
        pembahasan += ' ' + line;
      }
    }

    const pertanyaan = questionLines.join(' ').trim();
    if (!pertanyaan) return;

    results.push({
      id: idx + 1,
      pertanyaan,
      tipe: 'Pilihan Ganda',
      opsi: {
        a: opsi.a || 'Pilihan A',
        b: opsi.b || 'Pilihan B',
        c: opsi.c || 'Pilihan C',
        d: opsi.d || 'Pilihan D',
        ...(opsi.e ? { e: opsi.e } : {}),
      },
      kunci,
      bobot: defaultBobot,
      pembahasan,
    });
  });

  return results;
}

export function createBankSoalPackageFromSilabus(silabusRow: any): BankSoalPackage {
  const mapel = String(silabusRow?.mataPelajaran || silabusRow?.NamaMapel || silabusRow?.mapel || 'Mata Pelajaran').trim();
  const kelas = String(silabusRow?.kelas || silabusRow?.Kelas || '4').trim();
  const topik = String(silabusRow?.topikSubTugas || silabusRow?.temaModul || `Materi ${mapel}`).trim();
  const temaModul = String(silabusRow?.temaModul || topik).trim();
  const kodeSub = String(silabusRow?.kodeSubTugas || silabusRow?.kodePaket || `${mapel.slice(0, 3).toUpperCase()}-${kelas}`).trim();
  const pkgId = `BNK-SIL-${kodeSub.replace(/[^A-Za-z0-9_-]/g, '')}`;
  const jumlahSoal = Number(silabusRow?.jumlahSoal || 20) || 20;
  const nowIso = new Date().toISOString();

  return {
    id: pkgId,
    BankSoalID: pkgId,
    mapel,
    Mapel: mapel,
    kelas,
    Kelas: kelas,
    kurikulum: 'Kurikulum Merdeka',
    Kurikulum: 'Kurikulum Merdeka',
    guru: String(silabusRow?.guru || 'Tim Pengampu Mapel').trim(),
    Guru: String(silabusRow?.guru || 'Tim Pengampu Mapel').trim(),
    jumlahSoal: 0,
    JumlahSoal: 0,
    targetJumlahSoal: jumlahSoal,
    tipeSoal: 'Pilihan Ganda (Auto-Grading)',
    TipeSoal: 'Pilihan Ganda (Auto-Grading)',
    kesulitan: 'Sedang',
    Kesulitan: 'Sedang',
    status: 'Menunggu Input Soal',
    Status: 'Menunggu Input Soal',
    createdAt: nowIso,
    updatedAt: nowIso,
    topik,
    temaModul,
    kodeSubTugas: kodeSub,
    durasi: 45,
    Durasi: 45,
    durasiMenit: 45,
    soalList: [],
  };
}
