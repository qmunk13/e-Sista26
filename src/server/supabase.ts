import { createClient, type SupabaseClient } from '@supabase/supabase-js';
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
  User,
  ViolationLog,
} from '../types/sistaku.ts';
import type { DatabaseSchema } from './db.ts';

export const SISTA_SUPABASE_TABLES = [
  'cbt_config',
  'cbt_master_data',
  'cbt_users',
  'cbt_exams',
  'cbt_questions',
  'cbt_responses',
  'cbt_violation_logs',
  'cbt_images',
  'sista_penilaian_karakter',
] as const;

export const SISTA_SUPABASE_SCHEMA_SQL = `-- ============================================================================
-- SKEMA DATABASE POSTGRESQL SUPABASE — SISTAKU CBT & SISTA FASE 1
-- Jalankan seluruh skrip ini di: Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. KONFIGURASI APLIKASI
CREATE TABLE IF NOT EXISTS public.cbt_config (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. DATA MASTER (KELAS & MAPEL)
CREATE TABLE IF NOT EXISTS public.cbt_master_data (
  id TEXT PRIMARY KEY,
  list_kelas JSONB NOT NULL DEFAULT '[]'::jsonb,
  list_mapel JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. PENGGUNA (ADMIN, GURU, SISWA)
CREATE TABLE IF NOT EXISTS public.cbt_users (
  user_id TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('Admin', 'Guru', 'Siswa')),
  class TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  password_hash TEXT NOT NULL DEFAULT '',
  exam_card_code TEXT DEFAULT '',
  session_token TEXT DEFAULT '',
  session_tokens JSONB NOT NULL DEFAULT '[]'::jsonb,
  gender TEXT DEFAULT '',
  nisn TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_cbt_users_role_class ON public.cbt_users (role, class);
CREATE INDEX IF NOT EXISTS idx_cbt_users_active ON public.cbt_users (is_active);

-- 4. JADWAL & PENGATURAN UJIAN
CREATE TABLE IF NOT EXISTS public.cbt_exams (
  exam_id TEXT PRIMARY KEY,
  subject TEXT NOT NULL,
  class TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL DEFAULT '',
  end_date TEXT NOT NULL DEFAULT '',
  duration INT NOT NULL DEFAULT 60,
  pin TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Non-Aktif',
  shuffle_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  mapel TEXT DEFAULT '',
  jenis_ujian TEXT DEFAULT '',
  jam_mulai TEXT DEFAULT '',
  jam_selesai TEXT DEFAULT '',
  kkm INT DEFAULT 75,
  tahun_ajaran TEXT DEFAULT '',
  semester TEXT DEFAULT '',
  jenjang TEXT DEFAULT '',
  batas_pelanggaran INT DEFAULT 3,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_cbt_exams_status_pin ON public.cbt_exams (status, pin);

-- 5. BANK SOAL (MENDUKUNG >3.500 SOAL, 6 TIPE SOAL & KATEX)
CREATE TABLE IF NOT EXISTS public.cbt_questions (
  question_id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL,
  type TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  correct_answer JSONB NOT NULL DEFAULT '""'::jsonb,
  is_required BOOLEAN NOT NULL DEFAULT TRUE,
  point INT NOT NULL DEFAULT 1,
  mapel TEXT DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_cbt_questions_exam_id ON public.cbt_questions (exam_id);

-- 6. JAWABAN & NILAI PESERTA (DIOPTIMALKAN UNTUK 500+ SISWA BERSAMAAN)
CREATE TABLE IF NOT EXISTS public.cbt_responses (
  response_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  exam_id TEXT NOT NULL,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  score NUMERIC NOT NULL DEFAULT 0,
  start_time TEXT NOT NULL DEFAULT '',
  submit_time TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'In Progress',
  violation_count INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_cbt_responses_user_exam ON public.cbt_responses (user_id, exam_id);
CREATE INDEX IF NOT EXISTS idx_cbt_responses_exam_status ON public.cbt_responses (exam_id, status);

-- 7. LOG PELANGGARAN UJIAN
CREATE TABLE IF NOT EXISTS public.cbt_violation_logs (
  log_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  exam_id TEXT NOT NULL,
  violation_count INT NOT NULL DEFAULT 1,
  details TEXT NOT NULL DEFAULT '',
  timestamp TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_cbt_violation_logs_exam ON public.cbt_violation_logs (exam_id, user_id);

-- 8. FOLDER MEDIA & GAMBAR SOAL
CREATE TABLE IF NOT EXISTS public.cbt_images (
  image_id TEXT PRIMARY KEY,
  file_name TEXT NOT NULL,
  direct_link TEXT NOT NULL,
  preview TEXT NOT NULL DEFAULT '',
  folder_id TEXT NOT NULL DEFAULT 'root',
  date_added TEXT NOT NULL DEFAULT ''
);

-- 9. PENILAIAN KARAKTER (35% KARAKTER/NON-AKADEMIK + 65% KEHADIRAN/KEUANGAN/AKADEMIK)
CREATE TABLE IF NOT EXISTS public.sista_penilaian_karakter (
  eval_id TEXT PRIMARY KEY,
  timestamp TEXT NOT NULL DEFAULT '',
  user_id TEXT NOT NULL,
  nisn TEXT NOT NULL DEFAULT '',
  nama_siswa TEXT NOT NULL,
  kelas TEXT NOT NULL DEFAULT '',
  kelurahan TEXT NOT NULL DEFAULT '',
  nama_pengisi TEXT NOT NULL DEFAULT '',
  tahun_ajaran TEXT NOT NULL DEFAULT '2026/2027',
  semester TEXT NOT NULL DEFAULT 'Ganjil',
  skala_max INT NOT NULL DEFAULT 5,
  status TEXT NOT NULL DEFAULT 'Final',
  aspek JSONB NOT NULL DEFAULT '{}'::jsonb,
  skor_mentah_aspek NUMERIC NOT NULL DEFAULT 0,
  karakter_etika_15 NUMERIC NOT NULL DEFAULT 0,
  disiplin_kemandirian_10 NUMERIC NOT NULL DEFAULT 0,
  sosial_kepemimpinan_5 NUMERIC NOT NULL DEFAULT 0,
  kreativitas_pengembangan_5 NUMERIC NOT NULL DEFAULT 0,
  nilai_aspek_100 NUMERIC NOT NULL DEFAULT 0,
  nilai_kehadiran NUMERIC NOT NULL DEFAULT 0,
  nilai_tabungan NUMERIC NOT NULL DEFAULT 0,
  nilai_keuangan_100 NUMERIC NOT NULL DEFAULT 0,
  nilai_akademik NUMERIC NOT NULL DEFAULT 0,
  nilai_keseluruhan NUMERIC NOT NULL DEFAULT 0,
  predikat_akhir TEXT NOT NULL DEFAULT '',
  rangking INT NOT NULL DEFAULT 0,
  catatan_tambahan TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sista_karakter_user_sem ON public.sista_penilaian_karakter (user_id, tahun_ajaran, semester);
CREATE INDEX IF NOT EXISTS idx_sista_karakter_kelas_nilai ON public.sista_penilaian_karakter (kelas, nilai_keseluruhan DESC);

-- AKTIFKAN RLS (HANYA SERVER DENGAN SERVICE ROLE KEY YANG BISA MENGAKSES DATA)
ALTER TABLE public.cbt_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cbt_master_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cbt_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cbt_exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cbt_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cbt_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cbt_violation_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cbt_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sista_penilaian_karakter ENABLE ROW LEVEL SECURITY;
`;

