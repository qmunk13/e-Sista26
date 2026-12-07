import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import * as XLSX from 'xlsx';
import { DEFAULT_KARAKTER_WEIGHTS } from '../shared/karakterSpec.ts';
import type {
  AppConfig,
  Exam,
  ExamResponse,
  ImageItem,
  KarakterEvaluation,
  KarakterWeightConfig,
  MasterData,
  Question,
  QuestionType,
  ShuffleConfig,
  User,
  UserRole,
  ViolationLog,
} from '../types/sistaku.ts';
import {
  isSupabaseEnvConfigured,
  pullDatabaseFromSupabase,
  scheduleDatabaseSyncToSupabase,
} from './supabase.ts';

export interface DatabaseSchema {
  users: User[];
  exams: Exam[];
  questions: Question[];
  responses: ExamResponse[];
  logs: ViolationLog[];
  images: ImageItem[];
  config: AppConfig;
  masterData: MasterData;
  karakterEvaluations: KarakterEvaluation[];
  karakterWeights: KarakterWeightConfig;
}

export interface RealStudentMetrics {
  nilaiKehadiran?: number;
  nilaiTabungan?: number;
  nilaiKeuangan100?: number;
  nilaiAkademik?: number;
  paket?: string;
  keterangan?: string;
}

export interface PaketSheetStudentSummary {
  paket: 'PAKET A' | 'PAKET B' | 'PAKET C';
  kelas: string;
  nama: string;
  nilaiUjian?: number;
  nilaiKehadiran?: number;
  nilaiTugas?: number;
  nilaiNonAkademik?: number;
  nilaiKeuangan?: number;
  nilaiBerkas?: number;
  rataRata?: number;
  keterangan?: string;
}

const DEFAULT_SHUFFLE: ShuffleConfig = {
  PG: false,
  PG_KOMPLEKS: false,
  BS: false,
  JODOH: false,
  Isian: false,
  Esai: false,
};

const DEFAULT_CONFIG: AppConfig = {
  app_name: 'ASAS GANJIL ROMBEL',
  app_subtitle: 'Ujian Semester Ganjil 2026/2027',
  app_logo: '',
  app_background: '',
  show_exam_result: true,
  school_name: 'PKBM / Satuan Pendidikan Terpadu',
  school_address: 'DKI Jakarta',
  academic_year: '2026/2027',
};

const DEFAULT_MASTER_DATA: MasterData = {
  listKelas: ['IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'],
  listMapel: [
    'Baca Tulis',
    'Bahasa Indonesia',
    'Bahasa Inggris',
    'Ekonomi',
    'Geografi',
    'IPA',
    'IPS',
    'Matematika',
    'PAI',
    'PJOK',
    'PKN',
    'PLBJ',
    'PPKN',
    'Prakarya',
    'Pemberdayaan',
    'Seni Budaya',
    'Sejarah',
    'Sosiologi',
    'TEKNO',
  ],
};

const PRIMARY_DB_PATH = path.resolve(process.cwd(), 'data', 'db.json');
const FALLBACK_DB_PATH = '/tmp/sistaku-db.json';

let cachedDb: DatabaseSchema | null = null;
let saveQueue: Promise<void> = Promise.resolve();
let hasHydratedSupabase = false;

