import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';
import { db } from '../data/db';
import { AuthService } from '../services/authService';
import { getMasterMapelForClass, matchSubjectLoose } from './academicSubjects';
import { getGoogleDriveDirectImageUrl, matchClass } from './utils';
import { getStudentDocValue } from './berkasRules';
import { getRecentLocalCbtResults } from '../services/cbtSubmissionService';

export type KartuUjianJenjang = 'PAKET A' | 'PAKET B' | 'PAKET C';
export type KartuUjianColorKey = 'MERAH' | 'BIRU' | 'ABU-ABU';
export type KartuUjianMapelSource = 'auto' | 'cbt-only' | 'master-only';

export interface KartuUjianTheme {
  key: KartuUjianColorKey;
  label: string;
  primary: string;
  dark: string;
  light: string;
  pale: string;
  tableHeaderBg: string;
  tableHeaderText: string;
  frameRingBg: string;
  lineColor: string;
}

export interface KartuUjianConfig {
  judulKartu: string;
  singkatan: string;
  semester: string;
  tahunAjaran: string;
  namaLembaga: string;
  footerLine1: string;
  footerLine2: string;
  mapelSource: KartuUjianMapelSource;
  includeToken: boolean;
  includeTanggal: boolean;
  autoFillNilaiDanParaf?: boolean;
}

export interface KartuUjianRowData {
  no: number;
  tanggal: string;
  mapel: string;
  token: string;
  nilai: string;
  parafNo: number;
  sudahMengerjakan?: boolean;
  parafLabel?: string;
  waktuSelesai?: string;
}

export interface KartuUjianStudentData {
  id: string;
  nama: string;
  nisn: string;
  nopdkt: string;
  kataSandi: string;
  jenjang: KartuUjianJenjang;
  kelasNum: number;
  kelasLabel: string;
  jenjangKelasLabel: string;
  photoUrl: string;
  theme: KartuUjianTheme;
  rows: KartuUjianRowData[];
  rawStudent: any;
}

export const DEFAULT_KARTU_UJIAN_CONFIG: KartuUjianConfig = {
  judulKartu: 'ASESMEN SUMATIF AKHIR SEMESTER',
  singkatan: 'ASAS',
  semester: 'GANJIL',
  tahunAjaran: '2026/2027',
  namaLembaga: 'ROMBONGAN BELAJAR KARANG TARUNA KECAMATAN TAMBORA',
  footerLine1: 'Pengurus Rombongan Belajar',
  footerLine2: 'Karang Taruna Kecamatan Tambora',
  mapelSource: 'auto',
  includeToken: true,
  includeTanggal: true,
  autoFillNilaiDanParaf: true,
};

const KARTU_THEMES: Record<KartuUjianColorKey, KartuUjianTheme> = {
  MERAH: {
    key: 'MERAH',
    label: 'Merah (Paket A)',
    primary: '#E60000',
    dark: '#B91C1C',
    light: '#FF8E8E',
    pale: '#FEE2E2',
    tableHeaderBg: '#E60000',
    tableHeaderText: '#FFFFFF',
    frameRingBg: '#E60000',
    lineColor: '#DC2626',
  },
  BIRU: {
    key: 'BIRU',
    label: 'Biru (Paket B)',
    primary: '#1D4ED8',
    dark: '#1E3A8A',
    light: '#93C5FD',
    pale: '#DBEAFE',
    tableHeaderBg: '#1D4ED8',
    tableHeaderText: '#FFFFFF',
    frameRingBg: '#1D4ED8',
    lineColor: '#2563EB',
  },
  'ABU-ABU': {
    key: 'ABU-ABU',
    label: 'Abu-Abu (Paket C)',
    primary: '#64748B',
    dark: '#334155',
    light: '#CBD5E1',
    pale: '#E2E8F0',
    tableHeaderBg: '#64748B',
    tableHeaderText: '#FFFFFF',
    frameRingBg: '#64748B',
    lineColor: '#64748B',
  },
};

const DEFAULT_MAPEL_BY_PAKET: Record<KartuUjianJenjang, string[]> = {
  'PAKET A': [
    'Pendidikan Agama dan Budi Pekerti',
    'Pendidikan Pancasila',
    'Bahasa Indonesia',
    'Matematika',
    'Ilmu Pengetahuan Alam dan Sosial (IPAS)',
    'Bahasa Inggris',
    'Pendidikan Jasmani, Olahraga, dan Kesehatan',
    'Seni Budaya dan Prakarya',
    'Informatika / Koding',
    'Muatan Lokal (PLBJ)',
  ],
  'PAKET B': [
    'Pendidikan Agama dan Budi Pekerti',
    'Pendidikan Pancasila',
    'Bahasa Indonesia',
    'Matematika',
    'Ilmu Pengetahuan Alam (IPA)',
    'Ilmu Pengetahuan Sosial (IPS)',
    'Bahasa Inggris',
    'Pendidikan Jasmani, Olahraga, dan Kesehatan',
    'Informatika',
    'Seni Budaya / Prakarya',
    'Muatan Lokal',
  ],
  'PAKET C': [
    'Pendidikan Agama dan Budi Pekerti',
    'Pendidikan Pancasila',
    'Bahasa Indonesia',
    'Matematika',
    'Bahasa Inggris',
    'Sejarah',
    'Ilmu Pengetahuan Alam (Fisika/Kimia/Biologi)',
    'Ilmu Pengetahuan Sosial (Ekonomi/Sosiologi/Geografi)',
    'Pendidikan Jasmani, Olahraga, dan Kesehatan',
    'Informatika',
    'Seni Budaya / Prakarya & Kewirausahaan',
    'Muatan Lokal',
  ],
};