let cachedClient: SupabaseClient | null = null;
let cachedEnvSignature = '';

export function isSupabaseEnvConfigured(): boolean {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return Boolean(url.startsWith('https://') && key.length > 20);
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url.startsWith('https://') || !key) {
    return null;
  }
  const sig = `${url}::${key.slice(0, 12)}`;
  if (cachedClient && cachedEnvSignature === sig) {
    return cachedClient;
  }
  cachedClient = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  cachedEnvSignature = sig;
  return cachedClient;
}

export interface SupabaseTableStatus {
  name: string;
  ready: boolean;
  count: number;
  error?: string;
}

export interface SupabaseStatusResult {
  configured: boolean;
  hasUrl: boolean;
  hasServiceKey: boolean;
  urlPreview: string;
  connected: boolean;
  latencyMs: number;
  allTablesReady: boolean;
  tables: SupabaseTableStatus[];
  missingTables: string[];
  message: string;
}

export async function getSupabaseStatus(): Promise<SupabaseStatusResult> {
  const rawUrl = (process.env.SUPABASE_URL || '').trim();
  const rawKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const hasUrl = rawUrl.startsWith('https://');
  const hasServiceKey = rawKey.length > 20;

  let urlPreview = '';
  if (hasUrl) {
    try {
      urlPreview = new URL(rawUrl).host;
    } catch {
      urlPreview = rawUrl.slice(0, 40);
    }
  }

  if (!hasUrl || !hasServiceKey) {
    return {
      configured: false,
      hasUrl,
      hasServiceKey,
      urlPreview,
      connected: false,
      latencyMs: 0,
      allTablesReady: false,
      tables: SISTA_SUPABASE_TABLES.map((name) => ({ name, ready: false, count: 0 })),
      missingTables: [...SISTA_SUPABASE_TABLES],
      message:
        'SUPABASE_URL dan/atau SUPABASE_SERVICE_ROLE_KEY belum diatur pada Secrets server.',
    };
  }

  const client = getSupabaseAdminClient();
  if (!client) {
    return {
      configured: false,
      hasUrl,
      hasServiceKey,
      urlPreview,
      connected: false,
      latencyMs: 0,
      allTablesReady: false,
      tables: SISTA_SUPABASE_TABLES.map((name) => ({ name, ready: false, count: 0 })),
      missingTables: [...SISTA_SUPABASE_TABLES],
      message: 'Gagal menginisialisasi klien Supabase server.',
    };
  }

  const t0 = Date.now();
  const results = await Promise.all(
    SISTA_SUPABASE_TABLES.map(async (tableName): Promise<SupabaseTableStatus> => {
      try {
        const { count, error } = await client
          .from(tableName)
          .select('*', { count: 'exact', head: true });
        if (error) {
          return {
            name: tableName,
            ready: false,
            count: 0,
            error: error.message,
          };
        }
        return {
          name: tableName,
          ready: true,
          count: count ?? 0,
        };
      } catch (err) {
        return {
          name: tableName,
          ready: false,
          count: 0,
          error: err instanceof Error ? err.message : 'Network error',
        };
      }
    })
  );
  const latencyMs = Date.now() - t0;

  const missingTables = results.filter((r) => !r.ready).map((r) => r.name);
  const allTablesReady = missingTables.length === 0;
  const anyTableReady = results.some((r) => r.ready);
  const firstError = results.find((r) => r.error)?.error || '';
  const isMissingSchemaErr =
    firstError.toLowerCase().includes('does not exist') ||
    firstError.toLowerCase().includes('could not find the table') ||
    firstError.toLowerCase().includes('schema cache');

  const connected = anyTableReady || isMissingSchemaErr;

  let message = '';
  if (allTablesReady) {
    message = `Terhubung ke Supabase (${urlPreview}) dalam ${latencyMs} ms. Seluruh ${SISTA_SUPABASE_TABLES.length} tabel CBT & SISTA Fase 1 siap digunakan.`;
  } else if (connected) {
    message = `Terhubung ke Supabase (${urlPreview}), namun ${missingTables.length} tabel belum dibuat. Jalankan skrip SQL skema di Supabase SQL Editor.`;
  } else {
    message = `Gagal terhubung ke Supabase: ${firstError || 'Periksa SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di Secrets.'}`;
  }

  return {
    configured: true,
    hasUrl,
    hasServiceKey,
    urlPreview,
    connected,
    latencyMs,
    allTablesReady,
    tables: results,
    missingTables,
    message,
  };
}

