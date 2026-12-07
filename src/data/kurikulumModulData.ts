export interface KurikulumModulItem {
  id: string;
  kode: string;
  mataPelajaran: string;
  temaModul: string;
  paket: string;
  kelas?: string;
  semester?: string;
  modulNo: number;
  subBab: string[];
  [key: string]: any;
}

export interface SilabusItemRow {
  id?: string;
  no: number;
  paket?: string;
  kodePaket: string;
  namaModulLengkap?: string;
  kelas: string | number;
  tingkatKelas?: string;
  semester: 'Ganjil' | 'Genap' | string;
  mataPelajaran: string;
  sing: string;
  modul: number;
  temaModul: string;
  subKe: number | string;
  kodeSubTugas: string;
  topikSubTugas: string;
  status: string;
  tenggatWaktuDefault?: string;
  fileUrl?: string;
  FileUrl?: string;
  pdfUrl?: string;
  linkMateri?: string;
  fileName?: string;
  directUrl?: string;
  driveId?: string;
  uploadedAt?: string;
  soalTersedia?: boolean;
  [key: string]: any;
}

function resolvePaketFromClass(rawKelas: string, rawPaket?: string): string {
  if (rawPaket && String(rawPaket).trim()) return String(rawPaket).trim();
  const digits = parseInt(String(rawKelas || '').replace(/\D/g, ''), 10);
  if (digits >= 4 && digits <= 6) return 'Paket A';
  if (digits >= 7 && digits <= 9) return 'Paket B';
  if (digits >= 10 && digits <= 12) return 'Paket C';
  return 'Paket A';
}

export function validateKurikulumModulSchema(rows: any[]): {
  valid: boolean;
  errors: string[];
  validatedData: KurikulumModulItem[];
} {
  if (!Array.isArray(rows)) {
    return { valid: false, errors: ['Data KURIKULUM_MODUL harus berupa array'], validatedData: [] };
  }

  const errors: string[] = [];
  const validatedData: KurikulumModulItem[] = [];

  rows.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') return;
    const kode = String(raw.kode || raw.Kode || raw.KodeModul || raw.ModulID || raw.id || `MOD-${idx + 1}`).trim();
    const mataPelajaran = String(
      raw.mataPelajaran || raw.MataPelajaran || raw.NamaMapel || raw.mapel || raw.Mapel || ''
    ).trim();
    const temaModul = String(
      raw.temaModul || raw.TemaModul || raw.JudulModul || raw.tema || raw.Tema || ''
    ).trim();

    if (!mataPelajaran && !temaModul) {
      errors.push(`Baris ${idx + 1}: MataPelajaran dan TemaModul kosong.`);
      return;
    }

    const kelas = String(raw.kelas || raw.Kelas || raw.tingkat || '4').trim();
    const paket = resolvePaketFromClass(kelas, raw.paket || raw.Paket || raw.Jenjang);
    const modulNo = Number(raw.modulNo || raw.ModulNo || raw.modul || raw.Modul || 1) || 1;

    let subBab: string[] = [];
    const rawSub = raw.subBab || raw.SubBab || raw.MateriPokok || raw.TopikSubTugas;
    if (Array.isArray(rawSub)) {
      subBab = rawSub.map((s) => String(s || '').trim()).filter(Boolean);
    } else if (typeof rawSub === 'string' && rawSub.trim()) {
      try {
        const parsed = JSON.parse(rawSub);
        subBab = Array.isArray(parsed) ? parsed.map(String) : [rawSub.trim()];
      } catch {
        subBab = rawSub.split(/[;\n|]/).map((s) => s.trim()).filter(Boolean);
      }
    }

    validatedData.push({
      ...raw,
      id: String(raw.id || kode),
      kode,
      mataPelajaran: mataPelajaran || 'Mata Pelajaran Umum',
      temaModul: temaModul || `Modul ${modulNo} ${mataPelajaran}`,
      paket,
      kelas,
      semester: String(raw.semester || raw.Semester || 'Ganjil').trim(),
      modulNo,
      subBab,
    });
  });

  return {
    valid: errors.length === 0,
    errors,
    validatedData,
  };
}