function cleanSpreadsheetString(val: any): string {
  return String(val ?? '').replace(/^'+/, '').trim();
}

export function resolveStudentJenjangAndKelas(student: any): {
  jenjang: KartuUjianJenjang;
  kelasNum: number;
  kelasLabel: string;
  jenjangKelasLabel: string;
  theme: KartuUjianTheme;
} {
  const rawKelas = cleanSpreadsheetString(
    student?.class ??
      student?.kelas ??
      student?.KelasSaatini ??
      student?.KelasSaatIni ??
      student?.['Kelas Saat ini'] ??
      student?.Kelas ??
      student?.rombel ??
      ''
  );
  const rawJenjang = cleanSpreadsheetString(
    student?.jenjang ?? student?.Jenjang ?? student?.paket ?? student?.Paket ?? ''
  ).toUpperCase();

  const digitMatch = rawKelas.match(/\d+/);
  const kelasNum = digitMatch ? parseInt(digitMatch[0], 10) : 0;

  let jenjang: KartuUjianJenjang = 'PAKET A';
  if (
    rawJenjang.includes('PAKET C') ||
    rawJenjang === 'C' ||
    rawJenjang.includes('SMA') ||
    rawJenjang.includes('SMK') ||
    (kelasNum >= 10 && kelasNum <= 12)
  ) {
    jenjang = 'PAKET C';
  } else if (
    rawJenjang.includes('PAKET B') ||
    rawJenjang === 'B' ||
    rawJenjang.includes('SMP') ||
    (kelasNum >= 7 && kelasNum <= 9)
  ) {
    jenjang = 'PAKET B';
  } else if (
    rawJenjang.includes('PAKET A') ||
    rawJenjang === 'A' ||
    rawJenjang.includes('SD') ||
    (kelasNum >= 1 && kelasNum <= 6)
  ) {
    jenjang = 'PAKET A';
  }

  let themeKey: KartuUjianColorKey = 'MERAH';
  if (jenjang === 'PAKET A' && (kelasNum === 4 || kelasNum === 5 || kelasNum === 6 || kelasNum === 0)) {
    themeKey = 'MERAH';
  } else if (jenjang === 'PAKET B' && (kelasNum === 7 || kelasNum === 8 || kelasNum === 9 || kelasNum === 0)) {
    themeKey = 'BIRU';
  } else if (jenjang === 'PAKET C' && (kelasNum === 10 || kelasNum === 11 || kelasNum === 12 || kelasNum === 0)) {
    themeKey = 'ABU-ABU';
  } else if (kelasNum >= 10) {
    jenjang = 'PAKET C';
    themeKey = 'ABU-ABU';
  } else if (kelasNum >= 7) {
    jenjang = 'PAKET B';
    themeKey = 'BIRU';
  } else {
    jenjang = 'PAKET A';
    themeKey = 'MERAH';
  }

  const kelasLabel = kelasNum > 0 ? `Kelas ${kelasNum}` : rawKelas ? `Kelas ${rawKelas}` : 'Kelas -';
  const jenjangKelasLabel = `${jenjang} / ${kelasLabel}`;

  return {
    jenjang,
    kelasNum,
    kelasLabel,
    jenjangKelasLabel,
    theme: KARTU_THEMES[themeKey],
  };
}

export function resolveStudentPhotoRawUrl(student: any): string {
  if (!student) return '';
  const candidate =
    getStudentDocValue(student, 'fotoUrl') ||
    student.fotoUrl ||
    student.pasFoto ||
    student.PasFoto ||
    student['File Photo'] ||
    student.filePhoto ||
    student.FilePhoto ||
    student.foto ||
    student.Foto ||
    student.photo ||
    student.Photo ||
    student.linkFoto ||
    student.LinkFoto ||
    student.avatar ||
    '';
  if (!candidate || typeof candidate !== 'string') return '';
  return getGoogleDriveDirectImageUrl(candidate.trim());
}

export function resolveStudentKataSandi(student: any, usersPool: any[]): string {
  const direct = cleanSpreadsheetString(
    student?.kataSandi ??
      student?.KataSandi ??
      student?.['Kata Sandi'] ??
      student?.password ??
      student?.Password
  );
  if (direct) return direct;

  const sNisn = cleanSpreadsheetString(student?.nisn ?? student?.NISN).toLowerCase();
  const sNisnDigits = sNisn.replace(/\D/g, '').replace(/^0+/, '');
  const sNopdkt = cleanSpreadsheetString(
    student?.nopdkt ?? student?.noPdkt ?? student?.NoPDKT ?? student?.nis ?? student?.NIS
  ).toLowerCase();
  const sNopdktDigits = sNopdkt.replace(/\D/g, '').replace(/^0+/, '');
  const sId = cleanSpreadsheetString(student?.id ?? student?.SiswaID).toLowerCase();
  const sNama = cleanSpreadsheetString(student?.name ?? student?.nama ?? student?.NamaLengkap).toLowerCase();

  if (Array.isArray(usersPool) && usersPool.length > 0) {
    const matched = usersPool.find((u) => {
      if (!u) return false;
      const uName = cleanSpreadsheetString(u.username ?? u.Username).toLowerCase();
      const uNip = cleanSpreadsheetString(u.nipNisn ?? u.NIP_NISN ?? u.nisn ?? u.NISN ?? u.nopdkt).toLowerCase();
      const uNipDigits = uNip.replace(/\D/g, '').replace(/^0+/, '');
      const uNameDigits = uName.replace(/\D/g, '').replace(/^0+/, '');
      const uUid = cleanSpreadsheetString(u.userId ?? u.UserID ?? u.id).toLowerCase();
      const uNama = cleanSpreadsheetString(u.nama ?? u.Nama ?? u.name).toLowerCase();

      if (sId && (uUid === sId || uUid === `usr_${sId}`)) return true;
      if (sNisn && (uName === sNisn || uNip === sNisn)) return true;
      if (sNisnDigits && sNisnDigits.length >= 6 && (uNipDigits === sNisnDigits || uNameDigits === sNisnDigits)) return true;
      if (sNopdkt && (uName === sNopdkt || uNip === sNopdkt)) return true;
      if (sNopdktDigits && (uNipDigits === sNopdktDigits || uNameDigits === sNopdktDigits)) return true;
      if (sNama && sNama.length >= 4 && uNama === sNama) return true;
      return false;
    });

    const foundPass = cleanSpreadsheetString(
      matched?.password ?? matched?.Password ?? matched?.raw?.Password ?? matched?.raw?.password
    );
    if (foundPass) return foundPass;
  }

  // Fallback pola kata sandi siswa Rombel KTCT (namadepan + digit nopdkt)
  const rawName = cleanSpreadsheetString(student?.name ?? student?.nama ?? student?.NamaLengkap);
  const firstName = rawName.split(/\s+/)[0]?.toLowerCase().replace(/[^a-z0-9]/g, '') || '';
  const pdktDigits = cleanSpreadsheetString(
    student?.nopdkt ?? student?.noPdkt ?? student?.NoPDKT ?? student?.nis ?? ''
  )
    .replace(/^pdkt-?/i, '')
    .replace(/\D/g, '');
  if (firstName && pdktDigits) {
    return `${firstName}${pdktDigits}`;
  }
  return sNisn || sNopdkt || '-';
}

function formatTanggalJadwalShort(raw: any): string {
  const s = cleanSpreadsheetString(raw);
  if (!s || s === '-' || s === 'undefined' || s === 'null') return '';
  const ymd = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (ymd) {
    return `${ymd[3].padStart(2, '0')}/${ymd[2].padStart(2, '0')}/${ymd[1]}`;
  }
  return s;
}

function cleanTokenDisplay(raw: any): string {
  const s = cleanSpreadsheetString(raw);
  if (!s || s === '-' || s === 'undefined' || s === 'null') return '';
  return s.toUpperCase();
}

function getManualSubjectArrayFromStudent(student: any): string[] {
  const raw =
    student?.['Daftar Mata Pelajaran'] ??
    student?.daftarMataPelajaran ??
    student?.mataPelajaranList ??
    student?.mapelList;
  if (Array.isArray(raw)) {
    return raw.map((v) => String(v || '').trim()).filter(Boolean);
  }
  if (typeof raw === 'string' && raw.trim()) {
    return raw
      .split(/[\n;]+/)
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return [];
}

function to3DigitPad(val: any): string {
  const digits = String(val || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.length <= 3 ? digits.padStart(3, '0') : digits;
}

function normalizeWordText(str: any): string {
  return String(str || '')
    .toLowerCase()
    .replace(/[\.,\-_'"\/\\()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function expandExamIdVariants(val: any): string[] {
  const s = String(val || '').trim().toLowerCase();
  if (!s || s === '-') return [];
  const arr = [s];
  if (s.startsWith('jdw-')) arr.push(s.replace(/^jdw-/, 'ses-'));
  if (s.startsWith('ses-')) arr.push(s.replace(/^ses-/, 'jdw-'));
  return arr;
}

function normalizeExamSubjectLabel(val: any): string {
  return String(val || '')
    .trim()
    .toLowerCase()
    .replace(/^(ujian\s+cbt|ujian|asesmen|sumatif|asas|sts|pas|pts)\s+/i, '')
    .replace(/\s+/g, ' ');
}

function isFinishedCbtStatus(statusVal: any): boolean {
  const st = String(statusVal || '').trim().toUpperCase();
  if (!st) return true; // HASIL_UJIAN rows without explicit status are completed submissions
  if (
    st.includes('IN PROGRESS') ||
    st.includes('SEDANG') ||
    st.includes('BELUM') ||
    st.includes('RESET') ||
    st.includes('UNLOCK') ||
    st.includes('DRAFT') ||
    st.includes('MULAI')
  ) {
    return false;
  }
  return true;
}

function doesCbtRowBelongToStudent(row: any, student: any): boolean {
  if (!row || !student) return false;

  const sNopdkt = cleanSpreadsheetString(
    student?.nopdkt ?? student?.noPdkt ?? student?.NoPDKT ?? student?.nis ?? student?.NIS ?? ''
  );
  const sNopdktDigits = sNopdkt.replace(/\D/g, '');
  const sNopdkt3 = to3DigitPad(sNopdktDigits);

  const sNisn = cleanSpreadsheetString(student?.nisn ?? student?.NISN ?? '').replace(/\D/g, '');
  const sNisnNoZero = sNisn.replace(/^0+/, '');

  const sId = cleanSpreadsheetString(student?.id ?? student?.SiswaID ?? student?.userID ?? '')
    .replace(/^SIS_/i, '')
    .toLowerCase();
  const sIdDigits = sId.replace(/\D/g, '');
  const sId3 = to3DigitPad(sIdDigits);

  const sClassDigits = cleanSpreadsheetString(
    student?.class ?? student?.kelas ?? student?.rombel ?? student?.KelasSaatini ?? ''
  ).replace(/\D/g, '');

  const rNopdkt = cleanSpreadsheetString(
    row?.NoPDKT ?? row?.nopdkt ?? row?.noPdkt ?? row?.NoPdkt ?? row?.['Kode PDKT'] ?? row?.NoPendaftaran ?? ''
  );
  const rNopdktDigits = rNopdkt.replace(/\D/g, '');
  const rNopdkt3 = to3DigitPad(rNopdktDigits);

  const rSiswaId = cleanSpreadsheetString(
    row?.SiswaID ?? row?.siswaId ?? row?.studentId ?? row?.idSiswa ?? row?.userID ?? row?.UserID ?? row?.userId ?? ''
  )
    .replace(/^SIS_/i, '')
    .toLowerCase();
  const rSiswaIdDigits = rSiswaId.replace(/\D/g, '');
  const rSiswaId3 = to3DigitPad(rSiswaIdDigits);
  const rSiswaIdNoZero = rSiswaIdDigits.replace(/^0+/, '');

  const rNisn = cleanSpreadsheetString(row?.nisn ?? row?.NISN ?? '').replace(/\D/g, '');
  const rNisnNoZero = rNisn.replace(/^0+/, '');

  const rClassDigits = cleanSpreadsheetString(
    row?.Kelas ?? row?.kelas ?? row?.NamaKelas ?? row?.rombel ?? row?.class ?? ''
  ).replace(/\D/g, '');

  // Conflict checks
  if (sNisn.length >= 6 && rNisn.length >= 6 && sNisn !== rNisn && sNisnNoZero !== rNisnNoZero) {
    return false;
  }
  if (sNopdktDigits && rNopdktDigits && sNopdktDigits !== rNopdktDigits && sNopdkt3 !== rNopdkt3) {
    return false;
  }

  // Positive identifier matches
  if (sNisn.length >= 6 && rNisn.length >= 6 && (sNisn === rNisn || sNisnNoZero === rNisnNoZero)) {
    return true;
  }
  if (sNopdktDigits && rNopdktDigits && (sNopdktDigits === rNopdktDigits || (sNopdkt3 && sNopdkt3 === rNopdkt3))) {
    return true;
  }
  if (rSiswaId) {
    if (rSiswaId === sId || (sNopdkt && rSiswaId === sNopdkt.toLowerCase())) return true;
    if (sIdDigits && rSiswaIdDigits && (rSiswaIdDigits === sIdDigits || (rSiswaId3 && rSiswaId3 === sId3))) return true;
    if (sNisn.length >= 6 && rSiswaIdNoZero && rSiswaIdNoZero === sNisnNoZero) return true;
    if (sNopdktDigits && rSiswaIdDigits && (rSiswaIdDigits === sNopdktDigits || (rSiswaId3 && rSiswaId3 === sNopdkt3))) {
      return true;
    }
  }

  if (sClassDigits && rClassDigits && sClassDigits !== rClassDigits) {
    return false;
  }

  const rName = normalizeWordText(row?.NamaSiswa ?? row?.namaSiswa ?? row?.nama ?? row?.name ?? '');
  const sName = normalizeWordText(student?.name ?? student?.nama ?? student?.NamaLengkap ?? student?.['Nama Lengkap'] ?? '');
  if (rName && sName && rName.length >= 3 && rName === sName) {
    return true;
  }

  return false;
}

function collectCbtResultsPool(explicitHasilList?: any[]): any[] {
  const fromQueue: any[] = [];
  if (typeof window !== 'undefined') {
    try {
      const rawQ = localStorage.getItem('sista_offline_submit_queue_v1');
      if (rawQ) {
        const parsedQ = JSON.parse(rawQ);
        if (Array.isArray(parsedQ)) {
          parsedQ.forEach((q: any) => {
            if (q?.mode === 'cbt' && q?.payload) {
              fromQueue.push({
                ...q.payload,
                HasilUjianID: q.payload.HasilUjianID || q.payload.idHasil || q.queueId,
                UjianID: q.payload.UjianID || q.payload.idUjian || q.payload.ujianId || q.payload.idJadwal,
                WaktuSelesai: q.payload.waktuSelesai || q.queuedAt,
                isOfflineQueued: true,
              });
            }
          });
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  const recentLocal = getRecentLocalCbtResults();
  const fromHasil = (db.get('HASIL_UJIAN') as any[]) || [];
  const fromHasilLower = (db.get('hasil_ujian') as any[]) || [];
  const fromExamRes = (db.get('cbt_exam_results') as any[]) || [];
  const fromCbtRes = (db.get('cbt_results') as any[]) || [];
  const fromCbtHasilSiswa = (db.get('cbt_hasil_siswa') as any[]) || [];

  const fromExamLogs = [
    ...((db.get('exam_logs') as any[]) || []),
    ...((db.get('cbt_proktor_logs') as any[]) || []),
    ...((db.get('LOG_UJIAN') as any[]) || []),
  ]
    .filter((l) => String(l?.Status || l?.status || '').trim().toUpperCase() === 'SELESAI')
    .map((l) => ({
      ...l,
      UjianID: l.UjianID || l.ujianId || l.examID || l.examId,
      Mapel: l.Mapel || l.mapel || l.subject,
      Status: 'SELESAI',
      WaktuSelesai: l.Waktu || l.waktu || l.submitTime || '',
      fromCompletionLog: true,
    }));

  const fromLiveMonitor = ((db.get('cbt_live_monitoring') as any[]) || [])
    .filter((p) => p && p.status === 'Selesai' && !p.isUnlockedByProctor)
    .map((p) => ({
      SiswaID: p.studentId,
      NISN: p.nisn,
      NamaSiswa: p.name,
      Kelas: p.class,
      UjianID: p.examId,
      Mapel: p.mapel || p.subject,
      Status: 'Selesai',
      Nilai: p.score ?? p.nilai,
      WaktuSelesai: p.lastHeartbeat || '',
      fromCompletionLog: p.score === undefined && p.nilai === undefined,
    }));

  const combined = [
    ...(Array.isArray(explicitHasilList) ? explicitHasilList : []),
    ...recentLocal,
    ...fromQueue,
    ...fromHasil,
    ...fromHasilLower,
    ...fromExamRes,
    ...fromCbtRes,
    ...fromCbtHasilSiswa,
    ...fromExamLogs,
    ...fromLiveMonitor,
  ];

  return combined.filter((h) => {
    if (!h) return false;
    const uId = String(h.examId || h.examID || h.UjianID || h.idUjian || h.id || '');
    const idH = String(h.HasilUjianID || h.id || h.idHasil || h.responseID || '');
    const jName = String(h.examName || h.NamaUjian || h.namaUjian || h.mapel || '').toLowerCase();
    if (
      h.isTugas ||
      h.isPenugasan ||
      h.type === 'PENUGASAN' ||
      uId.startsWith('TGS') ||
      idH.includes('TGS') ||
      idH.includes('SUB-') ||
      jName.startsWith('tugas ')
    ) {
      return false;
    }
    return isFinishedCbtStatus(h.Status ?? h.status ?? h.responseStatus);
  });
}

function extractNumericNilaiFromResult(h: any): number | null {
  if (!h || h.fromCompletionLog) {
    const logScore = h?.score ?? h?.Nilai ?? h?.nilai ?? h?.nilaiAkhir;
    if (logScore === undefined || logScore === null || logScore === '') return null;
    const num = Number(logScore);
    return Number.isFinite(num) ? num : null;
  }
  const candidates = [
    h.NilaiAkhir,
    h.nilaiAkhir,
    h.Nilai,
    h.nilai,
    h.score,
    h.totalScore,
    h.finalScore,
    h.NilaiMentah,
    h.nilaiMentah,
  ];
  for (const c of candidates) {
    if (c === undefined || c === null || c === '') continue;
    const parsed = Number(c);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function formatNilaiCardDisplay(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return '';
  if (Number.isInteger(val)) return String(val);
  return String(Math.round(val * 10) / 10);
}

function findMatchingResultForRow(
  studentResults: any[],
  mapelName: string,
  matchedExam?: any
): { nilai: string; sudahMengerjakan: boolean; parafLabel: string; waktuSelesai?: string } | null {
  if (!studentResults || studentResults.length === 0) return null;

  const examIdCandidates = new Set<string>(
    matchedExam
      ? [
          ...expandExamIdVariants(matchedExam.id),
          ...expandExamIdVariants(matchedExam.ujianId),
          ...expandExamIdVariants(matchedExam.UjianID),
          ...expandExamIdVariants(matchedExam.examID),
          ...expandExamIdVariants(matchedExam.idJadwal),
          ...expandExamIdVariants(matchedExam.IdJadwal),
          ...expandExamIdVariants(matchedExam.bankSoalId),
          ...expandExamIdVariants(matchedExam.BankSoalID),
        ]
      : []
  );

  const pickBest = (matches: any[]) => {
    if (matches.length === 0) return null;
    // Prioritaskan entri yang sudah memiliki nilai numerik nyata daripada sekadar log selesai
    const scored = matches.filter((m) => extractNumericNilaiFromResult(m) !== null);
    const chosen = scored.length > 0 ? scored[0] : matches[0];
    const numericScore = extractNumericNilaiFromResult(chosen);
    return {
      nilai: formatNilaiCardDisplay(numericScore),
      sudahMengerjakan: true,
      parafLabel: 'CBT ✓',
      waktuSelesai: String(
        chosen.WaktuSelesai || chosen.waktuSelesai || chosen.submitTime || chosen.submittedAt || chosen.Waktu || ''
      ).trim(),
    };
  };

  if (examIdCandidates.size > 0) {
    const byId = studentResults.filter((h) => {
      const hIds = [
        ...expandExamIdVariants(h.examId),
        ...expandExamIdVariants(h.examID),
        ...expandExamIdVariants(h.UjianID),
        ...expandExamIdVariants(h.idUjian),
        ...expandExamIdVariants(h.ujianId),
        ...expandExamIdVariants(h.IdJadwal),
        ...expandExamIdVariants(h.idJadwal),
        ...expandExamIdVariants(h.BankSoalID),
        ...expandExamIdVariants(h.bankSoalId),
      ];
      return hIds.some((hid) => examIdCandidates.has(hid));
    });
    if (byId.length > 0) return pickBest(byId);
  }

  const normTarget = normalizeExamSubjectLabel(mapelName);
  const bySubject = studentResults.filter((h) => {
    const candidates = [h.Mapel, h.mapel, h.subject, h.NamaUjian, h.namaUjian, h.examName, h.nama]
      .map((x) => String(x || '').trim())
      .filter(Boolean);
    return candidates.some((cand) => {
      if (matchSubjectLoose(mapelName, cand)) return true;
      const normCand = normalizeExamSubjectLabel(cand);
      return Boolean(normTarget && normCand && normCand === normTarget);
    });
  });

  if (bySubject.length > 0) return pickBest(bySubject);
  return null;
}

export function buildKartuUjianRowsForStudent(
  student: any,
  jenjang: KartuUjianJenjang,
  kelasNum: number,
  ujianList: any[],
  config: KartuUjianConfig,
  hasilUjianList?: any[]
): KartuUjianRowData[] {
  const classToken = kelasNum > 0 ? String(kelasNum) : cleanSpreadsheetString(student?.class || student?.kelas || '');
  const shouldAutoFill = config.autoFillNilaiDanParaf !== false;

  // 1. Jadwal CBT aktif yang cocok dengan kelas/jenjang siswa
  const matchingExams = (Array.isArray(ujianList) ? ujianList : []).filter((u: any) => {
    if (!u) return false;
    const uStatus = String(u.status || u.Status || '').trim().toUpperCase();
    if (uStatus === 'DRAFT') return false;
    const uKelas = cleanSpreadsheetString(u.kelas || u.Kelas || u.tingkatKelas || '');
    if (!uKelas || uKelas.toLowerCase().includes('semua')) return true;
    return matchClass(classToken, uKelas);
  });

  // Lookup hasil ujian siswa yang sudah selesai (untuk mengisi Nilai & Paraf di sisi belakang)
  const studentCompletedResults = shouldAutoFill
    ? collectCbtResultsPool(hasilUjianList).filter((h) => doesCbtRowBelongToStudent(h, student))
    : [];

  // Lookup token history fallback
  const tokenHistory = (db.get('cbt_token_history') as any[]) || [];

  const getExamTanggal = (u: any): string => {
    if (!config.includeTanggal) return '';
    return formatTanggalJadwalShort(u?.tanggal || u?.Tanggal || u?.tglDisplay || u?.tgl || '');
  };

  const getExamToken = (u: any): string => {
    if (!config.includeToken) return '';
    let tok = cleanTokenDisplay(u?.token || u?.Token || u?.TokenUjian || u?.tokenUjian || '');
    if (!tok && Array.isArray(tokenHistory)) {
      const uId = cleanSpreadsheetString(u?.id || u?.UjianID);
      const uMapel = cleanSpreadsheetString(u?.mapel || u?.Mapel);
      const foundTok = tokenHistory.find(
        (t: any) =>
          (uId && cleanSpreadsheetString(t?.sesiId) === uId) ||
          (uMapel && matchSubjectLoose(uMapel, String(t?.mapel || '')) && matchClass(classToken, String(t?.kelas || '')))
      );
      if (foundTok) tok = cleanTokenDisplay(foundTok.token || foundTok.Token);
    }
    return tok;
  };

  const rows: KartuUjianRowData[] = [];
  const pushUniqueRow = (mapelName: string, tanggal: string, token: string, matchedExam?: any) => {
    const cleanName = String(mapelName || '').trim();
    if (!cleanName) return;

    const completion = shouldAutoFill
      ? findMatchingResultForRow(studentCompletedResults, cleanName, matchedExam)
      : null;

    const exists = rows.find((r) => matchSubjectLoose(r.mapel, cleanName) || r.mapel.toLowerCase() === cleanName.toLowerCase());
    if (exists) {
      if (!exists.tanggal && tanggal) exists.tanggal = tanggal;
      if (!exists.token && token) exists.token = token;
      if (completion) {
        if (!exists.nilai && completion.nilai) exists.nilai = completion.nilai;
        if (!exists.sudahMengerjakan && completion.sudahMengerjakan) {
          exists.sudahMengerjakan = true;
          exists.parafLabel = completion.parafLabel;
          exists.waktuSelesai = completion.waktuSelesai;
        }
      }
      return;
    }
    const idx = rows.length + 1;
    rows.push({
      no: idx,
      tanggal: config.includeTanggal ? tanggal : '',
      mapel: cleanName,
      token: config.includeToken ? token : '',
      nilai: completion ? completion.nilai : '',
      parafNo: idx,
      sudahMengerjakan: completion?.sudahMengerjakan || false,
      parafLabel: completion?.parafLabel,
      waktuSelesai: completion?.waktuSelesai,
    });
  };

  // Jika baris spreadsheet siswa secara eksplisit menyimpan [Daftar Mata Pelajaran]
  const studentExplicitMapels = getManualSubjectArrayFromStudent(student);
  if (studentExplicitMapels.length > 0 && config.mapelSource !== 'cbt-only') {
    studentExplicitMapels.forEach((mName) => {
      const matchedExam = matchingExams.find((u) => matchSubjectLoose(mName, String(u.mapel || u.Mapel || '')));
      pushUniqueRow(
        mName,
        matchedExam ? getExamTanggal(matchedExam) : '',
        matchedExam ? getExamToken(matchedExam) : '',
        matchedExam
      );
    });
    return rows;
  }

  if (config.mapelSource === 'cbt-only') {
    matchingExams.forEach((u) => {
      pushUniqueRow(
        String(u.mapel || u.Mapel || u.namaUjian || u.NamaUjian || 'Mata Pelajaran'),
        getExamTanggal(u),
        getExamToken(u),
        u
      );
    });
    return rows;
  }

  if (config.mapelSource === 'master-only' || config.mapelSource === 'auto') {
    if (config.mapelSource === 'auto') {
      // Mulai dengan jadwal CBT aktif agar tanggal & token langsung muncul berurutan
      matchingExams.forEach((u) => {
        pushUniqueRow(
          String(u.mapel || u.Mapel || u.namaUjian || 'Mata Pelajaran'),
          getExamTanggal(u),
          getExamToken(u),
          u
        );
      });
    }

    // Lengkapi dengan Master Mata Pelajaran kelas/jenjang dari Spreadsheet MAPEL / Silabus
    const masterMapelList = getMasterMapelForClass(classToken);
    if (masterMapelList.length > 0) {
      masterMapelList.forEach((m) => {
        const mName = String(m.nama || m.namaMapel || '').trim();
        if (!mName) return;
        const matchedExam = matchingExams.find((u) => matchSubjectLoose(mName, String(u.mapel || u.Mapel || '')));
        pushUniqueRow(
          mName,
          matchedExam ? getExamTanggal(matchedExam) : '',
          matchedExam ? getExamToken(matchedExam) : '',
          matchedExam
        );
      });
    } else if (rows.length === 0) {
      // Fallback kurikulum resmi Paket A / B / C bila Sheet MAPEL & jadwal belum terisi
      DEFAULT_MAPEL_BY_PAKET[jenjang].forEach((mName) => {
        const matchedExam = matchingExams.find((u) => matchSubjectLoose(mName, String(u.mapel || u.Mapel || '')));
        pushUniqueRow(
          mName,
          matchedExam ? getExamTanggal(matchedExam) : '',
          matchedExam ? getExamToken(matchedExam) : '',
          matchedExam
        );
      });
    }
  }

  return rows;
}

export function buildKartuUjianStudentData(
  student: any,
  ujianList: any[],
  usersPool?: any[],
  config: KartuUjianConfig = DEFAULT_KARTU_UJIAN_CONFIG,
  hasilUjianList?: any[]
): KartuUjianStudentData {
  const users = Array.isArray(usersPool) && usersPool.length > 0 ? usersPool : AuthService.getLoadedUsers();
  const { jenjang, kelasNum, kelasLabel, jenjangKelasLabel, theme } = resolveStudentJenjangAndKelas(student);

  const nama = cleanSpreadsheetString(
    student?.name ?? student?.nama ?? student?.NamaLengkap ?? student?.['Nama Lengkap'] ?? 'Siswa'
  );
  const nisn =
    cleanSpreadsheetString(student?.nisn ?? student?.NISN ?? '') ||
    cleanSpreadsheetString(student?.nopdkt ?? student?.nis ?? '') ||
    '-';
  const nopdkt =
    cleanSpreadsheetString(
      student?.nopdkt ?? student?.noPdkt ?? student?.NoPDKT ?? student?.['NO PDKT'] ?? student?.nis ?? student?.NIS
    ) || '-';
  const kataSandi = resolveStudentKataSandi(student, users);
  const photoUrl = resolveStudentPhotoRawUrl(student);
  const rows = buildKartuUjianRowsForStudent(student, jenjang, kelasNum, ujianList, config, hasilUjianList);

  return {
    id: cleanSpreadsheetString(student?.id || nopdkt || nisn || nama),
    nama,
    nisn,
    nopdkt,
    kataSandi,
    jenjang,
    kelasNum,
    kelasLabel,
    jenjangKelasLabel,
    photoUrl,
    theme,
    rows,
    rawStudent: student,
  };
}

export function formatKartuUjianFilename(
  data: Pick<KartuUjianStudentData, 'nama' | 'nisn'>,
  ext: 'pdf' | 'jpg' = 'pdf'
): string {
  const safeName = String(data.nama || 'Siswa')
    .trim()
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '_');
  const safeNisn = String(data.nisn || '0')
    .trim()
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '_');
  return `${safeName}_${safeNisn}_Kartu_Ujian.${ext}`;
}

// =========================================================================
// SAFE IMAGE PRELOADER (Menghindari CORS Tainting Google Drive di Canvas)
// =========================================================================
const imageDataUrlMemoryCache = new Map<string, string>();

export async function preloadImageAsDataUrl(rawUrl?: string): Promise<string> {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:image/')) return trimmed;

  const cached = imageDataUrlMemoryCache.get(trimmed);
  if (cached !== undefined) return cached;

  const fetchAsDataUrl = async (targetUrl: string): Promise<string> => {
    const res = await fetch(targetUrl);
    if (!res.ok) return '';
    const blob = await res.blob();
    if (!blob.type.startsWith('image/')) return '';
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(blob);
    });
  };

  try {
    let result = '';
    if (trimmed.startsWith('/')) {
      result = await fetchAsDataUrl(trimmed);
    } else if (trimmed.startsWith('https://')) {
      // Gunakan proxy server internal untuk Google Drive / Googleusercontent agar bebas CORS
      const proxyUrl = `/api/proxy-image?url=${encodeURIComponent(trimmed)}`;
      result = await fetchAsDataUrl(proxyUrl);
      if (!result) {
        result = await fetchAsDataUrl(trimmed);
      }
    }
    imageDataUrlMemoryCache.set(trimmed, result);
    return result;
  } catch {
    imageDataUrlMemoryCache.set(trimmed, '');
    return '';
  }
}

export async function captureCardElementToCanvas(el: HTMLElement, scale: number = 2.5): Promise<HTMLCanvasElement> {
  return await html2canvas(el, {
    scale,
    useCORS: true,
    allowTaint: false,
    backgroundColor: '#FFFFFF',
    logging: false,
    width: el.offsetWidth || 1050,
    height: el.offsetHeight || 800,
  });
}

export async function downloadSingleKartuUjianPdf(
  el: HTMLElement,
  data: Pick<KartuUjianStudentData, 'nama' | 'nisn'>
): Promise<void> {
  const canvas = await captureCardElementToCanvas(el, 2.5);
  try {
    const imgData = canvas.toDataURL('image/jpeg', 0.96);
    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: [210, 160],
      compress: true,
    });
    pdf.addImage(imgData, 'JPEG', 0, 0, 210, 160, undefined, 'FAST');
    pdf.save(formatKartuUjianFilename(data, 'pdf'));
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function downloadSingleKartuUjianJpg(
  el: HTMLElement,
  data: Pick<KartuUjianStudentData, 'nama' | 'nisn'>
): Promise<void> {
  const canvas = await captureCardElementToCanvas(el, 2.5);
  try {
    const imgUrl = canvas.toDataURL('image/jpeg', 0.96);
    const a = document.createElement('a');
    a.href = imgUrl;
    a.download = formatKartuUjianFilename(data, 'jpg');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