async function fetchAllRows<T = Record<string, unknown>>(
  client: SupabaseClient,
  table: string,
  orderCol?: string
): Promise<T[]> {
  const PAGE_SIZE = 1000;
  const all: T[] = [];
  let from = 0;

  while (true) {
    let query = client.from(table).select('*').range(from, from + PAGE_SIZE - 1);
    if (orderCol) {
      query = query.order(orderCol, { ascending: true });
    }
    const { data, error } = await query;
    if (error) {
      throw new Error(`Tabel ${table}: ${error.message}`);
    }
    const rows = (data ?? []) as T[];
    all.push(...rows);
    if (rows.length < PAGE_SIZE) {
      break;
    }
    from += PAGE_SIZE;
  }

  return all;
}

async function upsertInBatches(
  client: SupabaseClient,
  table: string,
  rows: Record<string, unknown>[],
  onConflict: string,
  batchSize = 300
): Promise<number> {
  if (rows.length === 0) return 0;
  for (let i = 0; i < rows.length; i += batchSize) {
    const chunk = rows.slice(i, i + batchSize);
    const { error } = await client.from(table).upsert(chunk, { onConflict });
    if (error) {
      throw new Error(`Gagal upsert ke ${table}: ${error.message}`);
    }
  }
  return rows.length;
}