export function hashPassword(password: string): string {
  const plain = String(password ?? '');
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash?: string): boolean {
  const plain = String(password ?? '');
  const stored = String(storedHash ?? '');
  if (!plain || !stored) return false;

  if (stored.startsWith('scrypt$')) {
    const parts = stored.split('$');
    if (parts.length !== 3) return false;
    const [, salt, expectedHex] = parts;
    try {
      const derived = crypto.scryptSync(plain, salt, 64);
      const expected = Buffer.from(expectedHex, 'hex');
      if (derived.length !== expected.length) return false;
      return crypto.timingSafeEqual(derived, expected);
    } catch {
      return false;
    }
  }

  if (stored.startsWith('sha256$')) {
    const parts = stored.split('$');
    if (parts.length !== 3) return false;
    const [, salt, expectedHex] = parts;
    const actualHex = crypto.createHash('sha256').update(`${salt}:${plain}`).digest('hex');
    const a = Buffer.from(actualHex, 'utf8');
    const b = Buffer.from(expectedHex, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  // Fallback for legacy unhashed strings (use timingSafeEqual)
  const a = Buffer.from(plain, 'utf8');
  const b = Buffer.from(stored, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function unescapeXml(str: string): string {
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&amp;/g, '&');
}

function colRefToIndex(ref: string): number {
  const letters = ref.replace(/\d+/g, '').toUpperCase();
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, idx - 1);
}

function excelSerialToIso(val: unknown): string {
  const raw = String(val ?? '').trim();
  if (!raw) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw;
  const num = Number(raw);
  if (Number.isFinite(num) && num > 25569 && num < 80000) {
    const ms = Math.round((num - 25569) * 86400 * 1000);
    const d = new Date(ms);
    if (!Number.isNaN(d.getTime())) {
      return d.toISOString().slice(0, 19);
    }
  }
  return raw;
}

function normalizeCellScalar(val: unknown): string {
  if (val === null || val === undefined) return '';
  const s = String(val).trim();
  // Clean scientific notation IDs like 1.0754938E8
  if (/^\d+(\.\d+)?[eE][+-]?\d+$/.test(s)) {
    const n = Number(s);
    if (Number.isFinite(n) && n < 1e15) {
      return String(Math.round(n));
    }
  }
  if (/^\d+\.0$/.test(s)) {
    return s.slice(0, -2);
  }
  return s;
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (raw === null || raw === undefined || raw === '') return fallback;
  if (typeof raw === 'object') return raw as T;
  const str = String(raw).trim();
  if (!str) return fallback;
  try {
    return JSON.parse(str) as T;
  } catch {
    return fallback;
  }
}

function normalizeStudentNameKey(name: unknown): string {
  return String(name ?? '')
    .toUpperCase()
    .replace(/[.,'"()-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseWorkspaceSharedStrings(): string[] {
  const sharedPath = path.resolve(process.cwd(), 'xl', 'sharedStrings.xml');
  if (!fs.existsSync(sharedPath)) return [];
  const xml = fs.readFileSync(sharedPath, 'utf8');
  const strings: string[] = [];
  const siRegex = /<si>([\s\S]*?)<\/si>/g;
  let match: RegExpExecArray | null;
  while ((match = siRegex.exec(xml)) !== null) {
    const inner = match[1];
    const parts: string[] = [];
    const tRegex = /<t[^>]*>([\s\S]*?)<\/t>/g;
    let tMatch: RegExpExecArray | null;
    while ((tMatch = tRegex.exec(inner)) !== null) {
      parts.push(unescapeXml(tMatch[1]));
    }
    strings.push(parts.join(''));
  }
  return strings;
}

function resolveWorkbookSheetPaths(): Map<string, string> {
  const map = new Map<string, string>();
  const wbPath = path.resolve(process.cwd(), 'xl', 'workbook.xml');
  const relsPath = path.resolve(process.cwd(), 'xl', '_rels', 'workbook.xml.rels');
  if (!fs.existsSync(wbPath) || !fs.existsSync(relsPath)) return map;

  const wbXml = fs.readFileSync(wbPath, 'utf8');
  const relsXml = fs.readFileSync(relsPath, 'utf8');

  const relTargetById = new Map<string, string>();
  for (const m of relsXml.matchAll(/<Relationship[^>]*Id="([^"]+)"[^>]*Target="([^"]+)"[^>]*\/?>/g)) {
    relTargetById.set(m[1], m[2]);
  }
  for (const m of relsXml.matchAll(/<Relationship[^>]*Target="([^"]+)"[^>]*Id="([^"]+)"[^>]*\/?>/g)) {
    if (!relTargetById.has(m[2])) relTargetById.set(m[2], m[1]);
  }

  for (const m of wbXml.matchAll(/<sheet\b([^>]+)\/?>/g)) {
    const attrs = m[1];
    const nameMatch = attrs.match(/name="([^"]+)"/);
    const ridMatch = attrs.match(/r:id="([^"]+)"/);
    if (!nameMatch || !ridMatch) continue;
    const sheetName = unescapeXml(nameMatch[1]);
    const target = relTargetById.get(ridMatch[1]);
    if (target) {
      const normalizedTarget = target.replace(/^\/+/, '').replace(/^xl\//, '');
      const fullPath = path.resolve(process.cwd(), 'xl', normalizedTarget);
      if (fs.existsSync(fullPath)) {
        map.set(sheetName, fullPath);
      }
    }
  }
  return map;
}

function findWorkspaceExcelWorkbookPath(): string | null {
  const preferred = path.resolve(process.cwd(), 'ASAS GANJIL 2026 ok.xlsx');
  if (fs.existsSync(preferred)) return preferred;
  try {
    const entries = fs.readdirSync(process.cwd());
    const match = entries.find((f) => /ASAS.*2026.*\.xlsx$/i.test(f) && !f.startsWith('~$'));
    if (match) return path.resolve(process.cwd(), match);
  } catch {
    // ignore workspace directory read errors
  }
  return null;
}

function ensureDefaultAdminAccount(users: User[]): void {
  const envPass = (process.env.ADMIN_PASSWORD || '').trim();
  const activeAdmin = users.find((u) => u.role === 'Admin' && u.isActive);
  if (!activeAdmin) {
    users.push({
      userID: 'Superadmin',
      nama: 'Administrator Utama',
      role: 'Admin',
      class: '',
      isActive: true,
      passwordHash: hashPassword(envPass || 'admin123'),
      sessionToken: '',
      sessionTokens: [],
    });
  } else if (envPass) {
    activeAdmin.passwordHash = hashPassword(envPass);
  }
}

function readXmlSheetAsMatrix(filePath: string, sharedStrings: string[]): string[][] {
  if (!fs.existsSync(filePath)) return [];
  const xml = fs.readFileSync(filePath, 'utf8');
  const rows: string[][] = [];
  const rowRegex = /<row[^>]*>([\s\S]*?)<\/row>/g;
  let rMatch: RegExpExecArray | null;
  while ((rMatch = rowRegex.exec(xml)) !== null) {
    const rowArr: string[] = [];
    const cellRegex = /<c([^>]*)>([\s\S]*?)<\/c>/g;
    let cMatch: RegExpExecArray | null;
    while ((cMatch = cellRegex.exec(rMatch[1])) !== null) {
      const attrs = cMatch[1];
      const inner = cMatch[2];
      const ref = (attrs.match(/r="([^"]+)"/) || [])[1] || '';
      const type = (attrs.match(/t="([^"]+)"/) || [])[1] || '';
      const vMatch = inner.match(/<v>([\s\S]*?)<\/v>/);
      const isMatch = inner.match(/<is>[\s\S]*?<t[^>]*>([\s\S]*?)<\/t>[\s\S]*?<\/is>/);
      let value = '';
      if (isMatch) {
        value = unescapeXml(isMatch[1]);
      } else if (vMatch) {
        const rawV = unescapeXml(vMatch[1]);
        if (type === 's') {
          const idx = Number(rawV);
          value = Number.isInteger(idx) && idx >= 0 && idx < sharedStrings.length ? sharedStrings[idx] : rawV;
        } else {
          value = rawV;
        }
      }
      const colIdx = ref ? colRefToIndex(ref) : rowArr.length;
      rowArr[colIdx] = value;
    }
    if (rowArr.some((cell) => String(cell ?? '').trim() !== '')) {
      rows.push(rowArr.map((cell) => cell ?? ''));
    }
  }
  return rows;
}

function matrixToObjects(matrix: string[][]): Record<string, string>[] {
  if (matrix.length < 2) return [];
  const headers = matrix[0].map((h) => String(h ?? '').trim());
  const out: Record<string, string>[] = [];
  for (let i = 1; i < matrix.length; i++) {
    const row = matrix[i];
    const obj: Record<string, string> = {};
    let hasValue = false;
    for (let c = 0; c < headers.length; c++) {
      const key = headers[c];
      if (!key) continue;
      const val = String(row[c] ?? '').trim();
      if (val !== '') hasValue = true;
      obj[key] = val;
    }
    if (hasValue) out.push(obj);
  }
  return out;
}

function mapRowsToUsers(rows: Record<string, unknown>[]): User[] {
  const seen = new Set<string>();
  const users: User[] = [];
  for (const r of rows) {
    const userID = normalizeCellScalar(r.UserID ?? r.userID ?? r.user_id ?? '');
    if (!userID) continue;
    const key = userID.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const roleRaw = String(r.Role ?? r.role ?? 'Siswa').trim();
    const role: UserRole =
      roleRaw.toLowerCase() === 'admin'
        ? 'Admin'
        : roleRaw.toLowerCase() === 'guru'
          ? 'Guru'
          : 'Siswa';

    const passRaw = String(r.Password ?? r.password ?? r.passwordHash ?? '').trim();
    const passwordHash =
      passRaw.startsWith('scrypt$') || passRaw.startsWith('sha256$')
        ? passRaw
        : hashPassword(passRaw || (role === 'Admin' ? 'admin123' : '123456'));

    const activeRaw = String(r.IsActive ?? r.isActive ?? r.is_active ?? '1').trim().toLowerCase();
    const isActive = activeRaw !== '0' && activeRaw !== 'false' && activeRaw !== 'non-aktif';

    const genderRaw = String(r.Gender ?? r.gender ?? '').trim().toUpperCase();
    const gender: User['gender'] = genderRaw === 'L' || genderRaw === 'P' ? genderRaw : undefined;

    users.push({
      userID,
      nama: String(r.Nama ?? r.nama ?? userID).trim(),
      role,
      class: normalizeCellScalar(r.Class ?? r.class ?? ''),
      isActive,
      passwordHash,
      examCardCode: role === 'Siswa' ? String(r.examCardCode ?? passRaw ?? '').trim() : undefined,
      sessionToken: '',
      sessionTokens: [],
      gender,
      nisn: normalizeCellScalar(r.NISN ?? r.nisn ?? (role === 'Siswa' && /^\d{8,}$/.test(userID) ? userID : '')),
      phone: normalizeCellScalar(r.Phone ?? r.phone ?? r.WA ?? ''),
    });
  }
  return users;
}

function mapRowsToExams(rows: Record<string, unknown>[]): Exam[] {
  const seen = new Set<string>();
  const exams: Exam[] = [];
  for (const r of rows) {
    const examID = String(r.ExamID ?? r.examID ?? r.exam_id ?? '').trim();
    if (!examID || seen.has(examID)) continue;
    seen.add(examID);

    const statusRaw = String(r.Status ?? r.status ?? 'Non-Aktif').trim();
    const status: Exam['status'] =
      statusRaw === 'Aktif' || statusRaw === 'Selesai' ? statusRaw : 'Non-Aktif';

    const rawShuffle = safeJsonParse<Partial<ShuffleConfig>>(
      r.ShuffleConfig ?? r.shuffleConfig ?? r.shuffle_config,
      {}
    );

    exams.push({
      examID,
      subject: String(r.Subject ?? r.subject ?? r.Mapel ?? r.mapel ?? '').trim(),
      class: normalizeCellScalar(r.Class ?? r.class ?? ''),
      date: excelSerialToIso(r.Date ?? r.date ?? ''),
      endDate: excelSerialToIso(r.EndDate ?? r.endDate ?? r.end_date ?? ''),
      duration: Math.max(1, Number(r.Duration ?? r.duration ?? 60) || 60),
      pin: String(r.PIN ?? r.pin ?? '').trim(),
      status,
      shuffleConfig: {
        ...DEFAULT_SHUFFLE,
        ...(typeof rawShuffle === 'object' && rawShuffle ? rawShuffle : {}),
      },
      mapel: String(r.Mapel ?? r.MAPEL ?? r.mapel ?? r.Subject ?? r.subject ?? '').trim(),
      jenisUjian: String(r.JenisUjian ?? r.jenisUjian ?? r.jenis_ujian ?? '').trim(),
      jamMulai: String(r.JamMulai ?? r.jamMulai ?? r.jam_mulai ?? '').trim(),
      jamSelesai: String(r.JamSelesai ?? r.jamSelesai ?? r.jam_selesai ?? '').trim(),
      kkm: Number(r.KKM ?? r.kkm ?? 75) || 75,
      tahunAjaran: String(r.TahunAjaran ?? r.tahunAjaran ?? r.tahun_ajaran ?? '2026/2027').trim(),
      semester: String(r.Semester ?? r.semester ?? '').trim(),
      jenjang: String(r.Jenjang ?? r.jenjang ?? '').trim(),
      batasPelanggaran: Number(r.BatasPelanggaran ?? r.batasPelanggaran ?? 3) || 3,
    });
  }
  return exams;
}

function mapRowsToQuestions(rows: Record<string, unknown>[]): Question[] {
  const seen = new Set<string>();
  const questions: Question[] = [];
  for (const r of rows) {
    const questionID = String(r.QuestionID ?? r.questionID ?? r.question_id ?? '').trim();
    if (!questionID || seen.has(questionID)) continue;
    seen.add(questionID);

    const rawType = String(r.Type ?? r.type ?? 'PG').trim();
    const type: QuestionType = (
      ['PG', 'PG_KOMPLEKS', 'BS', 'JODOH', 'Isian', 'Esai'].includes(rawType) ? rawType : 'PG'
    ) as QuestionType;

    const optionsParsed = safeJsonParse<Question['options']>(r.Options ?? r.options, []);
    const rawCorrect = r.CorrectAnswer ?? r.correctAnswer ?? r.correct_answer ?? '';
    let correctAnswer: unknown = rawCorrect;
    if (typeof rawCorrect === 'string') {
      const trimmed = rawCorrect.trim();
      if (
        (trimmed.startsWith('[') && trimmed.endsWith(']')) ||
        (trimmed.startsWith('{') && trimmed.endsWith('}'))
      ) {
        correctAnswer = safeJsonParse<unknown>(trimmed, trimmed);
      } else {
        correctAnswer = trimmed;
      }
    }

    const reqRaw = String(r.IsRequired ?? r.isRequired ?? r.is_required ?? '1').trim().toLowerCase();
    const isRequired = reqRaw !== '0' && reqRaw !== 'false';

    questions.push({
      questionID,
      examID: String(r.ExamID ?? r.examID ?? r.exam_id ?? '').trim(),
      type,
      content: String(r.Content ?? r.content ?? ''),
      imageURL: String(r.ImageURL ?? r.imageURL ?? r.image_url ?? '').trim(),
      options: Array.isArray(optionsParsed) ? optionsParsed : [],
      correctAnswer,
      isRequired,
      point: Number(r.Point ?? r.point ?? 1) || 1,
      mapel: String(r.MAPEL ?? r.Mapel ?? r.mapel ?? '').trim(),
    });
  }
  return questions;
}

function mapRowsToResponses(rows: Record<string, unknown>[]): ExamResponse[] {
  const seen = new Set<string>();
  const responses: ExamResponse[] = [];
  for (const r of rows) {
    const responseID = String(r.ResponseID ?? r.responseID ?? r.response_id ?? '').trim();
    const userID = normalizeCellScalar(r.UserID ?? r.userID ?? r.user_id ?? '');
    const examID = String(r.ExamID ?? r.examID ?? r.exam_id ?? '').trim();
    if (!responseID || !userID || !examID || seen.has(responseID)) continue;
    seen.add(responseID);

    const statusRaw = String(r.Status ?? r.status ?? 'Completed').trim();
    const status: ExamResponse['status'] = (
      ['In Progress', 'Completed', 'Selesai', 'Curang'].includes(statusRaw)
        ? statusRaw
        : 'Completed'
    ) as ExamResponse['status'];

    const answersRaw = r.AnswersJSON ?? r.answers ?? '{}';
    const parsedAnswers = safeJsonParse<Record<string, unknown>>(answersRaw, {});

    responses.push({
      responseID,
      userID,
      examID,
      answers: typeof parsedAnswers === 'object' && parsedAnswers ? parsedAnswers : {},
      score: Number(r.Score ?? r.score ?? 0) || 0,
      startTime: excelSerialToIso(r.StartTime ?? r.startTime ?? r.start_time ?? ''),
      submitTime: excelSerialToIso(r.SubmitTime ?? r.submitTime ?? r.submit_time ?? ''),
      status,
      violationCount: Number(r.ViolationCount ?? r.violationCount ?? r.violation_count ?? 0) || 0,
    });
  }
  return responses;
}

function mapRowsToLogs(rows: Record<string, unknown>[]): ViolationLog[] {
  const seen = new Set<string>();
  const logs: ViolationLog[] = [];
  for (const r of rows) {
    const logID = String(r.LogID ?? r.logID ?? r.log_id ?? '').trim();
    if (!logID || seen.has(logID)) continue;
    seen.add(logID);
    logs.push({
      logID,
      userID: normalizeCellScalar(r.UserID ?? r.userID ?? r.user_id ?? ''),
      examID: String(r.ExamID ?? r.examID ?? r.exam_id ?? '').trim(),
      violationCount: Number(r.ViolationCount ?? r.violationCount ?? r.violation_count ?? 1) || 1,
      details: String(r.Details ?? r.details ?? '').trim(),
      timestamp: excelSerialToIso(r.Timestamp ?? r.timestamp ?? ''),
    });
  }
  return logs;
}

function mapRowsToImages(rows: Record<string, unknown>[]): ImageItem[] {
  const seen = new Set<string>();
  const images: ImageItem[] = [];
  for (const r of rows) {
    const imageID = String(r.ImageID ?? r.imageID ?? r.image_id ?? '').trim();
    if (!imageID || seen.has(imageID)) continue;
    seen.add(imageID);
    const directLink = String(r.DirectLink ?? r.directLink ?? r.direct_link ?? '').trim();
    images.push({
      imageID,
      fileName: String(r.FileName ?? r.fileName ?? r.file_name ?? '').trim(),
      directLink,
      preview: String(r.Preview ?? r.preview ?? directLink).trim(),
      folderID: String(r.FolderID ?? r.folderID ?? r.folder_id ?? 'root').trim() || 'root',
      dateAdded: excelSerialToIso(r.DateAdded ?? r.dateAdded ?? r.date_added ?? ''),
    });
  }
  return images;
}

function buildInitialDbFromWorksheets(): DatabaseSchema {
  const sheetPaths = resolveWorkbookSheetPaths();
  if (sheetPaths.size === 0) {
    const workbookPath = findWorkspaceExcelWorkbookPath();
    if (workbookPath) {
      try {
        const wb = XLSX.readFile(workbookPath);
        const parsed = parseWorkbookToDatabase(wb);
        ensureDefaultAdminAccount(parsed.users);
        return parsed;
      } catch (err) {
        console.warn(
          'Failed to parse workspace Excel workbook:',
          err instanceof Error ? err.message : err
        );
      }
    }
  }

  const sharedStrings = parseWorkspaceSharedStrings();

  const readTable = (sheetName: string) => {
    const fp = sheetPaths.get(sheetName);
    if (!fp) return [];
    return matrixToObjects(readXmlSheetAsMatrix(fp, sharedStrings));
  };

  const users = mapRowsToUsers(readTable('Users'));
  const exams = mapRowsToExams(readTable('Exams'));
  const questions = mapRowsToQuestions(readTable('Questions'));
  const responses = mapRowsToResponses(readTable('Responses'));
  const logs = mapRowsToLogs(readTable('Logs'));
  const images = mapRowsToImages(readTable('Gambar'));

  const cfgRows = readTable('Konfigurasi');
  const config: AppConfig = { ...DEFAULT_CONFIG };
  for (const row of cfgRows) {
    const k = String(row.Key ?? row.key ?? '').trim();
    const v = String(row.Value ?? row.value ?? '').trim();
    if (!k) continue;
    if (k === 'app_name') config.app_name = v || config.app_name;
    else if (k === 'app_subtitle') config.app_subtitle = v;
    else if (k === 'app_logo') config.app_logo = v;
    else if (k === 'app_background') config.app_background = v;
    else if (k === 'show_exam_result') config.show_exam_result = v === '1' || v.toLowerCase() === 'true';
    else if (k === 'school_name') config.school_name = v;
    else if (k === 'school_address') config.school_address = v;
    else if (k === 'academic_year') config.academic_year = v;
  }

  const masterRows = readTable('Master_Data');
  const kelasSet = new Set<string>();
  const mapelSet = new Set<string>();
  for (const row of masterRows) {
    const k = String(row.List_Kelas ?? '').trim();
    const m = String(row.List_Mapel ?? '').trim();
    // Ignore pure numeric tally rows (>= 100) from summary columns
    if (k && !/^\d{3,}$/.test(k)) kelasSet.add(k);
    if (m && !/^\d{3,}$/.test(m)) mapelSet.add(m);
  }
  const masterData: MasterData = {
    listKelas: kelasSet.size > 0 ? Array.from(kelasSet) : [...DEFAULT_MASTER_DATA.listKelas],
    listMapel: mapelSet.size > 0 ? Array.from(mapelSet) : [...DEFAULT_MASTER_DATA.listMapel],
  };

  ensureDefaultAdminAccount(users);

  return {
    users,
    exams,
    questions,
    responses,
    logs,
    images,
    config,
    masterData,
    karakterEvaluations: [],
    karakterWeights: { ...DEFAULT_KARAKTER_WEIGHTS },
  };
}

function normalizeLoadedDb(raw: Partial<DatabaseSchema>): DatabaseSchema {
  return {
    users: Array.isArray(raw.users) ? raw.users : [],
    exams: Array.isArray(raw.exams) ? raw.exams : [],
    questions: Array.isArray(raw.questions) ? raw.questions : [],
    responses: Array.isArray(raw.responses) ? raw.responses : [],
    logs: Array.isArray(raw.logs) ? raw.logs : [],
    images: Array.isArray(raw.images) ? raw.images : [],
    config: raw.config ? { ...DEFAULT_CONFIG, ...raw.config } : { ...DEFAULT_CONFIG },
    masterData: raw.masterData
      ? {
          listKelas: Array.isArray(raw.masterData.listKelas)
            ? raw.masterData.listKelas
            : [...DEFAULT_MASTER_DATA.listKelas],
          listMapel: Array.isArray(raw.masterData.listMapel)
            ? raw.masterData.listMapel
            : [...DEFAULT_MASTER_DATA.listMapel],
        }
      : { ...DEFAULT_MASTER_DATA },
    karakterEvaluations: Array.isArray(raw.karakterEvaluations) ? raw.karakterEvaluations : [],
    karakterWeights: raw.karakterWeights
      ? { ...DEFAULT_KARAKTER_WEIGHTS, ...raw.karakterWeights }
      : { ...DEFAULT_KARAKTER_WEIGHTS },
  };
}

function writeDbToDiskSync(db: DatabaseSchema): void {
  const payload = JSON.stringify(db);
  try {
    const dir = path.dirname(PRIMARY_DB_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(PRIMARY_DB_PATH, payload, 'utf8');
    return;
  } catch {
    // fallback below
  }
  try {
    fs.writeFileSync(FALLBACK_DB_PATH, payload, 'utf8');
  } catch {
    // ignore read-only disk environments
  }
}

export function getDb(): DatabaseSchema {
  if (cachedDb) return cachedDb;

  for (const candidate of [PRIMARY_DB_PATH, FALLBACK_DB_PATH]) {
    if (fs.existsSync(candidate)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(candidate, 'utf8')) as Partial<DatabaseSchema>;
        if (parsed && (Array.isArray(parsed.users) || Array.isArray(parsed.exams))) {
          const loaded = normalizeLoadedDb(parsed);
          if (
            loaded.exams.length === 0 &&
            loaded.questions.length === 0 &&
            loaded.responses.length === 0 &&
            (findWorkspaceExcelWorkbookPath() !== null || resolveWorkbookSheetPaths().size > 0)
          ) {
            const hydrated = buildInitialDbFromWorksheets();
            if (hydrated.exams.length > 0 || hydrated.questions.length > 0 || hydrated.users.length > loaded.users.length) {
              const existingAdmins = new Map<string, User>();
              for (const u of loaded.users) {
                if (u.role === 'Admin') {
                  existingAdmins.set(u.userID.toLowerCase(), u);
                }
              }
              for (const u of hydrated.users) {
                if (u.role === 'Admin') {
                  const prev = existingAdmins.get(u.userID.toLowerCase());
                  if (prev) {
                    u.passwordHash = prev.passwordHash || u.passwordHash;
                    u.sessionToken = prev.sessionToken || '';
                    u.sessionTokens = Array.isArray(prev.sessionTokens) ? prev.sessionTokens : [];
                    existingAdmins.delete(u.userID.toLowerCase());
                  }
                }
              }
              for (const leftoverAdmin of existingAdmins.values()) {
                hydrated.users.push(leftoverAdmin);
              }
              if (loaded.karakterEvaluations.length > 0) {
                hydrated.karakterEvaluations = loaded.karakterEvaluations;
              }
              cachedDb = hydrated;
              writeDbToDiskSync(cachedDb);
              return cachedDb;
            }
          }
          cachedDb = loaded;
          return cachedDb;
        }
      } catch {
        // try next candidate
      }
    }
  }

  cachedDb = buildInitialDbFromWorksheets();
  writeDbToDiskSync(cachedDb);
  return cachedDb;
}

export async function saveDb(nextDb?: DatabaseSchema, skipSupabaseSchedule = false): Promise<void> {
  if (nextDb) {
    cachedDb = normalizeLoadedDb(nextDb);
  } else if (!cachedDb) {
    getDb();
  }
  const snapshot = cachedDb!;
  saveQueue = saveQueue
    .catch(() => {})
    .then(() => {
      writeDbToDiskSync(snapshot);
    });
  await saveQueue;

  if (!skipSupabaseSchedule && isSupabaseEnvConfigured()) {
    scheduleDatabaseSyncToSupabase(snapshot);
  }
}

export async function hydrateDbFromSupabaseIfConfigured(): Promise<boolean> {
  if (hasHydratedSupabase || !isSupabaseEnvConfigured()) return false;
  hasHydratedSupabase = true;
  try {
    const currentDb = getDb();
    const pulled = await pullDatabaseFromSupabase(currentDb);
    if (pulled.users.length > 0 || pulled.exams.length > 0 || pulled.karakterEvaluations.length > 0) {
      // Preserve in-memory active sessions
      const sessionById = new Map<string, { token?: string; tokens?: string[] }>();
      for (const u of currentDb.users) {
        if (u.sessionToken || (u.sessionTokens && u.sessionTokens.length > 0)) {
          sessionById.set(u.userID.toLowerCase(), {
            token: u.sessionToken,
            tokens: u.sessionTokens,
          });
        }
      }
      for (const u of pulled.users) {
        const s = sessionById.get(u.userID.toLowerCase());
        if (s) {
          const merged = new Set([...(u.sessionTokens || []), ...(s.tokens || []), s.token || ''].filter(Boolean));
          u.sessionTokens = Array.from(merged);
          u.sessionToken = s.token || u.sessionToken || '';
        }
      }
      await saveDb(pulled, true);
      return true;
    }
  } catch (err) {
    console.warn('Supabase auto-hydration skipped:', err instanceof Error ? err.message : err);
  }
  return false;
}

export function getPaketRecapsFromWorksheets(): PaketSheetStudentSummary[] {
  const sheetPaths = resolveWorkbookSheetPaths();
  const sharedStrings = parseWorkspaceSharedStrings();
  const recaps: PaketSheetStudentSummary[] = [];
  const pakets: Array<'PAKET A' | 'PAKET B' | 'PAKET C'> = ['PAKET A', 'PAKET B', 'PAKET C'];

  let xlsxWb: XLSX.WorkBook | null = null;
  if (sheetPaths.size === 0) {
    const workbookPath = findWorkspaceExcelWorkbookPath();
    if (workbookPath) {
      try {
        xlsxWb = XLSX.readFile(workbookPath);
      } catch {
        xlsxWb = null;
      }
    }
  }

  const toNumOrUndef = (v: unknown): number | undefined => {
    const s = String(v ?? '').trim().replace(',', '.');
    if (!s) return undefined;
    const n = Number(s);
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : undefined;
  };

  for (const paket of pakets) {
    let matrix: string[][] = [];
    const fp = sheetPaths.get(paket);
    if (fp) {
      matrix = readXmlSheetAsMatrix(fp, sharedStrings);
    } else if (xlsxWb && xlsxWb.Sheets[paket]) {
      matrix = XLSX.utils
        .sheet_to_json<unknown[]>(xlsxWb.Sheets[paket], { header: 1, defval: '' })
        .map((row) => row.map((cell) => String(cell ?? '')));
    }
    if (matrix.length < 2) continue;

    const headers = matrix[0].map((h) => String(h ?? '').trim().toUpperCase());
    const findIdx = (...candidates: string[]) =>
      headers.findIndex((h) => candidates.some((c) => h === c || h.includes(c)));

    const idxKelas = findIdx('KELAS');
    const idxNama = findIdx('NAMA');
    const idxUjian = findIdx('UJIAN');
    const idxKehadiran = findIdx('KEHADIRAN');
    const idxTugas = findIdx('TUGAS');
    const idxNonAka = findIdx('NON AKA', 'NON-AKA', 'NON AKADEMIK');
    const idxKeuangan = findIdx('KEUANGAN');
    const idxBerkas = findIdx('BERKAS');
    const idxRata = findIdx('RATA-RATA', 'RATA');
    const idxKet = findIdx('KETERANGAN');

    for (let r = 1; r < matrix.length; r++) {
      const row = matrix[r];
      const nama = String((idxNama >= 0 ? row[idxNama] : row[2]) ?? '').trim();
      const kelas = String((idxKelas >= 0 ? row[idxKelas] : row[0]) ?? '').trim();
      if (!nama || /^(TOTAL|RATA|JUMLAH)/i.test(nama)) continue;

      recaps.push({
        paket,
        kelas,
        nama,
        nilaiUjian: idxUjian >= 0 ? toNumOrUndef(row[idxUjian]) : undefined,
        nilaiKehadiran: idxKehadiran >= 0 ? toNumOrUndef(row[idxKehadiran]) : undefined,
        nilaiTugas: idxTugas >= 0 ? toNumOrUndef(row[idxTugas]) : undefined,
        nilaiNonAkademik: idxNonAka >= 0 ? toNumOrUndef(row[idxNonAka]) : undefined,
        nilaiKeuangan: idxKeuangan >= 0 ? toNumOrUndef(row[idxKeuangan]) : undefined,
        nilaiBerkas: idxBerkas >= 0 ? toNumOrUndef(row[idxBerkas]) : undefined,
        rataRata: idxRata >= 0 ? toNumOrUndef(row[idxRata]) : undefined,
        keterangan: idxKet >= 0 ? String(row[idxKet] ?? '').trim() : '',
      });
    }
  }

  return recaps;
}

export function buildRealStudentMetricsMap(db: DatabaseSchema): Record<string, RealStudentMetrics> {
  const map: Record<string, RealStudentMetrics> = {};
  const paketRecaps = getPaketRecapsFromWorksheets();

  const recapByName = new Map<string, PaketSheetStudentSummary>();
  for (const item of paketRecaps) {
    const key = normalizeStudentNameKey(item.nama);
    if (key) recapByName.set(key, item);
  }

  const cbtBuckets = new Map<string, number[]>();
  for (const resp of db.responses) {
    if (resp.status === 'Completed' || resp.status === 'Selesai') {
      const list = cbtBuckets.get(resp.userID) || [];
      list.push(Number(resp.score || 0));
      cbtBuckets.set(resp.userID, list);
    }
  }

  for (const u of db.users) {
    if (u.role !== 'Siswa') continue;
    const recap = recapByName.get(normalizeStudentNameKey(u.nama));
    const scores = cbtBuckets.get(u.userID) || [];
    const cbtAvg =
      scores.length > 0
        ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100) / 100
        : undefined;

    if (recap || cbtAvg !== undefined) {
      map[u.userID] = {
        nilaiKehadiran: recap?.nilaiKehadiran,
        nilaiTabungan: recap?.nilaiKeuangan,
        nilaiKeuangan100: recap?.nilaiKeuangan,
        nilaiAkademik: cbtAvg ?? recap?.nilaiUjian,
        paket: recap?.paket,
        keterangan: recap?.keterangan,
      };
    }
  }

  return map;
}

export function syncWorkspaceWorksheetsIntoDb(): {
  usersAdded: number;
  examsAdded: number;
  questionsAdded: number;
  responsesAdded: number;
  logsAdded: number;
} {
  const db = getDb();
  const sheetDb = buildInitialDbFromWorksheets();

  let usersAdded = 0;
  const userIds = new Set(db.users.map((u) => u.userID.toLowerCase()));
  for (const u of sheetDb.users) {
    if (!userIds.has(u.userID.toLowerCase())) {
      userIds.add(u.userID.toLowerCase());
      db.users.push(u);
      usersAdded++;
    }
  }

  let examsAdded = 0;
  const examIds = new Set(db.exams.map((e) => e.examID));
  for (const e of sheetDb.exams) {
    if (!examIds.has(e.examID)) {
      examIds.add(e.examID);
      db.exams.push(e);
      examsAdded++;
    }
  }

  let questionsAdded = 0;
  const qIds = new Set(db.questions.map((q) => q.questionID));
  for (const q of sheetDb.questions) {
    if (!qIds.has(q.questionID)) {
      qIds.add(q.questionID);
      db.questions.push(q);
      questionsAdded++;
    }
  }

  let responsesAdded = 0;
  const rKeys = new Set(db.responses.map((r) => `${r.userID}::${r.examID}`));
  for (const r of sheetDb.responses) {
    const key = `${r.userID}::${r.examID}`;
    if (!rKeys.has(key)) {
      rKeys.add(key);
      db.responses.push(r);
      responsesAdded++;
    }
  }

  let logsAdded = 0;
  const logIds = new Set(db.logs.map((l) => l.logID));
  for (const l of sheetDb.logs) {
    if (!logIds.has(l.logID)) {
      logIds.add(l.logID);
      db.logs.push(l);
      logsAdded++;
    }
  }

  return { usersAdded, examsAdded, questionsAdded, responsesAdded, logsAdded };
}

export function exportDatabaseToWorkbook(db: DatabaseSchema): Buffer {
  const wb = XLSX.utils.book_new();

  const usersSheet = XLSX.utils.json_to_sheet(
    db.users.map((u) => ({
      UserID: u.userID,
      Nama: u.nama,
      Password: u.examCardCode || '',
      Role: u.role,
      Class: u.class,
      IsActive: u.isActive ? 1 : 0,
      Gender: u.gender || '',
      NISN: u.nisn || '',
      Phone: u.phone || '',
    }))
  );
  XLSX.utils.book_append_sheet(wb, usersSheet, 'Users');

  const examsSheet = XLSX.utils.json_to_sheet(
    db.exams.map((e) => ({
      ExamID: e.examID,
      Subject: e.subject,
      Class: e.class,
      Date: e.date,
      EndDate: e.endDate,
      Duration: e.duration,
      PIN: e.pin,
      Status: e.status,
      ShuffleConfig: JSON.stringify(e.shuffleConfig || DEFAULT_SHUFFLE),
      Mapel: e.mapel || e.subject,
      JenisUjian: e.jenisUjian || '',
      JamMulai: e.jamMulai || '',
      JamSelesai: e.jamSelesai || '',
      KKM: e.kkm ?? 75,
      TahunAjaran: e.tahunAjaran || '2026/2027',
      Semester: e.semester || '',
      Jenjang: e.jenjang || '',
      BatasPelanggaran: e.batasPelanggaran ?? 3,
    }))
  );
  XLSX.utils.book_append_sheet(wb, examsSheet, 'Exams');

  const questionsSheet = XLSX.utils.json_to_sheet(
    db.questions.map((q) => ({
      QuestionID: q.questionID,
      ExamID: q.examID,
      Type: q.type,
      Content: q.content,
      ImageURL: q.imageURL,
      Options: JSON.stringify(q.options || []),
      CorrectAnswer:
        typeof q.correctAnswer === 'string' ? q.correctAnswer : JSON.stringify(q.correctAnswer ?? ''),
      IsRequired: q.isRequired ? 1 : 0,
      Point: q.point,
      MAPEL: q.mapel || '',
    }))
  );
  XLSX.utils.book_append_sheet(wb, questionsSheet, 'Questions');

  const responsesSheet = XLSX.utils.json_to_sheet(
    db.responses.map((r) => ({
      ResponseID: r.responseID,
      UserID: r.userID,
      ExamID: r.examID,
      AnswersJSON: JSON.stringify(r.answers || {}),
      Score: r.score,
      StartTime: r.startTime,
      SubmitTime: r.submitTime,
      Status: r.status,
      ViolationCount: r.violationCount,
    }))
  );
  XLSX.utils.book_append_sheet(wb, responsesSheet, 'Responses');

  const logsSheet = XLSX.utils.json_to_sheet(
    db.logs.map((l) => ({
      LogID: l.logID,
      UserID: l.userID,
      ExamID: l.examID,
      ViolationCount: l.violationCount,
      Details: l.details,
      Timestamp: l.timestamp,
    }))
  );
  XLSX.utils.book_append_sheet(wb, logsSheet, 'Logs');

  const imagesSheet = XLSX.utils.json_to_sheet(
    db.images.map((im) => ({
      ImageID: im.imageID,
      FileName: im.fileName,
      DirectLink: im.directLink,
      Preview: im.preview,
      FolderID: im.folderID,
      DateAdded: im.dateAdded,
    }))
  );
  XLSX.utils.book_append_sheet(wb, imagesSheet, 'Gambar');

  const configRows = [
    { Key: 'app_name', Value: db.config.app_name },
    { Key: 'app_subtitle', Value: db.config.app_subtitle },
    { Key: 'app_logo', Value: db.config.app_logo },
    { Key: 'app_background', Value: db.config.app_background },
    { Key: 'show_exam_result', Value: db.config.show_exam_result ? '1' : '0' },
    { Key: 'school_name', Value: db.config.school_name || '' },
    { Key: 'school_address', Value: db.config.school_address || '' },
    { Key: 'academic_year', Value: db.config.academic_year || '2026/2027' },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(configRows), 'Konfigurasi');

  const maxMasterLen = Math.max(db.masterData.listKelas.length, db.masterData.listMapel.length, 1);
  const masterRows = Array.from({ length: maxMasterLen }, (_, i) => ({
    List_Kelas: db.masterData.listKelas[i] || '',
    List_Mapel: db.masterData.listMapel[i] || '',
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(masterRows), 'Master_Data');

  const karakterSheet = XLSX.utils.json_to_sheet(
    db.karakterEvaluations.map((ev) => ({
      EvalID: ev.evalID,
      Timestamp: ev.timestamp,
      UserID: ev.userID,
      NISN: ev.nisn,
      NamaSiswa: ev.namaSiswa,
      Kelas: ev.kelas,
      Kelurahan: ev.kelurahan,
      NamaPengisi: ev.namaPengisi,
      TahunAjaran: ev.tahunAjaran,
      Semester: ev.semester,
      SkalaMax: ev.skalaMax,
      Status: ev.status,
      AspekJSON: JSON.stringify(ev.aspek || {}),
      NilaiKehadiran: ev.nilaiKehadiran,
      NilaiTabungan: ev.nilaiTabungan,
      NilaiKeuangan100: ev.nilaiKeuangan100,
      NilaiAkademik: ev.nilaiAkademik,
      NilaiKeseluruhan: ev.nilaiKeseluruhan,
      PredikatAkhir: ev.predikatAkhir,
      Rangking: ev.rangking,
      CatatanTambahan: ev.catatanTambahan,
    }))
  );
  XLSX.utils.book_append_sheet(wb, karakterSheet, 'Penilaian_Karakter');

  return Buffer.from(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
}

export function parseWorkbookToDatabase(wb: XLSX.WorkBook): DatabaseSchema {
  const sheetToJson = (name: string) =>
    wb.Sheets[name]
      ? XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[name], { defval: '' })
      : [];

  const users = mapRowsToUsers(sheetToJson('Users'));
  const exams = mapRowsToExams(sheetToJson('Exams'));
  const questions = mapRowsToQuestions(sheetToJson('Questions'));
  const responses = mapRowsToResponses(sheetToJson('Responses'));
  const logs = mapRowsToLogs(sheetToJson('Logs'));
  const images = mapRowsToImages(sheetToJson('Gambar'));

  const cfgRows = sheetToJson('Konfigurasi');
  const config: AppConfig = { ...DEFAULT_CONFIG };
  for (const r of cfgRows) {
    const k = String(r.Key ?? '').trim();
    const v = String(r.Value ?? '').trim();
    if (k === 'app_name' && v) config.app_name = v;
    else if (k === 'app_subtitle') config.app_subtitle = v;
    else if (k === 'app_logo') config.app_logo = v;
    else if (k === 'app_background') config.app_background = v;
    else if (k === 'show_exam_result') config.show_exam_result = v === '1' || v.toLowerCase() === 'true';
    else if (k === 'school_name') config.school_name = v;
    else if (k === 'school_address') config.school_address = v;
    else if (k === 'academic_year' && v) config.academic_year = v;
  }

  const masterRows = sheetToJson('Master_Data');
  const kelasSet = new Set<string>();
  const mapelSet = new Set<string>();
  for (const r of masterRows) {
    const k = String(r.List_Kelas ?? '').trim();
    const m = String(r.List_Mapel ?? '').trim();
    if (k && !/^\d{3,}$/.test(k)) kelasSet.add(k);
    if (m && !/^\d{3,}$/.test(m)) mapelSet.add(m);
  }

  ensureDefaultAdminAccount(users);

  return {
    users,
    exams,
    questions,
    responses,
    logs,
    images,
    config,
    masterData: {
      listKelas: kelasSet.size > 0 ? Array.from(kelasSet) : [...DEFAULT_MASTER_DATA.listKelas],
      listMapel: mapelSet.size > 0 ? Array.from(mapelSet) : [...DEFAULT_MASTER_DATA.listMapel],
    },
    karakterEvaluations: [],
    karakterWeights: { ...DEFAULT_KARAKTER_WEIGHTS },
  };
}