export function validateMasterSilabusSchema(rows: any[]): {
  valid: boolean;
  errors: string[];
  validatedData: SilabusItemRow[];
} {
  if (!Array.isArray(rows)) {
    return { valid: false, errors: ['Data MASTER_SILABUS harus berupa array'], validatedData: [] };
  }

  const errors: string[] = [];
  const validatedData: SilabusItemRow[] = [];

  rows.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') return;
    const no = Number(raw.no || raw.No || idx + 1) || idx + 1;
    const mataPelajaran = String(
      raw.mataPelajaran || raw.MataPelajaran || raw.NamaMapel || raw.mapel || raw.Mapel || ''
    ).trim();
    const topikSubTugas = String(
      raw.topikSubTugas || raw.TopikSubTugas || raw.MateriPokok || raw.topik || ''
    ).trim();
    const temaModul = String(raw.temaModul || raw.TemaModul || raw.Tema || '').trim();

    if (!mataPelajaran && !topikSubTugas && !temaModul) {
      errors.push(`Baris ${idx + 1}: Data silabus kosong.`);
      return;
    }

    const kelasRaw = String(raw.kelas || raw.Kelas || raw.TingkatKelas || '4').trim();
    const paket = resolvePaketFromClass(kelasRaw, raw.paket || raw.Paket);
    const semesterRaw = String(raw.semester || raw.Semester || 'Ganjil').trim();
    const semester = /genap|2|ii$/i.test(semesterRaw) ? 'Genap' : 'Ganjil';
    const modul = Number(raw.modul || raw.Modul || 1) || 1;
    const subKe = Number(raw.subKe || raw.SubKe || 1) || 1;
    const sing = String(
      raw.sing || raw.Sing || mataPelajaran.split(/\s+/).map((w) => w[0] || '').join('').toUpperCase().slice(0, 4) || 'MPL'
    ).trim();
    const kodePaket = String(raw.kodePaket || raw.KodePaket || `MOD-${paket.replace(/\s+/g, '')}-${kelasRaw}`).trim();
    const kodeSubTugas = String(
      raw.kodeSubTugas || raw.KodeSubTugas || raw.SilabusID || raw.id || `${sing}-${kelasRaw}-${modul}-${subKe}`
    ).trim();
    const fileUrl = String(raw.fileUrl || raw.FileUrl || raw.pdfUrl || raw.PdfUrl || raw.linkMateri || raw.LinkMateri || '').trim();

    validatedData.push({
      ...raw,
      id: String(raw.id || raw.SilabusID || kodeSubTugas || `SIL-${no}`),
      no,
      paket,
      kodePaket,
      namaModulLengkap: String(raw.namaModulLengkap || raw.NamaModulLengkap || temaModul || topikSubTugas).trim(),
      kelas: kelasRaw,
      tingkatKelas: String(raw.tingkatKelas || raw.TingkatKelas || `Kelas ${kelasRaw}`).trim(),
      semester,
      mataPelajaran: mataPelajaran || 'Mata Pelajaran',
      sing,
      modul,
      temaModul: temaModul || topikSubTugas || `Modul ${modul}`,
      subKe,
      kodeSubTugas,
      topikSubTugas: topikSubTugas || temaModul || `Unit ${subKe}`,
      status: String(raw.status || raw.Status || 'Tersedia').trim(),
      tenggatWaktuDefault: String(raw.tenggatWaktuDefault || raw.TenggatWaktuDefault || '').trim(),
      fileUrl,
      FileUrl: fileUrl,
      pdfUrl: fileUrl,
      fileName: String(raw.fileName || raw.FileName || '').trim(),
      directUrl: String(raw.directUrl || raw.DirectUrl || '').trim(),
      driveId: String(raw.driveId || raw.DriveId || '').trim(),
      uploadedAt: String(raw.uploadedAt || raw.UploadedAt || '').trim(),
    });
  });

  return {
    valid: errors.length === 0,
    errors,
    validatedData,
  };
}