function mapUserToRow(u: User) {
  return {
    user_id: u.userID,
    nama: u.nama,
    role: u.role,
    class: u.class ?? '',
    is_active: Boolean(u.isActive),
    password_hash: u.passwordHash ?? '',
    exam_card_code: u.examCardCode ?? '',
    session_token: u.sessionToken ?? '',
    session_tokens: Array.isArray(u.sessionTokens) ? u.sessionTokens : [],
    gender: u.gender ?? '',
    nisn: u.nisn ?? '',
    phone: u.phone ?? '',
    updated_at: new Date().toISOString(),
  };
}

function mapRowToUser(r: Record<string, unknown>): User {
  const roleVal = String(r.role || 'Siswa');
  const role: User['role'] =
    roleVal === 'Admin' || roleVal === 'Guru' ? roleVal : 'Siswa';
  const g = String(r.gender || '');
  return {
    userID: String(r.user_id || ''),
    nama: String(r.nama || ''),
    role,
    class: String(r.class ?? ''),
    isActive: Boolean(r.is_active),
    passwordHash: String(r.password_hash ?? ''),
    examCardCode: String(r.exam_card_code ?? ''),
    sessionToken: String(r.session_token ?? ''),
    sessionTokens: Array.isArray(r.session_tokens)
      ? (r.session_tokens as string[])
      : [],
    ...(g === 'L' || g === 'P' ? { gender: g } : {}),
    ...(r.nisn ? { nisn: String(r.nisn) } : {}),
    ...(r.phone ? { phone: String(r.phone) } : {}),
  };
}

function mapResponseToRow(resp: ExamResponse) {
  return {
    response_id: resp.responseID,
    user_id: resp.userID,
    exam_id: resp.examID,
    answers: resp.answers ?? {},
    score: Number(resp.score ?? 0),
    start_time: resp.startTime ?? '',
    submit_time: resp.submitTime ?? '',
    status: resp.status ?? 'In Progress',
    violation_count: Number(resp.violationCount ?? 0),
    updated_at: new Date().toISOString(),
  };
}

function mapRowToResponse(r: Record<string, unknown>): ExamResponse {
  const st = String(r.status || 'In Progress');
  const validStatus: ExamResponse['status'] =
    st === 'Completed' || st === 'Selesai' || st === 'Curang' ? st : 'In Progress';
  return {
    responseID: String(r.response_id || ''),
    userID: String(r.user_id || ''),
    examID: String(r.exam_id || ''),
    answers: (r.answers && typeof r.answers === 'object' ? r.answers : {}) as ExamResponse['answers'],
    score: Number(r.score ?? 0),
    startTime: String(r.start_time ?? ''),
    submitTime: String(r.submit_time ?? ''),
    status: validStatus,
    violationCount: Number(r.violation_count ?? 0),
  };
}

function mapKarakterToRow(k: KarakterEvaluation) {
  return {
    eval_id: k.evalID,
    timestamp: k.timestamp ?? '',
    user_id: k.userID,
    nisn: k.nisn ?? '',
    nama_siswa: k.namaSiswa,
    kelas: k.kelas ?? '',
    kelurahan: k.kelurahan ?? '',
    nama_pengisi: k.namaPengisi ?? '',
    tahun_ajaran: k.tahunAjaran ?? '2026/2027',
    semester: k.semester ?? 'Ganjil',
    skala_max: Number(k.skalaMax ?? 5),
    status: k.status ?? 'Final',
    aspek: k.aspek ?? {},
    skor_mentah_aspek: Number(k.skorMentahAspek ?? 0),
    karakter_etika_15: Number(k.karakterEtika15 ?? 0),
    disiplin_kemandirian_10: Number(k.disiplinKemandirian10 ?? 0),
    sosial_kepemimpinan_5: Number(k.sosialKepemimpinan5 ?? 0),
    kreativitas_pengembangan_5: Number(k.kreativitasPengembangan5 ?? 0),
    nilai_aspek_100: Number(k.nilaiAspek100 ?? 0),
    nilai_kehadiran: Number(k.nilaiKehadiran ?? 0),
    nilai_tabungan: Number(k.nilaiTabungan ?? 0),
    nilai_keuangan_100: Number(k.nilaiKeuangan100 ?? 0),
    nilai_akademik: Number(k.nilaiAkademik ?? 0),
    nilai_keseluruhan: Number(k.nilaiKeseluruhan ?? 0),
    predikat_akhir: k.predikatAkhir ?? '',
    rangking: Number(k.rangking ?? 0),
    catatan_tambahan: k.catatanTambahan ?? '',
    updated_at: k.updatedAt || new Date().toISOString(),
  };
}

function mapRowToKarakter(r: Record<string, unknown>): KarakterEvaluation {
  const skala = Number(r.skala_max ?? 5);
  return {
    evalID: String(r.eval_id || ''),
    timestamp: String(r.timestamp ?? ''),
    userID: String(r.user_id || ''),
    nisn: String(r.nisn ?? ''),
    namaSiswa: String(r.nama_siswa ?? ''),
    kelas: String(r.kelas ?? ''),
    kelurahan: String(r.kelurahan ?? ''),
    namaPengisi: String(r.nama_pengisi ?? ''),
    tahunAjaran: String(r.tahun_ajaran ?? '2026/2027'),
    semester: String(r.semester) === 'Genap' ? 'Genap' : 'Ganjil',
    skalaMax: skala === 4 || skala === 100 ? skala : 5,
    status: String(r.status) === 'Draft' ? 'Draft' : 'Final',
    aspek: (r.aspek && typeof r.aspek === 'object' ? r.aspek : {}) as Record<string, number>,
    skorMentahAspek: Number(r.skor_mentah_aspek ?? 0),
    karakterEtika15: Number(r.karakter_etika_15 ?? 0),
    disiplinKemandirian10: Number(r.disiplin_kemandirian_10 ?? 0),
    sosialKepemimpinan5: Number(r.sosial_kepemimpinan_5 ?? 0),
    kreativitasPengembangan5: Number(r.kreativitas_pengembangan_5 ?? 0),
    nilaiAspek100: Number(r.nilai_aspek_100 ?? 0),
    nilaiKehadiran: Number(r.nilai_kehadiran ?? 0),
    nilaiTabungan: Number(r.nilai_tabungan ?? 0),
    nilaiKeuangan100: Number(r.nilai_keuangan_100 ?? 0),
    nilaiAkademik: Number(r.nilai_akademik ?? 0),
    nilaiKeseluruhan: Number(r.nilai_keseluruhan ?? 0),
    predikatAkhir: String(r.predikat_akhir ?? ''),
    rangking: Number(r.rangking ?? 0),
    catatanTambahan: String(r.catatan_tambahan ?? ''),
    updatedAt: String(r.updated_at ?? ''),
  };
}

export async function pushDatabaseToSupabase(db: DatabaseSchema): Promise<Record<string, number>> {
  const client = getSupabaseAdminClient();
  if (!client) {
    throw new Error('SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi di server.');
  }

  const counts: Record<string, number> = {};

  counts.cbt_config = await upsertInBatches(
    client,
    'cbt_config',
    [
      { key: 'app_config', value: db.config, updated_at: new Date().toISOString() },
      { key: 'karakter_weights', value: db.karakterWeights, updated_at: new Date().toISOString() },
    ],
    'key'
  );

  counts.cbt_master_data = await upsertInBatches(
    client,
    'cbt_master_data',
    [
      {
        id: 'default',
        list_kelas: db.masterData.listKelas ?? [],
        list_mapel: db.masterData.listMapel ?? [],
        updated_at: new Date().toISOString(),
      },
    ],
    'id'
  );

  counts.cbt_users = await upsertInBatches(
    client,
    'cbt_users',
    db.users.map(mapUserToRow),
    'user_id'
  );

  counts.cbt_exams = await upsertInBatches(
    client,
    'cbt_exams',
    db.exams.map((e) => ({
      exam_id: e.examID,
      subject: e.subject,
      class: e.class ?? '',
      date: e.date ?? '',
      end_date: e.endDate ?? '',
      duration: Number(e.duration ?? 60),
      pin: e.pin ?? '',
      status: e.status ?? 'Non-Aktif',
      shuffle_config: e.shuffleConfig ?? {},
      mapel: e.mapel ?? e.subject,
      jenis_ujian: e.jenisUjian ?? '',
      jam_mulai: e.jamMulai ?? '',
      jam_selesai: e.jamSelesai ?? '',
      kkm: Number(e.kkm ?? 75),
      tahun_ajaran: e.tahunAjaran ?? '',
      semester: e.semester ?? '',
      jenjang: e.jenjang ?? '',
      batas_pelanggaran: Number(e.batasPelanggaran ?? 3),
      updated_at: new Date().toISOString(),
    })),
    'exam_id'
  );

  counts.cbt_questions = await upsertInBatches(
    client,
    'cbt_questions',
    db.questions.map((q) => ({
      question_id: q.questionID,
      exam_id: q.examID,
      type: q.type,
      content: q.content ?? '',
      image_url: q.imageURL ?? '',
      options: q.options ?? [],
      correct_answer: q.correctAnswer ?? '',
      is_required: Boolean(q.isRequired),
      point: Number(q.point ?? 1),
      mapel: q.mapel ?? '',
      updated_at: new Date().toISOString(),
    })),
    'question_id',
    250
  );

  counts.cbt_responses = await upsertInBatches(
    client,
    'cbt_responses',
    db.responses.map(mapResponseToRow),
    'response_id'
  );

  counts.cbt_violation_logs = await upsertInBatches(
    client,
    'cbt_violation_logs',
    db.logs.map((l) => ({
      log_id: l.logID,
      user_id: l.userID,
      exam_id: l.examID,
      violation_count: Number(l.violationCount ?? 1),
      details: l.details ?? '',
      timestamp: l.timestamp ?? '',
    })),
    'log_id'
  );

  counts.cbt_images = await upsertInBatches(
    client,
    'cbt_images',
    db.images.map((im) => ({
      image_id: im.imageID,
      file_name: im.fileName,
      direct_link: im.directLink,
      preview: im.preview ?? im.directLink,
      folder_id: im.folderID ?? 'root',
      date_added: im.dateAdded ?? '',
    })),
    'image_id'
  );

  counts.sista_penilaian_karakter = await upsertInBatches(
    client,
    'sista_penilaian_karakter',
    db.karakterEvaluations.map(mapKarakterToRow),
    'eval_id'
  );

  return counts;
}

export async function pullDatabaseFromSupabase(fallbackDb: DatabaseSchema): Promise<DatabaseSchema> {
  const client = getSupabaseAdminClient();
  if (!client) {
    throw new Error('SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi di server.');
  }

  const [
    configRows,
    masterRows,
    userRows,
    examRows,
    questionRows,
    responseRows,
    logRows,
    imageRows,
    karakterRows,
  ] = await Promise.all([
    fetchAllRows(client, 'cbt_config', 'key'),
    fetchAllRows(client, 'cbt_master_data', 'id'),
    fetchAllRows(client, 'cbt_users', 'user_id'),
    fetchAllRows(client, 'cbt_exams', 'exam_id'),
    fetchAllRows(client, 'cbt_questions', 'question_id'),
    fetchAllRows(client, 'cbt_responses', 'response_id'),
    fetchAllRows(client, 'cbt_violation_logs', 'log_id'),
    fetchAllRows(client, 'cbt_images', 'image_id'),
    fetchAllRows(client, 'sista_penilaian_karakter', 'eval_id'),
  ]);

  const appConfigRow = configRows.find((r) => r.key === 'app_config');
  const config: AppConfig =
    appConfigRow && appConfigRow.value && typeof appConfigRow.value === 'object'
      ? ({ ...fallbackDb.config, ...(appConfigRow.value as Record<string, unknown>) } as AppConfig)
      : fallbackDb.config;

  const weightRow = configRows.find((r) => r.key === 'karakter_weights');
  const rawWeightObj =
    weightRow && weightRow.value && typeof weightRow.value === 'object'
      ? (weightRow.value as Record<string, unknown>)
      : null;
  const wk = Number(rawWeightObj?.bobotKehadiran ?? fallbackDb.karakterWeights?.bobotKehadiran ?? DEFAULT_KARAKTER_WEIGHTS.bobotKehadiran);
  const wkeu = Number(rawWeightObj?.bobotKeuangan ?? fallbackDb.karakterWeights?.bobotKeuangan ?? DEFAULT_KARAKTER_WEIGHTS.bobotKeuangan);
  const waka = Number(rawWeightObj?.bobotAkademik ?? fallbackDb.karakterWeights?.bobotAkademik ?? DEFAULT_KARAKTER_WEIGHTS.bobotAkademik);
  const wSum = Math.round((wk + wkeu + waka) * 100) / 100;
  const karakterWeights: KarakterWeightConfig =
    Number.isFinite(wSum) && Math.abs(wSum - 65) <= 0.01
      ? { bobotKehadiran: wk, bobotKeuangan: wkeu, bobotAkademik: waka }
      : { ...DEFAULT_KARAKTER_WEIGHTS };

  const masterRow = masterRows[0];
  const masterData: MasterData = masterRow
    ? {
        listKelas: Array.isArray(masterRow.list_kelas)
          ? (masterRow.list_kelas as string[])
          : fallbackDb.masterData.listKelas,
        listMapel: Array.isArray(masterRow.list_mapel)
          ? (masterRow.list_mapel as string[])
          : fallbackDb.masterData.listMapel,
      }
    : fallbackDb.masterData;

  const users: User[] = userRows.map(mapRowToUser);

  const exams: Exam[] = examRows.map((e) => ({
    examID: String(e.exam_id || ''),
    subject: String(e.subject || ''),
    class: String(e.class ?? ''),
    date: String(e.date ?? ''),
    endDate: String(e.end_date ?? ''),
    duration: Number(e.duration ?? 60),
    pin: String(e.pin ?? ''),
    status: (['Aktif', 'Non-Aktif', 'Selesai'].includes(String(e.status))
      ? e.status
      : 'Non-Aktif') as Exam['status'],
    shuffleConfig: (e.shuffle_config && typeof e.shuffle_config === 'object'
      ? e.shuffle_config
      : {
          PG: false,
          PG_KOMPLEKS: false,
          BS: false,
          JODOH: false,
          Isian: false,
          Esai: false,
        }) as Exam['shuffleConfig'],
    mapel: String(e.mapel ?? e.subject ?? ''),
    jenisUjian: String(e.jenis_ujian ?? ''),
    jamMulai: String(e.jam_mulai ?? ''),
    jamSelesai: String(e.jam_selesai ?? ''),
    kkm: Number(e.kkm ?? 75),
    tahunAjaran: String(e.tahun_ajaran ?? ''),
    semester: String(e.semester ?? ''),
    jenjang: String(e.jenjang ?? ''),
    batasPelanggaran: Number(e.batas_pelanggaran ?? 3),
  }));

  const questions: Question[] = questionRows.map((q) => ({
    questionID: String(q.question_id || ''),
    examID: String(q.exam_id || ''),
    type: String(q.type || 'PG') as Question['type'],
    content: String(q.content ?? ''),
    imageURL: String(q.image_url ?? ''),
    options: Array.isArray(q.options) ? (q.options as Question['options']) : [],
    correctAnswer: q.correct_answer ?? '',
    isRequired: Boolean(q.is_required),
    point: Number(q.point ?? 1),
    mapel: String(q.mapel ?? ''),
  }));

  const responses: ExamResponse[] = responseRows.map(mapRowToResponse);

  const logs: ViolationLog[] = logRows.map((l) => ({
    logID: String(l.log_id || ''),
    userID: String(l.user_id || ''),
    examID: String(l.exam_id || ''),
    violationCount: Number(l.violation_count ?? 1),
    details: String(l.details ?? ''),
    timestamp: String(l.timestamp ?? ''),
  }));

  const images: ImageItem[] = imageRows.map((im) => ({
    imageID: String(im.image_id || ''),
    fileName: String(im.file_name || ''),
    directLink: String(im.direct_link || ''),
    preview: String(im.preview ?? im.direct_link ?? ''),
    folderID: String(im.folder_id ?? 'root'),
    dateAdded: String(im.date_added ?? ''),
  }));

  const karakterEvaluations: KarakterEvaluation[] = karakterRows.map(mapRowToKarakter);

  return {
    users,
    exams,
    questions,
    responses,
    logs,
    images,
    config,
    masterData,
    karakterEvaluations,
    karakterWeights,
  };
}

// ============================================================================
// PER-ROW REALTIME SYNC HELPERS (CBT + SISTA FASE 1 DIRECT SUPABASE PERSISTENCE)
// ============================================================================
export function syncUserSessionToSupabase(user: User): void {
  const client = getSupabaseAdminClient();
  if (!client) return;
  void client
    .from('cbt_users')
    .upsert(mapUserToRow(user), { onConflict: 'user_id' })
    .then(({ error }) => {
      if (error) console.warn('Supabase user session sync warning:', error.message);
    });
}

export function syncResponseToSupabase(resp: ExamResponse): void {
  const client = getSupabaseAdminClient();
  if (!client) return;
  void client
    .from('cbt_responses')
    .upsert(mapResponseToRow(resp), { onConflict: 'response_id' })
    .then(({ error }) => {
      if (error) console.warn('Supabase response sync warning:', error.message);
    });
}

export function syncViolationLogToSupabase(log: ViolationLog): void {
  const client = getSupabaseAdminClient();
  if (!client) return;
  void client
    .from('cbt_violation_logs')
    .upsert(
      {
        log_id: log.logID,
        user_id: log.userID,
        exam_id: log.examID,
        violation_count: Number(log.violationCount ?? 1),
        details: log.details ?? '',
        timestamp: log.timestamp ?? '',
      },
      { onConflict: 'log_id' }
    )
    .then(({ error }) => {
      if (error) console.warn('Supabase violation log sync warning:', error.message);
    });
}

export async function syncKarakterBatchToSupabase(list: KarakterEvaluation[]): Promise<void> {
  const client = getSupabaseAdminClient();
  if (!client || list.length === 0) return;
  await upsertInBatches(
    client,
    'sista_penilaian_karakter',
    list.map(mapKarakterToRow),
    'eval_id'
  );
}

export async function deleteKarakterFromSupabase(evalID: string): Promise<void> {
  const client = getSupabaseAdminClient();
  if (!client) return;
  const { error } = await client.from('sista_penilaian_karakter').delete().eq('eval_id', evalID);
  if (error) console.warn('Supabase karakter delete warning:', error.message);
}

export async function syncKarakterWeightsToSupabase(weights: KarakterWeightConfig): Promise<void> {
  const client = getSupabaseAdminClient();
  if (!client) return;
  const { error } = await client
    .from('cbt_config')
    .upsert(
      { key: 'karakter_weights', value: weights, updated_at: new Date().toISOString() },
      { onConflict: 'key' }
    );
  if (error) console.warn('Supabase weights sync warning:', error.message);
}

let syncTimer: ReturnType<typeof setTimeout> | null = null;
let syncRunning = false;
let syncPendingDb: DatabaseSchema | null = null;

export function scheduleDatabaseSyncToSupabase(db: DatabaseSchema): void {
  if (!isSupabaseEnvConfigured()) return;
  syncPendingDb = db;
  if (syncTimer) {
    clearTimeout(syncTimer);
  }
  syncTimer = setTimeout(() => {
    syncTimer = null;
    if (syncRunning || !syncPendingDb) return;
    const targetDb = syncPendingDb;
    syncPendingDb = null;
    syncRunning = true;
    void pushDatabaseToSupabase(targetDb)
      .catch((err) => {
        console.warn('Supabase background sync warning:', err instanceof Error ? err.message : err);
      })
      .finally(() => {
        syncRunning = false;
        if (syncPendingDb) {
          scheduleDatabaseSyncToSupabase(syncPendingDb);
        }
      });
  }, 1500);
}
