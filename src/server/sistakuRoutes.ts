import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import * as XLSX from 'xlsx';
import {
  buildRealStudentMetricsMap,
  exportDatabaseToWorkbook,
  getDb,
  getPaketRecapsFromWorksheets,
  hashPassword,
  hydrateDbFromSupabaseIfConfigured,
  parseWorkbookToDatabase,
  saveDb,
  syncWorkspaceWorksheetsIntoDb,
  verifyPassword,
} from './db.ts';
import {
  deleteKarakterFromSupabase,
  getSupabaseStatus,
  pullDatabaseFromSupabase,
  pushDatabaseToSupabase,
  SISTA_SUPABASE_SCHEMA_SQL,
  syncKarakterBatchToSupabase,
  syncKarakterWeightsToSupabase,
  syncResponseToSupabase,
  syncUserSessionToSupabase,
  syncViolationLogToSupabase,
} from './supabase.ts';
import { evaluateExamSubmission, stripHtml } from './grading.ts';
import { verifyAdminSessionToken } from './adminTokenRegistry.ts';
import {
  computeKarakterMetrics,
  DEFAULT_KARAKTER_WEIGHTS,
  KARAKTER_ASPEK_LIST,
  recalculateKarakterEvaluations,
  YANG_INI_CSV_HEADERS,
} from '../shared/karakterSpec.ts';
import type {
  AnswerMap,
  DashboardStats,
  Exam,
  ExamResponse,
  JodohPair,
  KarakterEvaluation,
  KarakterWeightConfig,
  Question,
  QuestionType,
  SafeUser,
  SanitizedQuestion,
  User,
} from '../types/sistaku.ts';

interface AuthRequest extends Request {
  authUser?: User;
  authToken?: string;
}

function isSafeHttpUrl(url: unknown): boolean {
  const s = String(url ?? '').trim();
  if (!s) return true;
  if (s.startsWith('/')) return !s.startsWith('//');
  try {
    const u = new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function toSafeUser(u: User, includeCardCode = false): SafeUser {
  return {
    userID: u.userID,
    nama: u.nama,
    role: u.role,
    class: u.class,
    isActive: u.isActive,
    ...(includeCardCode && u.role === 'Siswa' ? { examCardCode: u.examCardCode } : {}),
    gender: u.gender,
    nisn: u.nisn,
    phone: u.phone,
  };
}

function parseTeacherAssignments(assignmentsStr: string): Array<{ mapel: string; kelas: string }> {
  return String(assignmentsStr || '')
    .split(',')
    .map((rule) => rule.trim())
    .filter(Boolean)
    .map((rule) => {
      const [mapel, kelas] = rule.split(':').map((s) => s.trim().toLowerCase());
      return { mapel: mapel || '', kelas: kelas || '' };
    })
    .filter((r) => r.mapel && r.kelas);
}

function checkGuruExamAccess(user: User, exam: Exam): boolean {
  if (user.role === 'Admin') return true;
  if (user.role !== 'Guru') return false;
  const rules = parseTeacherAssignments(user.class);
  if (rules.length === 0) return false;
  const sub = String(exam.subject || exam.mapel || '').toLowerCase();
  const examClasses = String(exam.class || '')
    .split(',')
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);
  return rules.some(
    (r) =>
      (sub.includes(r.mapel) || r.mapel.includes(sub)) &&
      examClasses.some((ec) => ec === r.kelas || ec.includes(r.kelas))
  );
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const SESSION_COOKIE_NAME = 'sista_session';
const MAX_STAFF_SESSIONS = 50;
const SESSION_SECRET_PATH = path.resolve(process.cwd(), 'data', '.session_secret');
let cachedSessionSecret: string | null = null;
const revokedSessionTokens = new Set<string>();

function getSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16) {
    return process.env.SESSION_SECRET.trim();
  }
  if (cachedSessionSecret) return cachedSessionSecret;
  try {
    const dir = path.dirname(SESSION_SECRET_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    if (fs.existsSync(SESSION_SECRET_PATH)) {
      const existing = fs.readFileSync(SESSION_SECRET_PATH, 'utf8').trim();
      if (existing.length >= 32) {
        cachedSessionSecret = existing;
        return existing;
      }
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SESSION_SECRET_PATH, generated, 'utf8');
    cachedSessionSecret = generated;
    return generated;
  } catch {
    cachedSessionSecret = crypto.randomBytes(32).toString('hex');
    return cachedSessionSecret;
  }
}

function signSessionToken(userID: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userID, nonce: crypto.randomBytes(8).toString('hex') }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySignedSessionToken(token: string): string | null {
  if (!token || revokedSessionTokens.has(token)) return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!payload || !sig) return null;
  try {
    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(payload)
      .digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: unknown;
    };
    return typeof parsed.uid === 'string' && parsed.uid.trim() ? parsed.uid.trim() : null;
  } catch {
    return null;
  }
}

function parseCookie(req: Request, name: string): string {
  const raw = req.headers.cookie;
  if (!raw) return '';
  for (const part of raw.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(eqIdx + 1).trim());
      } catch {
        return part.slice(eqIdx + 1).trim();
      }
    }
  }
  return '';
}

function isHttpsRequest(req: Request): boolean {
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  const origin = String(req.headers.origin || '').toLowerCase();
  const referer = String(req.headers.referer || '').toLowerCase();
  return req.secure || proto.includes('https') || origin.startsWith('https://') || referer.startsWith('https://');
}

function setSessionCookie(req: Request, res: Response, token: string) {
  const https = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${10 * 365 * 24 * 60 * 60}`,
    https ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (https) {
    parts.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response) {
  const https = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    https ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (https) {
    parts.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function isSameOriginMutation(req: Request): boolean {
  const origin = req.headers.origin;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) return false;
    } catch {
      return false;
    }
  }
  return req.headers['x-requested-with'] === 'XMLHttpRequest' || Boolean(origin && host);
}

function userHasToken(u: User, token: string): boolean {
  if (!token) return false;
  if (u.sessionToken && u.sessionToken === token) return true;
  return Array.isArray(u.sessionTokens) && u.sessionTokens.includes(token);
}

function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const bearerToken = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const cookieToken = parseCookie(req, SESSION_COOKIE_NAME);
  const token = bearerToken || cookieToken;
  if (!token || revokedSessionTokens.has(token)) {
    res.status(401).json({ success: false, message: 'Silakan login terlebih dahulu.' });
    return;
  }
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase());
  if (!bearerToken && cookieToken && isMutation && !isSameOriginMutation(req)) {
    res.status(403).json({ success: false, message: 'Permintaan lintas domain ditolak.' });
    return;
  }
  const db = getDb();
  let user = db.users.find((u) => userHasToken(u, token));
  if (!user) {
    const signedUid = verifySignedSessionToken(token);
    if (signedUid) {
      user = db.users.find((u) => u.userID === signedUid);
    }
  }
  if (!user && bearerToken) {
    const verifiedAdmin = verifyAdminSessionToken(bearerToken);
    if (verifiedAdmin) {
      user =
        db.users.find(
          (u) => u.role === 'Admin' && u.isActive && u.userID.toLowerCase() === verifiedAdmin.username.toLowerCase()
        ) ||
        db.users.find((u) => u.role === 'Admin' && u.isActive) || {
          userID: verifiedAdmin.username || 'Superadmin',
          nama: verifiedAdmin.roleName || 'Administrator Utama',
          role: 'Admin',
          class: '',
          isActive: true,
          passwordHash: '',
        };
    }
  }
  if (!user) {
    clearSessionCookie(req, res);
    res.status(401).json({ success: false, message: 'Silakan login terlebih dahulu.' });
    return;
  }
  if (!user.isActive) {
    clearSessionCookie(req, res);
    res.status(403).json({ success: false, message: 'Akun Anda dinonaktifkan.' });
    return;
  }
  req.authUser = user;
  req.authToken = token;
  next();
}

function requireRoles(...roles: User['role'][]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.authUser || !roles.includes(req.authUser.role)) {
      res.status(403).json({ success: false, message: 'Anda tidak memiliki hak akses untuk fitur ini.' });
      return;
    }
    next();
  };
}

export interface SistakuRouteOptions {
  verifyErpCredentials?: (
    userId: string,
    password: string
  ) => Promise<
    | {
        ok: true;
        user: {
          userID: string;
          nama: string;
          role: 'Admin' | 'Guru' | 'Siswa';
          class: string;
          nisn?: string;
        };
      }
    | { ok: false; status?: number; message?: string }
  >;
}

function upsertVerifiedErpUserIntoCbtDb(
  verifiedUser: {
    userID: string;
    nama: string;
    role: 'Admin' | 'Guru' | 'Siswa';
    class: string;
    nisn?: string;
  },
  plainPassword: string
): User {
  const db = getDb();
  const idLower = verifiedUser.userID.trim().toLowerCase();
  const nisnLower = String(verifiedUser.nisn || '').trim().toLowerCase();

  let target = db.users.find(
    (u) =>
      u.userID.toLowerCase() === idLower ||
      (nisnLower && u.nisn && String(u.nisn).trim().toLowerCase() === nisnLower)
  );

  const nextHash = hashPassword(plainPassword);
  if (target) {
    target.nama = verifiedUser.nama || target.nama;
    target.role = verifiedUser.role || target.role;
    if (verifiedUser.class) target.class = verifiedUser.class;
    if (verifiedUser.nisn) target.nisn = verifiedUser.nisn;
    target.isActive = true;
    target.passwordHash = nextHash;
  } else {
    target = {
      userID: verifiedUser.userID,
      nama: verifiedUser.nama,
      role: verifiedUser.role,
      class: verifiedUser.class || '',
      isActive: true,
      passwordHash: nextHash,
      sessionToken: '',
      sessionTokens: [],
      ...(verifiedUser.nisn ? { nisn: verifiedUser.nisn } : {}),
    };
    db.users.push(target);
  }
  return target;
}

export function registerSistakuRoutes(app: express.Express, options?: SistakuRouteOptions) {
  setImmediate(() => {
    try {
      getDb();
      void hydrateDbFromSupabaseIfConfigured();
    } catch (e) {
      console.error('Background SISTAKU DB warm-up error:', e);
    }
  });

  // =========================================================================
  // 1. PUBLIC CONFIG & AUTHENTICATION
  // =========================================================================
  app.get('/api/config', (_req, res) => {
    const db = getDb();
    res.json({ success: true, data: db.config });
  });

  app.put('/api/config', requireAuth, requireRoles('Admin'), async (req: AuthRequest, res) => {
    const db = getDb();
    const body = req.body as Partial<typeof db.config>;
    if (body.app_logo && !isSafeHttpUrl(body.app_logo)) {
      res.status(400).json({ success: false, message: 'URL Logo tidak valid.' });
      return;
    }
    if (body.app_background && !isSafeHttpUrl(body.app_background)) {
      res.status(400).json({ success: false, message: 'URL Background tidak valid.' });
      return;
    }
    db.config = {
      ...db.config,
      app_name: String(body.app_name ?? db.config.app_name).trim() || db.config.app_name,
      app_subtitle: String(body.app_subtitle ?? db.config.app_subtitle).trim(),
      app_logo: String(body.app_logo ?? db.config.app_logo).trim(),
      app_background: String(body.app_background ?? db.config.app_background).trim(),
      show_exam_result:
        typeof body.show_exam_result === 'boolean' ? body.show_exam_result : db.config.show_exam_result,
      school_name: String(body.school_name ?? db.config.school_name ?? '').trim(),
      school_address: String(body.school_address ?? db.config.school_address ?? '').trim(),
      academic_year: String(body.academic_year ?? db.config.academic_year ?? '2026/2027').trim(),
    };
    await saveDb();
    res.json({ success: true, data: db.config, message: 'Konfigurasi berhasil disimpan.' });
  });

  app.get('/api/auth/bootstrap-status', (_req, res) => {
    const db = getDb();
    const hasAdmin = db.users.some((u) => u.role === 'Admin' && u.isActive);
    res.json({ success: true, needsAdminSetup: !hasAdmin });
  });

  app.post('/api/auth/claim-admin', async (req, res) => {
    const db = getDb();
    const hasAdmin = db.users.some((u) => u.role === 'Admin' && u.isActive);
    if (hasAdmin) {
      res.status(403).json({ success: false, message: 'Admin CBT sudah terdaftar. Silakan login seperti biasa.' });
      return;
    }

    const userId = String((req.body as { userId?: string })?.userId || 'Superadmin').trim();
    const password = String((req.body as { password?: string })?.password || '').trim();
    const nama = String((req.body as { nama?: string })?.nama || 'Administrator Utama').trim();

    if (!userId || userId.length < 3) {
      res.status(400).json({ success: false, message: 'User ID Admin minimal 3 karakter.' });
      return;
    }
    if (!password || password.length < 8) {
      res.status(400).json({ success: false, message: 'Kata sandi Admin awal minimal 8 karakter.' });
      return;
    }

    const token = signSessionToken(userId);
    const adminUser: User = {
      userID: userId,
      nama,
      role: 'Admin',
      class: '',
      isActive: true,
      passwordHash: hashPassword(password),
      sessionToken: token,
      sessionTokens: [token],
    };
    db.users.push(adminUser);
    await saveDb();
    void syncUserSessionToSupabase(adminUser);
    setSessionCookie(req, res, token);

    res.json({
      success: true,
      token,
      user: toSafeUser(adminUser),
      examData: null,
      viewResultsOnly: false,
      responseId: null,
      showExamResult: db.config.show_exam_result,
    });
  });

  app.post('/api/auth/login', async (req, res) => {
    const { userId, password, pinSesi, isAdminLogin } = req.body as {
      userId?: string;
      password?: string;
      pinSesi?: string;
      isAdminLogin?: boolean;
    };

    const inputId = String(userId ?? '').trim().toLowerCase();
    const inputPass = String(password ?? '').trim();

    if (!inputId || !inputPass) {
      res.status(400).json({ success: false, message: 'User ID dan Password wajib diisi.' });
      return;
    }

    const db = getDb();
    const rawUserId = String(userId ?? '').trim();
    let user = db.users.find(
      (u) =>
        u.userID.toLowerCase() === inputId ||
        (u.nisn && String(u.nisn).trim().toLowerCase() === inputId)
    );

    if (!user || !verifyPassword(inputPass, user.passwordHash)) {
      if (options?.verifyErpCredentials) {
        const erpResult = await options.verifyErpCredentials(rawUserId, inputPass).catch(() => null);
        if (erpResult && erpResult.ok) {
          user = upsertVerifiedErpUserIntoCbtDb(erpResult.user, inputPass);
        } else if (erpResult && erpResult.status === 403) {
          res.status(403).json({ success: false, message: erpResult.message || 'Akun dinonaktifkan.' });
          return;
        } else {
          res.status(401).json({ success: false, message: 'User ID atau Password salah.' });
          return;
        }
      } else {
        res.status(401).json({ success: false, message: 'User ID atau Password salah.' });
        return;
      }
    }

    if (!user.isActive) {
      res.status(403).json({ success: false, message: 'Akun Anda dinonaktifkan. Hubungi Admin.' });
      return;
    }

    if ((user.role === 'Admin' || user.role === 'Guru') && !isAdminLogin) {
      res.status(403).json({
        success: false,
        message: 'Harap centang "Login sebagai Admin / Guru" untuk akun staf.',
      });
      return;
    }

    if (user.role === 'Siswa' && isAdminLogin) {
      res.status(403).json({
        success: false,
        message: 'Siswa tidak boleh login melalui akses Admin / Guru.',
      });
      return;
    }

    let examData: Exam | null = null;
    let viewResultsOnly = false;
    let responseId: string | null = null;

    if (user.role === 'Siswa') {
      const pin = String(pinSesi ?? '').trim();
      if (!pin) {
        res.status(400).json({ success: false, message: 'Siswa wajib mengisi PIN Sesi Ujian.' });
        return;
      }

      const matchingExam = db.exams.find((ex) => {
        const allowedClasses = ex.class.split(',').map((c) => c.trim().toLowerCase());
        return ex.pin.trim().toLowerCase() === pin.toLowerCase() && allowedClasses.includes(user.class.trim().toLowerCase());
      });

      if (!matchingExam) {
        res.status(400).json({
          success: false,
          message: 'PIN salah, Kelas tidak sesuai, atau Ujian tidak ditemukan.',
        });
        return;
      }

      const now = new Date();
      const startObj = matchingExam.date ? new Date(matchingExam.date) : null;
      const endObj = matchingExam.endDate ? new Date(matchingExam.endDate) : null;

      if (matchingExam.status === 'Selesai') {
        viewResultsOnly = true;
      } else if (matchingExam.status !== 'Aktif') {
        res.status(400).json({ success: false, message: 'Sesi ujian belum diaktifkan oleh proktor.' });
        return;
      } else {
        if (startObj && !Number.isNaN(startObj.getTime()) && now < startObj) {
          res.status(400).json({ success: false, message: 'Ujian belum dimulai. Harap tunggu jadwal mulai.' });
          return;
        }
        if (endObj && !Number.isNaN(endObj.getTime()) && now > endObj) {
          matchingExam.status = 'Non-Aktif';
          await saveDb();
          res.status(400).json({ success: false, message: 'Waktu pelaksanaan ujian telah berakhir.' });
          return;
        }
      }

      const qCount = db.questions.filter((q) => q.examID === matchingExam.examID).length;
      examData = { ...matchingExam, questionCount: qCount };

      const existingResp = db.responses.find(
        (r) => r.userID === user.userID && r.examID === matchingExam.examID
      );
      if (existingResp) {
        responseId = existingResp.responseID;
        if (existingResp.status === 'Completed' || existingResp.status === 'Selesai') {
          viewResultsOnly = true;
        } else if (existingResp.status === 'Curang') {
          res.status(403).json({
            success: false,
            message:
              'AKSES DITOLAK: Akun Anda terkunci karena terdeteksi pelanggaran ujian. Hubungi Proktor untuk membuka kunci.',
          });
          return;
        }
      }
    }

    const token = signSessionToken(user.userID);
    const existingTokens = Array.isArray(user.sessionTokens)
      ? user.sessionTokens.filter(Boolean)
      : user.sessionToken
        ? [user.sessionToken]
        : [];
    const nextTokens = [...existingTokens.filter((t) => t !== token), token].slice(-MAX_STAFF_SESSIONS);
    user.sessionTokens = nextTokens;
    user.sessionToken = token;
    await saveDb(undefined, true);
    syncUserSessionToSupabase(user);
    setSessionCookie(req, res, token);

    res.json({
      success: true,
      token,
      user: toSafeUser(user, false),
      examData,
      viewResultsOnly,
      responseId,
      showExamResult: db.config.show_exam_result,
    });
  });

  app.post('/api/auth/logout', requireAuth, async (req: AuthRequest, res) => {
    if (req.authUser) {
      const currentToken = req.authToken || '';
      if (currentToken) revokedSessionTokens.add(currentToken);
      if (Array.isArray(req.authUser.sessionTokens)) {
        req.authUser.sessionTokens = req.authUser.sessionTokens.filter((t) => t && t !== currentToken);
      }
      if (req.authUser.sessionToken === currentToken) {
        req.authUser.sessionToken = req.authUser.sessionTokens?.[req.authUser.sessionTokens.length - 1] || '';
      }
      await saveDb(undefined, true);
      syncUserSessionToSupabase(req.authUser);
    }
    clearSessionCookie(req, res);
    res.json({ success: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    let examData: Exam | null = null;
    let viewResultsOnly = false;
    let responseId: string | null = null;

    let lockedOut = false;

    if (user.role === 'Siswa') {
      const studentResponses = db.responses.filter((r) => r.userID === user.userID);
      const latestInProgress = studentResponses.find((r) => r.status === 'In Progress');
      if (latestInProgress) {
        const matchedExam = db.exams.find((e) => e.examID === latestInProgress.examID);
        if (matchedExam) {
          const qCount = db.questions.filter((q) => q.examID === matchedExam.examID).length;
          examData = { ...matchedExam, questionCount: qCount };
          responseId = latestInProgress.responseID;
        }
      } else {
        const latestFinished = [...studentResponses]
          .sort((a, b) => new Date(b.submitTime || b.startTime || 0).getTime() - new Date(a.submitTime || a.startTime || 0).getTime())
          .find((r) => r.status === 'Completed' || r.status === 'Selesai' || r.status === 'Curang');
        if (latestFinished) {
          const matchedExam = db.exams.find((e) => e.examID === latestFinished.examID);
          const qCount = matchedExam ? db.questions.filter((q) => q.examID === matchedExam.examID).length : 0;
          examData = matchedExam ? { ...matchedExam, questionCount: qCount } : null;
          responseId = latestFinished.responseID;
          viewResultsOnly = true;
          lockedOut = latestFinished.status === 'Curang';
        }
      }
    }

    res.json({
      success: true,
      token: req.authToken,
      user: toSafeUser(user, false),
      config: db.config,
      examData,
      viewResultsOnly,
      lockedOut,
      responseId,
      showExamResult: db.config.show_exam_result,
    });
  });

  async function issueSessionForUser(req: Request, res: Response, user: User): Promise<string> {
    const token = signSessionToken(user.userID);
    const existingTokens = Array.isArray(user.sessionTokens)
      ? user.sessionTokens.filter(Boolean)
      : user.sessionToken
        ? [user.sessionToken]
        : [];
    user.sessionTokens = [...existingTokens.filter((t) => t !== token), token].slice(-MAX_STAFF_SESSIONS);
    user.sessionToken = token;
    await saveDb(undefined, true);
    syncUserSessionToSupabase(user);
    setSessionCookie(req, res, token);
    return token;
  }

  async function resolveStudentExamEntry(
    user: User,
    pinSesi: string
  ): Promise<
    | { ok: true; examData: Exam; viewResultsOnly: boolean; responseId: string | null }
    | { ok: false; status: number; message: string }
  > {
    const db = getDb();
    const pin = String(pinSesi ?? '').trim();
    if (!pin) {
      return { ok: false, status: 400, message: 'Siswa wajib mengisi PIN Sesi Ujian.' };
    }

    const userClass = user.class.trim().toLowerCase();
    const matchingExam = db.exams.find((ex) => {
      const allowedClasses = ex.class.split(',').map((c) => c.trim().toLowerCase());
      return ex.pin.trim().toLowerCase() === pin.toLowerCase() && allowedClasses.includes(userClass);
    });

    if (!matchingExam) {
      return {
        ok: false,
        status: 400,
        message: 'PIN salah, Kelas tidak sesuai, atau Ujian tidak ditemukan.',
      };
    }

    let viewResultsOnly = false;
    const now = new Date();
    const startObj = matchingExam.date ? new Date(matchingExam.date) : null;
    const endObj = matchingExam.endDate ? new Date(matchingExam.endDate) : null;

    if (matchingExam.status === 'Selesai') {
      viewResultsOnly = true;
    } else if (matchingExam.status !== 'Aktif') {
      return { ok: false, status: 400, message: 'Sesi ujian belum diaktifkan oleh proktor.' };
    } else {
      if (startObj && !Number.isNaN(startObj.getTime()) && now < startObj) {
        return { ok: false, status: 400, message: 'Ujian belum dimulai. Harap tunggu jadwal mulai.' };
      }
      if (endObj && !Number.isNaN(endObj.getTime()) && now > endObj) {
        matchingExam.status = 'Non-Aktif';
        await saveDb();
        return { ok: false, status: 400, message: 'Waktu pelaksanaan ujian telah berakhir.' };
      }
    }

    const qCount = db.questions.filter((q) => q.examID === matchingExam.examID).length;
    const examData: Exam = { ...matchingExam, questionCount: qCount };
    let responseId: string | null = null;

    const existingResp = db.responses.find(
      (r) => r.userID === user.userID && r.examID === matchingExam.examID
    );
    if (existingResp) {
      responseId = existingResp.responseID;
      if (existingResp.status === 'Completed' || existingResp.status === 'Selesai') {
        viewResultsOnly = true;
      } else if (existingResp.status === 'Curang') {
        return {
          ok: false,
          status: 403,
          message:
            'AKSES DITOLAK: Akun Anda terkunci karena terdeteksi pelanggaran ujian. Hubungi Proktor untuk membuka kunci.',
        };
      }
    }

    return { ok: true, examData, viewResultsOnly, responseId };
  }

  app.post('/api/auth/erp-sso', async (req, res) => {
    const db = getDb();
    const header = String(req.headers.authorization || '');
    const bearerToken = header.startsWith('Bearer ') ? header.slice(7).trim() : '';

    // Jalur A: Verifikasi ERP Admin Bearer Token kriptografis
    if (bearerToken) {
      const verifiedAdmin = verifyAdminSessionToken(bearerToken);
      if (verifiedAdmin) {
        let adminUser =
          db.users.find(
            (u) => u.role === 'Admin' && u.isActive && u.userID.toLowerCase() === verifiedAdmin.username.toLowerCase()
          ) || db.users.find((u) => u.role === 'Admin' && u.isActive);

        if (!adminUser) {
          adminUser = {
            userID: verifiedAdmin.username || 'Superadmin',
            nama: verifiedAdmin.roleName || 'Administrator Utama',
            role: 'Admin',
            class: '',
            isActive: true,
            passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
            sessionToken: '',
            sessionTokens: [],
          };
          db.users.push(adminUser);
        }

        const token = await issueSessionForUser(req, res, adminUser);
        res.json({
          success: true,
          token,
          user: toSafeUser(adminUser, false),
          examData: null,
          viewResultsOnly: false,
          responseId: null,
          showExamResult: db.config.show_exam_result,
        });
        return;
      }
    }

    // Jalur B: Verifikasi kredensial User ID / NISN + Password terhadap db.users dan master ERP SISTA ROMBEL
    const { userId, password } = (req.body || {}) as { userId?: string; password?: string };
    const rawUserId = String(userId ?? '').trim();
    const idLower = rawUserId.toLowerCase();
    const passClean = String(password ?? '').trim();
    if (!idLower || !passClean) {
      res.status(401).json({ success: false, message: 'Sesi SSO tidak valid atau kredensial belum lengkap.' });
      return;
    }

    let matchedUser = db.users.find(
      (u) =>
        u.userID.toLowerCase() === idLower ||
        (u.nisn && String(u.nisn).trim().toLowerCase() === idLower)
    );
    if (!matchedUser || !verifyPassword(passClean, matchedUser.passwordHash)) {
      if (options?.verifyErpCredentials) {
        const erpResult = await options.verifyErpCredentials(rawUserId, passClean).catch(() => null);
        if (erpResult && erpResult.ok) {
          matchedUser = upsertVerifiedErpUserIntoCbtDb(erpResult.user, passClean);
        } else if (erpResult && erpResult.status === 403) {
          res.status(403).json({ success: false, message: erpResult.message || 'Akun Anda dinonaktifkan.' });
          return;
        } else {
          res.status(401).json({ success: false, message: 'Kredensial SSO tidak cocok dengan akun SISTA ROMBEL / CBT.' });
          return;
        }
      } else {
        res.status(401).json({ success: false, message: 'Kredensial SSO tidak cocok dengan akun CBT.' });
        return;
      }
    }
    if (!matchedUser.isActive) {
      res.status(403).json({ success: false, message: 'Akun Anda dinonaktifkan. Hubungi Admin.' });
      return;
    }

    const token = await issueSessionForUser(req, res, matchedUser);
    let examData: Exam | null = null;
    let viewResultsOnly = false;
    let responseId: string | null = null;

    if (matchedUser.role === 'Siswa') {
      const inProgress = db.responses.find((r) => r.userID === matchedUser.userID && r.status === 'In Progress');
      if (inProgress) {
        const matchedExam = db.exams.find((e) => e.examID === inProgress.examID);
        if (matchedExam) {
          const qCount = db.questions.filter((q) => q.examID === matchedExam.examID).length;
          examData = { ...matchedExam, questionCount: qCount };
          responseId = inProgress.responseID;
        }
      }
    }

    res.json({
      success: true,
      token,
      user: toSafeUser(matchedUser, false),
      examData,
      viewResultsOnly,
      responseId,
      showExamResult: db.config.show_exam_result,
    });
  });

  app.get('/api/student/available-exams', requireAuth, requireRoles('Siswa'), (req: AuthRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const stuClassLower = user.class.trim().toLowerCase();

    const qCountMap = new Map<string, number>();
    for (const q of db.questions) {
      qCountMap.set(q.examID, (qCountMap.get(q.examID) || 0) + 1);
    }

    const respByExam = new Map<string, ExamResponse>();
    for (const r of db.responses) {
      if (r.userID === user.userID) {
        respByExam.set(r.examID, r);
      }
    }

    const exams = db.exams
      .filter((ex) => {
        const allowed = ex.class.split(',').map((c) => c.trim().toLowerCase());
        return allowed.includes(stuClassLower);
      })
      .map((ex) => {
        const resp = respByExam.get(ex.examID);
        const isCompleted = Boolean(resp && (resp.status === 'Completed' || resp.status === 'Selesai'));
        const isLockedOut = Boolean(resp && resp.status === 'Curang');
        const inProgress = Boolean(resp && resp.status === 'In Progress');
        return {
          examID: ex.examID,
          subject: ex.subject,
          class: ex.class,
          date: ex.date,
          endDate: ex.endDate,
          duration: ex.duration,
          status: ex.status,
          kkm: ex.kkm,
          jenisUjian: ex.jenisUjian,
          questionCount: qCountMap.get(ex.examID) || 0,
          responseId: resp?.responseID || null,
          responseStatus: resp?.status || null,
          isCompleted,
          isLockedOut,
          inProgress,
        };
      });

    res.json({ success: true, exams });
  });

  app.post('/api/auth/enter-exam', requireAuth, requireRoles('Siswa'), async (req: AuthRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const pinSesi = String((req.body as { pinSesi?: string })?.pinSesi || '').trim();
    const result = await resolveStudentExamEntry(user, pinSesi);
    if (result.ok === false) {
      res.status(result.status).json({ success: false, message: result.message });
      return;
    }

    res.json({
      success: true,
      token: req.authToken,
      user: toSafeUser(user, false),
      examData: result.examData,
      viewResultsOnly: result.viewResultsOnly,
      responseId: result.responseId,
      showExamResult: db.config.show_exam_result,
    });
  });

  // =========================================================================
  // 2. DASHBOARD & ACTIVITY LOGS
  // =========================================================================
  app.get('/api/dashboard', requireAuth, requireRoles('Admin', 'Guru'), (_req, res) => {
    const db = getDb();
    const siswa = db.users.filter((u) => u.role === 'Siswa');
    const siswaAktif = siswa.filter((u) => u.isActive).length;
    const ujianAktif = db.exams.filter((e) => e.status === 'Aktif').length;

    const lakiLaki = siswa.filter((u) => String(u.gender || '').toUpperCase() === 'L').length;
    const perempuan = siswa.filter((u) => String(u.gender || '').toUpperCase() === 'P').length;

    const totalPenilaianKarakter = db.karakterEvaluations.length;
    const rataRataNilaiKeseluruhan =
      totalPenilaianKarakter > 0
        ? Math.round(
            (db.karakterEvaluations.reduce((acc, k) => acc + Number(k.nilaiKeseluruhan || 0), 0) /
              totalPenilaianKarakter) *
              100
          ) / 100
        : 0;

    const stats: DashboardStats = {
      totalSiswa: siswa.length,
      siswaAktif,
      lakiLaki,
      perempuan,
      totalPenilaianKarakter,
      rataRataNilaiKeseluruhan,
      ujianAktif,
      totalUjian: db.exams.length,
      totalSoal: db.questions.length,
    };

    const userMap = new Map(db.users.map((u) => [u.userID, u]));
    const examMap = new Map(db.exams.map((e) => [e.examID, e]));

    const recentLogs = [...db.logs]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 15)
      .map((l) => ({
        ...l,
        studentName: userMap.get(l.userID)?.nama || l.userID,
        examSubject: examMap.get(l.examID)?.subject || l.examID,
      }));

    const recentSubmissions = [...db.responses]
      .sort((a, b) => new Date(b.submitTime || b.startTime).getTime() - new Date(a.submitTime || a.startTime).getTime())
      .slice(0, 10)
      .map((r) => ({
        responseID: r.responseID,
        userID: r.userID,
        studentName: userMap.get(r.userID)?.nama || r.userID,
        studentClass: userMap.get(r.userID)?.class || '-',
        examID: r.examID,
        examSubject: examMap.get(r.examID)?.subject || r.examID,
        score: r.score,
        status: r.status,
        submitTime: r.submitTime || r.startTime,
      }));

    res.json({ success: true, stats, recentLogs, recentSubmissions });
  });

  app.get('/api/logs', requireAuth, requireRoles('Admin', 'Guru'), (req: AuthRequest, res) => {
    const db = getDb();
    const rawLimit = Number(req.query.limit);
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(200, Math.floor(rawLimit)) : 50;

    const visibleExams = db.exams.filter((e) =>
      req.authUser!.role === 'Admin' ? true : checkGuruExamAccess(req.authUser!, e)
    );
    const visibleExamIds = new Set(visibleExams.map((e) => e.examID));
    const userMap = new Map(db.users.map((u) => [u.userID, u]));
    const examMap = new Map(db.exams.map((e) => [e.examID, e]));

    const logs = [...db.logs]
      .filter((l) => req.authUser!.role === 'Admin' || visibleExamIds.has(l.examID))
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, limit)
      .map((l) => ({
        ...l,
        studentName: userMap.get(l.userID)?.nama || l.userID,
        studentClass: userMap.get(l.userID)?.class || '-',
        examSubject: examMap.get(l.examID)?.subject || l.examID,
      }));

    res.json({ success: true, data: logs });
  });

  // =========================================================================
  // 3. EXAMS CRUD
  // =========================================================================
  app.get('/api/exams', requireAuth, requireRoles('Admin', 'Guru'), (req: AuthRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const qCounts = new Map<string, number>();
    for (const q of db.questions) {
      qCounts.set(q.examID, (qCounts.get(q.examID) || 0) + 1);
    }
    const rCounts = new Map<string, number>();
    for (const r of db.responses) {
      rCounts.set(r.examID, (rCounts.get(r.examID) || 0) + 1);
    }

    const filtered = db.exams
      .filter((e) => (user.role === 'Admin' ? true : checkGuruExamAccess(user, e)))
      .map((e) => ({
        ...e,
        questionCount: qCounts.get(e.examID) || 0,
        responseCount: rCounts.get(e.examID) || 0,
      }));

    res.json({ success: true, data: filtered });
  });

  app.post('/api/exams', requireAuth, requireRoles('Admin', 'Guru'), async (req: AuthRequest, res) => {
    const db = getDb();
    const b = req.body as Partial<Exam>;
    if (!b.subject || !b.class || !b.pin) {
      res.status(400).json({ success: false, message: 'Mapel, Kelas, dan PIN wajib diisi.' });
      return;
    }

    const examID = b.examID?.trim() || `EXM-${Date.now().toString().slice(-6)}`;
    if (db.exams.some((e) => e.examID === examID)) {
      res.status(400).json({ success: false, message: 'ExamID sudah terdaftar.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const nextWeekIso = new Date(Date.now() + 7 * 86400 * 1000).toISOString();

    const newExam: Exam = {
      examID,
      subject: String(b.subject).trim(),
      class: String(b.class).trim(),
      date: b.date || nowIso,
      endDate: b.endDate || nextWeekIso,
      duration: Number(b.duration) || 60,
      pin: String(b.pin).trim(),
      status: b.status || 'Aktif',
      shuffleConfig: b.shuffleConfig || {
        PG: false,
        PG_KOMPLEKS: false,
        BS: false,
        JODOH: false,
        Isian: false,
        Esai: false,
      },
      mapel: b.mapel || String(b.subject).trim(),
      jenisUjian: b.jenisUjian || 'Sumatif Akhir Semester (SAS)',
      jamMulai: b.jamMulai || '07:30',
      jamSelesai: b.jamSelesai || '12:00',
      kkm: Number(b.kkm) || 75,
      tahunAjaran: b.tahunAjaran || db.config.academic_year || '2026/2027',
      semester: b.semester || 'Ganjil',
      jenjang: b.jenjang || '',
      batasPelanggaran: Number(b.batasPelanggaran) || 3,
    };

    if (req.authUser!.role === 'Guru' && !checkGuruExamAccess(req.authUser!, newExam)) {
      res.status(403).json({ success: false, message: 'Anda tidak memiliki izin untuk mapel/kelas tersebut.' });
      return;
    }

    db.exams.unshift(newExam);
    await saveDb();
    res.json({ success: true, data: { ...newExam, questionCount: 0 }, message: 'Jadwal ujian berhasil dibuat.' });
  });

  app.put('/api/exams/:examId', requireAuth, requireRoles('Admin', 'Guru'), async (req: AuthRequest, res) => {
    const db = getDb();
    const idx = db.exams.findIndex((e) => e.examID === req.params.examId);
    if (idx === -1) {
      res.status(404).json({ success: false, message: 'Ujian tidak ditemukan.' });
      return;
    }
    const existing = db.exams[idx];
    if (!checkGuruExamAccess(req.authUser!, existing)) {
      res.status(403).json({ success: false, message: 'Tidak memiliki akses mengubah ujian ini.' });
      return;
    }

    const b = req.body as Partial<Exam>;
    db.exams[idx] = {
      ...existing,
      ...b,
      examID: existing.examID,
      duration: b.duration !== undefined ? Number(b.duration) || 60 : existing.duration,
      kkm: b.kkm !== undefined ? Number(b.kkm) || 75 : existing.kkm,
      batasPelanggaran:
        b.batasPelanggaran !== undefined ? Number(b.batasPelanggaran) || 3 : existing.batasPelanggaran,
    };
    await saveDb();
    res.json({ success: true, data: db.exams[idx], message: 'Jadwal ujian berhasil diperbarui.' });
  });

  app.delete('/api/exams/:examId', requireAuth, requireRoles('Admin', 'Guru'), async (req: AuthRequest, res) => {
    const db = getDb();
    const exam = db.exams.find((e) => e.examID === req.params.examId);
    if (!exam) {
      res.status(404).json({ success: false, message: 'Ujian tidak ditemukan.' });
      return;
    }
    if (!checkGuruExamAccess(req.authUser!, exam)) {
      res.status(403).json({ success: false, message: 'Tidak memiliki akses menghapus ujian ini.' });
      return;
    }
    db.exams = db.exams.filter((e) => e.examID !== req.params.examId);
    db.questions = db.questions.filter((q) => q.examID !== req.params.examId);
    await saveDb();
    res.json({ success: true, message: 'Ujian dan soal terkait berhasil dihapus.' });
  });

  // =========================================================================
  // 4. BANK SOAL (QUESTIONS CRUD, COPY, BULK IMPORT/DELETE)
  // =========================================================================
  app.get('/api/questions/:examId', requireAuth, requireRoles('Admin', 'Guru'), (req: AuthRequest, res) => {
    const db = getDb();
    const exam = db.exams.find((e) => e.examID === req.params.examId);
    if (!exam) {
      res.status(404).json({ success: false, message: 'Ujian tidak ditemukan.' });
      return;
    }
    if (!checkGuruExamAccess(req.authUser!, exam)) {
      res.status(403).json({ success: false, message: 'Tidak memiliki akses ke bank soal ini.' });
      return;
    }
    const questions = db.questions.filter((q) => q.examID === req.params.examId);
    res.json({ success: true, data: questions });
  });

  app.post('/api/questions', requireAuth, requireRoles('Admin', 'Guru'), async (req: AuthRequest, res) => {
    const db = getDb();
    const b = req.body as Partial<Question>;
    const exam = db.exams.find((e) => e.examID === b.examID);
    if (!exam) {
      res.status(404).json({ success: false, message: 'Ujian tujuan tidak ditemukan.' });
      return;
    }
    if (!checkGuruExamAccess(req.authUser!, exam)) {
      res.status(403).json({ success: false, message: 'Akses ditolak.' });
      return;
    }
    if (b.imageURL && !isSafeHttpUrl(b.imageURL)) {
      res.status(400).json({ success: false, message: 'URL gambar tidak valid.' });
      return;
    }

    const q: Question = {
      questionID: `Q-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 90 + 10)}`,
      examID: exam.examID,
      type: (b.type || 'PG') as QuestionType,
      content: String(b.content || ''),
      imageURL: String(b.imageURL || '').trim(),
      options: Array.isArray(b.options) ? b.options : [],
      correctAnswer: b.correctAnswer ?? '',
      isRequired: b.isRequired !== false,
      point: Number(b.point) > 0 ? Number(b.point) : 10,
      mapel: exam.subject,
    };
    db.questions.push(q);
    await saveDb();
    res.json({ success: true, data: q, message: 'Soal berhasil ditambahkan.' });
  });

  app.put('/api/questions/:questionId', requireAuth, requireRoles('Admin', 'Guru'), async (req: AuthRequest, res) => {
    const db = getDb();
    const idx = db.questions.findIndex((q) => q.questionID === req.params.questionId);
    if (idx === -1) {
      res.status(404).json({ success: false, message: 'Soal tidak ditemukan.' });
      return;
    }
    const existing = db.questions[idx];
    const exam = db.exams.find((e) => e.examID === existing.examID);
    if (exam && !checkGuruExamAccess(req.authUser!, exam)) {
      res.status(403).json({ success: false, message: 'Akses ditolak.' });
      return;
    }
    const b = req.body as Partial<Question>;
    if (b.imageURL && !isSafeHttpUrl(b.imageURL)) {
      res.status(400).json({ success: false, message: 'URL gambar tidak valid.' });
      return;
    }
    db.questions[idx] = {
      ...existing,
      type: (b.type ?? existing.type) as QuestionType,
      content: b.content !== undefined ? String(b.content) : existing.content,
      imageURL: b.imageURL !== undefined ? String(b.imageURL).trim() : existing.imageURL,
      options: b.options !== undefined ? b.options : existing.options,
      correctAnswer: b.correctAnswer !== undefined ? b.correctAnswer : existing.correctAnswer,
      isRequired: b.isRequired !== undefined ? Boolean(b.isRequired) : existing.isRequired,
      point: b.point !== undefined && Number(b.point) > 0 ? Number(b.point) : existing.point,
    };
    await saveDb();
    res.json({ success: true, data: db.questions[idx], message: 'Soal berhasil diperbarui.' });
  });

  app.delete('/api/questions/:questionId', requireAuth, requireRoles('Admin', 'Guru'), async (req: AuthRequest, res) => {
    const db = getDb();
    const q = db.questions.find((item) => item.questionID === req.params.questionId);
    if (!q) {
      res.status(404).json({ success: false, message: 'Soal tidak ditemukan.' });
      return;
    }
    const exam = db.exams.find((e) => e.examID === q.examID);
    if (exam && !checkGuruExamAccess(req.authUser!, exam)) {
      res.status(403).json({ success: false, message: 'Akses ditolak.' });
      return;
    }
    db.questions = db.questions.filter((item) => item.questionID !== req.params.questionId);
    await saveDb();
    res.json({ success: true, message: 'Soal dihapus.' });
  });

  app.post('/api/questions/bulk-delete', requireAuth, requireRoles('Admin', 'Guru'), async (req: AuthRequest, res) => {
    const { ids } = req.body as { ids?: string[] };
    if (!Array.isArray(ids) || ids.length === 0) {
      res.status(400).json({ success: false, message: 'Pilih soal terlebih dahulu.' });
      return;
    }
    const db = getDb();
    const idSet = new Set(ids);
    let removed = 0;
    db.questions = db.questions.filter((q) => {
      if (!idSet.has(q.questionID)) return true;
      const exam = db.exams.find((e) => e.examID === q.examID);
      if (exam && !checkGuruExamAccess(req.authUser!, exam)) return true;
      removed++;
      return false;
    });
    await saveDb();
    res.json({ success: true, removed, message: `${removed} soal berhasil dihapus.` });
  });

  app.post('/api/questions/import-bulk', requireAuth, requireRoles('Admin', 'Guru'), async (req: AuthRequest, res) => {
    const { examID, questions } = req.body as {
      examID?: string;
      questions?: Array<Partial<Question>>;
    };
    const db = getDb();
    const exam = db.exams.find((e) => e.examID === examID);
    if (!exam) {
      res.status(404).json({ success: false, message: 'Ujian tujuan tidak ditemukan.' });
      return;
    }
    if (!checkGuruExamAccess(req.authUser!, exam)) {
      res.status(403).json({ success: false, message: 'Akses ditolak.' });
      return;
    }
    if (!Array.isArray(questions) || questions.length === 0) {
      res.status(400).json({ success: false, message: 'Data soal kosong.' });
      return;
    }
    const created: Question[] = questions.map((item, idx) => ({
      questionID: `Q-${Date.now().toString().slice(-6)}-${idx + 1}`,
      examID: exam.examID,
      type: (item.type || 'PG') as QuestionType,
      content: String(item.content || ''),
      imageURL: isSafeHttpUrl(item.imageURL) ? String(item.imageURL || '').trim() : '',
      options: Array.isArray(item.options) ? item.options : [],
      correctAnswer: item.correctAnswer ?? '',
      isRequired: item.isRequired !== false,
      point: Number(item.point) > 0 ? Number(item.point) : 10,
      mapel: exam.subject,
    }));
    db.questions.push(...created);
    await saveDb();
    res.json({ success: true, count: created.length, message: `${created.length} soal berhasil diimpor.` });
  });

  app.post('/api/questions/copy', requireAuth, requireRoles('Admin', 'Guru'), async (req: AuthRequest, res) => {
    const { sourceExamId, destinationExamId } = req.body as {
      sourceExamId?: string;
      destinationExamId?: string;
    };
    const db = getDb();
    const dest = db.exams.find((e) => e.examID === destinationExamId);
    if (!dest) {
      res.status(404).json({ success: false, message: 'Ujian tujuan tidak ditemukan.' });
      return;
    }
    if (!checkGuruExamAccess(req.authUser!, dest)) {
      res.status(403).json({ success: false, message: 'Akses ditolak.' });
      return;
    }
    const srcQuestions = db.questions.filter((q) => q.examID === sourceExamId);
    if (srcQuestions.length === 0) {
      res.status(400).json({ success: false, message: 'Ujian sumber tidak memiliki soal.' });
      return;
    }
    const cloned = srcQuestions.map((q, idx) => ({
      ...q,
      questionID: `Q-${Date.now().toString().slice(-6)}-${idx + 1}`,
      examID: dest.examID,
      mapel: dest.subject,
    }));
    db.questions.push(...cloned);
    await saveDb();
    res.json({ success: true, count: cloned.length, message: `${cloned.length} soal berhasil disalin.` });
  });

  app.post('/api/questions/import-form', requireAuth, requireRoles('Admin', 'Guru'), async (req: AuthRequest, res) => {
    const { examID, formUrl } = req.body as { examID?: string; formUrl?: string };
    const db = getDb();
    const exam = db.exams.find((e) => e.examID === examID);
    if (!exam) {
      res.status(404).json({ success: false, message: 'Ujian tujuan tidak ditemukan.' });
      return;
    }
    if (!checkGuruExamAccess(req.authUser!, exam)) {
      res.status(403).json({ success: false, message: 'Akses ditolak.' });
      return;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(String(formUrl || '').trim());
    } catch {
      res.status(400).json({ success: false, message: 'Format URL Google Form tidak valid.' });
      return;
    }

    if (
      parsedUrl.protocol !== 'https:' ||
      parsedUrl.hostname !== 'docs.google.com' ||
      !parsedUrl.pathname.startsWith('/forms/')
    ) {
      res.status(400).json({
        success: false,
        message: 'Hanya URL publik Google Form (https://docs.google.com/forms/...) yang diizinkan.',
      });
      return;
    }

    if (parsedUrl.pathname.includes('/edit')) {
      parsedUrl.pathname = parsedUrl.pathname.replace(/\/edit.*$/, '/viewform');
    } else if (!parsedUrl.pathname.endsWith('/viewform') && !parsedUrl.pathname.includes('/d/e/')) {
      parsedUrl.pathname = `${parsedUrl.pathname.replace(/\/+$/, '')}/viewform`;
    }

    try {
      let currentUrl = parsedUrl.toString();
      let html = '';
      for (let hop = 0; hop < 3; hop++) {
        const resp = await fetch(currentUrl, {
          redirect: 'manual',
          signal: AbortSignal.timeout(10000),
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SistaCBTImporter/1.0)' },
        });
        if (resp.status >= 300 && resp.status < 400) {
          const loc = resp.headers.get('location');
          if (!loc) break;
          const nextUrl = new URL(loc, currentUrl);
          if (nextUrl.protocol !== 'https:' || nextUrl.hostname !== 'docs.google.com') {
            res.status(400).json({
              success: false,
              message: 'Google Form mengarah ke halaman login/non-publik. Pastikan Form disetel Publik ("Siapa saja yang memiliki link") lalu gunakan link /viewform.',
            });
            return;
          }
          currentUrl = nextUrl.toString();
          continue;
        }
        if (!resp.ok) {
          res.status(400).json({
            success: false,
            message: `Gagal mengakses Google Form (HTTP ${resp.status}). Pastikan link form bersifat publik.`,
          });
          return;
        }
        html = await resp.text();
        break;
      }

      const marker = 'FB_PUBLIC_LOAD_DATA_';
      const markerIdx = html.indexOf(marker);
      if (markerIdx === -1) {
        res.status(400).json({
          success: false,
          message: 'Struktur soal tidak ditemukan (kemungkinan Form terkunci/perlu login Google). Gunakan fitur Paste Cepat atau Import Excel.',
        });
        return;
      }
      const eqIdx = html.indexOf('=', markerIdx);
      const scriptEndIdx = html.indexOf('</script>', eqIdx);
      if (eqIdx === -1 || scriptEndIdx === -1) {
        res.status(400).json({ success: false, message: 'Gagal membaca metadata Google Form.' });
        return;
      }

      let rawJson = html.slice(eqIdx + 1, scriptEndIdx).trim();
      if (rawJson.endsWith(';')) rawJson = rawJson.slice(0, -1).trim();

      const loadData = JSON.parse(rawJson) as unknown[];
      const formBody = Array.isArray(loadData) && Array.isArray(loadData[1]) ? (loadData[1] as unknown[]) : [];
      const rawItems = Array.isArray(formBody[1]) ? (formBody[1] as unknown[]) : [];

      const imported: Question[] = [];
      for (let idx = 0; idx < rawItems.length; idx++) {
        const item = rawItems[idx];
        if (!Array.isArray(item)) continue;
        const title = String(item[1] ?? '').trim();
        const typeCode = Number(item[3]);
        const answerMeta = Array.isArray(item[4]) && Array.isArray(item[4][0]) ? (item[4][0] as unknown[]) : null;
        if (!title || !answerMeta) continue;

        let qType: QuestionType | null = null;
        let options: string[] = [];
        if (typeCode === 2) {
          qType = 'PG';
          const optArr = Array.isArray(answerMeta[1]) ? (answerMeta[1] as unknown[]) : [];
          options = optArr.map((o) => (Array.isArray(o) ? String(o[0] ?? '').trim() : '')).filter(Boolean);
        } else if (typeCode === 4) {
          qType = 'PG_KOMPLEKS';
          const optArr = Array.isArray(answerMeta[1]) ? (answerMeta[1] as unknown[]) : [];
          options = optArr.map((o) => (Array.isArray(o) ? String(o[0] ?? '').trim() : '')).filter(Boolean);
        } else if (typeCode === 0) {
          qType = 'Isian';
        } else if (typeCode === 1) {
          qType = 'Esai';
        }
        if (!qType) continue;

        imported.push({
          questionID: `Q-${Date.now().toString().slice(-6)}-${idx + 1}`,
          examID: exam.examID,
          type: qType,
          content: title,
          imageURL: '',
          options,
          correctAnswer: qType === 'PG_KOMPLEKS' ? [] : '',
          isRequired: Boolean(answerMeta[2] ?? true),
          point: 10,
          mapel: exam.subject,
        });
      }

      if (imported.length === 0) {
        res.status(400).json({
          success: false,
          message: 'Tidak ada item pertanyaan yang didukung ditemukan dalam Google Form tersebut.',
        });
        return;
      }

      db.questions.push(...imported);
      await saveDb();
      res.json({
        success: true,
        count: imported.length,
        message: `${imported.length} soal berhasil diimpor dari Google Form. Harap lengkapi kunci jawaban.`,
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        message: err instanceof Error ? `Gagal mengimpor Google Form: ${err.message}` : 'Gagal membaca Google Form.',
      });
    }
  });

  // =========================================================================
  // 5. STUDENT EXAM SESSION ENGINE (SANITIZED QUESTIONS, SYNC, VIOLATION, SUBMIT, RESULT)
  // =========================================================================
  app.get('/api/exam-session/:examId/start', requireAuth, requireRoles('Siswa'), async (req: AuthRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const exam = db.exams.find((e) => e.examID === req.params.examId);
    if (!exam) {
      res.status(404).json({ success: false, message: 'Ujian tidak ditemukan.' });
      return;
    }

    const allowedClasses = exam.class.split(',').map((c) => c.trim().toLowerCase());
    if (!allowedClasses.includes(user.class.trim().toLowerCase())) {
      res.status(403).json({ success: false, message: 'Kelas Anda tidak terdaftar untuk ujian ini.' });
      return;
    }

    let resp = db.responses.find((r) => r.userID === user.userID && r.examID === exam.examID);
    if (resp) {
      if (resp.status === 'Completed' || resp.status === 'Selesai') {
        res.status(409).json({
          success: false,
          alreadyCompleted: true,
          viewResultsOnly: true,
          responseId: resp.responseID,
          showExamResult: db.config.show_exam_result,
          message: 'Anda sudah menyelesaikan ujian ini. Ujian terkunci dan tidak dapat dibuka ulang.',
        });
        return;
      }
      if (resp.status === 'Curang') {
        res.status(403).json({
          success: false,
          locked: true,
          responseId: resp.responseID,
          message: 'AKSES DITOLAK: Anda didiskualifikasi karena pelanggaran.',
        });
        return;
      }
    } else {
      resp = {
        responseID: `RSP-${Date.now()}`,
        userID: user.userID,
        examID: exam.examID,
        answers: {},
        score: 0,
        startTime: new Date().toISOString(),
        submitTime: '',
        status: 'In Progress',
        violationCount: 0,
      };
      db.responses.push(resp);
      await saveDb(undefined, true);
      syncResponseToSupabase(resp);
    }

    const rawQuestions = db.questions.filter((q) => q.examID === exam.examID);
    const byType: Record<QuestionType, Question[]> = {
      PG: [],
      PG_KOMPLEKS: [],
      BS: [],
      JODOH: [],
      Isian: [],
      Esai: [],
    };
    for (const q of rawQuestions) {
      byType[q.type].push(q);
    }

    const sc = exam.shuffleConfig;
    const ordered = [
      ...(sc.PG ? shuffleArray(byType.PG) : byType.PG),
      ...(sc.PG_KOMPLEKS ? shuffleArray(byType.PG_KOMPLEKS) : byType.PG_KOMPLEKS),
      ...(sc.BS ? shuffleArray(byType.BS) : byType.BS),
      ...(sc.JODOH ? shuffleArray(byType.JODOH) : byType.JODOH),
      ...(sc.Isian ? shuffleArray(byType.Isian) : byType.Isian),
      ...(sc.Esai ? shuffleArray(byType.Esai) : byType.Esai),
    ];

    // Sanitize: never send correctAnswer to student!
    const sanitized: SanitizedQuestion[] = ordered.map((q) => {
      if (q.type === 'JODOH') {
        const rawPairs = Array.isArray(q.options) ? (q.options as JodohPair[]) : [];
        const activePairs = rawPairs.filter((p) => stripHtml(p?.q).trim() !== '');
        const allChoices = Array.from(
          new Set(rawPairs.map((p) => String(p?.a ?? '').trim()).filter(Boolean))
        );
        return {
          questionID: q.questionID,
          examID: q.examID,
          type: q.type,
          content: q.content,
          imageURL: q.imageURL,
          options: activePairs,
          jodohChoices: shuffleArray(allChoices),
          isRequired: q.isRequired,
          point: q.point,
        };
      }
      return {
        questionID: q.questionID,
        examID: q.examID,
        type: q.type,
        content: q.content,
        imageURL: q.imageURL,
        options: q.options,
        isRequired: q.isRequired,
        point: q.point,
      };
    });

    // Remaining seconds calculation based on startTime + duration
    const startedAt = resp.startTime ? new Date(resp.startTime).getTime() : Date.now();
    const elapsedSec = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
    const totalSec = (exam.duration || 60) * 60;
    const remainingSeconds = Math.max(30, totalSec - elapsedSec);

    res.json({
      success: true,
      exam,
      questions: sanitized,
      savedAnswers: resp.answers || {},
      violationCount: resp.violationCount || 0,
      remainingSeconds,
      responseId: resp.responseID,
    });
  });

  app.post('/api/exam-session/:examId/sync', requireAuth, requireRoles('Siswa'), async (req: AuthRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const { answers, violationCount } = req.body as {
      answers?: AnswerMap;
      violationCount?: number;
    };

    const resp = db.responses.find((r) => r.userID === user.userID && r.examID === req.params.examId);
    if (!resp) {
      res.status(404).json({ success: false, message: 'Sesi ujian tidak ditemukan.' });
      return;
    }
    if (resp.status === 'Curang') {
      res.status(403).json({ success: false, locked: true, message: 'Akun Anda telah dikunci karena pelanggaran.' });
      return;
    }
    if (resp.status === 'Completed' || resp.status === 'Selesai') {
      res.status(400).json({ success: false, message: 'Ujian sudah dikumpulkan.' });
      return;
    }

    resp.answers = { ...(answers || {}) };
    if (typeof violationCount === 'number' && Number.isFinite(violationCount)) {
      resp.violationCount = Math.max(resp.violationCount, Math.floor(violationCount));
    }
    await saveDb(undefined, true);
    syncResponseToSupabase(resp);
    res.json({ success: true, message: 'Jawaban tersimpan.' });
  });

  app.post('/api/exam-session/:examId/violation', requireAuth, requireRoles('Siswa'), async (req: AuthRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const exam = db.exams.find((e) => e.examID === req.params.examId);
    const { details, count } = req.body as { details?: string; count?: number };

    const resp = db.responses.find((r) => r.userID === user.userID && r.examID === req.params.examId);
    if (resp && (resp.status === 'Completed' || resp.status === 'Selesai')) {
      res.json({
        success: true,
        alreadyCompleted: true,
        violationCount: resp.violationCount,
        maxAllowed: exam?.batasPelanggaran || 3,
        forceSubmit: false,
      });
      return;
    }

    const nextCount = resp ? Math.max(resp.violationCount + 1, Number(count) || 1) : Number(count) || 1;
    const maxAllowed = exam?.batasPelanggaran || 3;

    const logItem = {
      logID: `LOG-${Date.now()}`,
      userID: user.userID,
      examID: req.params.examId,
      violationCount: nextCount,
      details: String(details || 'Meninggalkan layar ujian').slice(0, 200),
      timestamp: new Date().toISOString(),
    };
    db.logs.push(logItem);

    let forceSubmit = false;
    if (resp) {
      resp.violationCount = nextCount;
      if (nextCount >= maxAllowed) {
        resp.status = 'Curang';
        resp.submitTime = new Date().toISOString();
        const examQuestions = db.questions.filter((q) => q.examID === req.params.examId);
        resp.score = evaluateExamSubmission(examQuestions, resp.answers || {}).score;
        forceSubmit = true;
      }
    }
    await saveDb(undefined, true);
    syncViolationLogToSupabase(logItem);
    if (resp) syncResponseToSupabase(resp);
    res.json({ success: true, violationCount: nextCount, maxAllowed, forceSubmit });
  });

  app.post('/api/exam-session/:examId/submit', requireAuth, requireRoles('Siswa'), async (req: AuthRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const { answers, customStatus } = req.body as {
      answers?: AnswerMap;
      customStatus?: ExamResponse['status'];
    };

    const exam = db.exams.find((e) => e.examID === req.params.examId);
    if (!exam) {
      res.status(404).json({ success: false, message: 'Ujian tidak ditemukan.' });
      return;
    }

    let resp = db.responses.find((r) => r.userID === user.userID && r.examID === exam.examID);
    if (resp && (resp.status === 'Completed' || resp.status === 'Selesai' || resp.status === 'Curang')) {
      res.status(409).json({
        success: false,
        alreadyCompleted: true,
        responseId: resp.responseID,
        showExamResult: db.config.show_exam_result,
        message: 'Ujian ini sudah Anda selesaikan sebelumnya dan terkunci permanen.',
      });
      return;
    }

    const examQuestions = db.questions.filter((q) => q.examID === exam.examID);
    const mergedAnswers: AnswerMap = { ...(answers || {}) };
    const evalResult = evaluateExamSubmission(examQuestions, mergedAnswers);
    const finalStatus: ExamResponse['status'] = customStatus === 'Curang' ? 'Curang' : 'Completed';

    if (resp) {
      resp.answers = mergedAnswers;
      resp.score = evalResult.score;
      resp.submitTime = new Date().toISOString();
      resp.status = finalStatus;
    } else {
      resp = {
        responseID: `RSP-${Date.now()}`,
        userID: user.userID,
        examID: exam.examID,
        answers: mergedAnswers,
        score: evalResult.score,
        startTime: new Date().toISOString(),
        submitTime: new Date().toISOString(),
        status: finalStatus,
        violationCount: 0,
      };
      db.responses.push(resp);
    }

    await saveDb(undefined, true);
    syncResponseToSupabase(resp);
    res.json({
      success: true,
      score: evalResult.score,
      responseId: resp.responseID,
      showExamResult: db.config.show_exam_result,
    });
  });

  app.get('/api/exam-session/my-result/:responseId', requireAuth, (req: AuthRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const resp = db.responses.find((r) => r.responseID === req.params.responseId);
    if (!resp) {
      res.status(404).json({ success: false, message: 'Data hasil tidak ditemukan.' });
      return;
    }
    if (user.role === 'Siswa' && resp.userID !== user.userID) {
      res.status(403).json({ success: false, message: 'Anda tidak berhak mengakses hasil siswa lain.' });
      return;
    }
    if (user.role === 'Siswa' && !db.config.show_exam_result) {
      res.json({
        success: true,
        hiddenByConfig: true,
        examSubject: db.exams.find((e) => e.examID === resp.examID)?.subject || resp.examID,
        studentName: user.nama,
        studentID: user.userID,
      });
      return;
    }

    const exam = db.exams.find((e) => e.examID === resp.examID);
    const student = db.users.find((u) => u.userID === resp.userID);
    const examQuestions = db.questions.filter((q) => q.examID === resp.examID);
    const evaluated = evaluateExamSubmission(examQuestions, resp.answers || {});

    res.json({
      success: true,
      hiddenByConfig: false,
      responseID: resp.responseID,
      examID: resp.examID,
      examSubject: exam?.subject || resp.examID,
      kkm: exam?.kkm ?? 75,
      studentID: resp.userID,
      studentName: student?.nama || resp.userID,
      studentClass: student?.class || '-',
      score: resp.score,
      status: resp.status,
      submitTime: resp.submitTime,
      hasEssay: examQuestions.some((q) => q.type === 'Esai'),
      manualEssayScore: resp.answers._manual_essay_score ?? null,
      details: evaluated.details,
    });
  });

  // =========================================================================
  // 6. RESULTS, ESSAY GRADING, UNLOCK, RESET, MONITOR
  // =========================================================================
  app.get('/api/results/:examId', requireAuth, requireRoles('Admin', 'Guru'), (req: AuthRequest, res) => {
    const db = getDb();
    const exam = db.exams.find((e) => e.examID === req.params.examId);
    if (!exam) {
      res.status(404).json({ success: false, message: 'Ujian tidak ditemukan.' });
      return;
    }
    if (!checkGuruExamAccess(req.authUser!, exam)) {
      res.status(403).json({ success: false, message: 'Akses ditolak.' });
      return;
    }

    const userMap = new Map(db.users.map((u) => [u.userID, u]));
    const hasEssay = db.questions.some((q) => q.examID === exam.examID && q.type === 'Esai');
    const maxEssayPoints = db.questions
      .filter((q) => q.examID === exam.examID && q.type === 'Esai')
      .reduce((sum, q) => sum + (q.point || 10), 0);

    const rows = db.responses
      .filter((r) => r.examID === exam.examID)
      .map((r) => {
        const stu = userMap.get(r.userID);
        return {
          responseID: r.responseID,
          userID: r.userID,
          nama: stu?.nama || r.userID,
          kelas: stu?.class || '-',
          score: r.score,
          status: r.status,
          violationCount: r.violationCount,
          startTime: r.startTime,
          submitTime: r.submitTime,
          manualEssayScore: r.answers?._manual_essay_score ?? null,
        };
      });

    res.json({ success: true, exam, hasEssay, maxEssayPoints, data: rows });
  });

  app.get('/api/results/detail/:responseId', requireAuth, requireRoles('Admin', 'Guru'), (req: AuthRequest, res) => {
    const db = getDb();
    const resp = db.responses.find((r) => r.responseID === req.params.responseId);
    if (!resp) {
      res.status(404).json({ success: false, message: 'Data respon tidak ditemukan.' });
      return;
    }
    const exam = db.exams.find((e) => e.examID === resp.examID);
    if (exam && !checkGuruExamAccess(req.authUser!, exam)) {
      res.status(403).json({ success: false, message: 'Akses ditolak.' });
      return;
    }
    const student = db.users.find((u) => u.userID === resp.userID);
    const examQuestions = db.questions.filter((q) => q.examID === resp.examID);
    const evaluated = evaluateExamSubmission(examQuestions, resp.answers || {});

    const essayQuestions = examQuestions
      .filter((q) => q.type === 'Esai')
      .map((q) => ({
        questionID: q.questionID,
        content: q.content,
        point: q.point || 10,
        rubric: q.correctAnswer,
        studentAnswer: resp.answers?.[q.questionID] ?? '',
      }));

    const maxEssayPoints = essayQuestions.reduce((acc, q) => acc + q.point, 0);

    res.json({
      success: true,
      responseID: resp.responseID,
      examID: resp.examID,
      examSubject: exam?.subject || resp.examID,
      kkm: exam?.kkm ?? 75,
      studentID: resp.userID,
      studentName: student?.nama || resp.userID,
      studentClass: student?.class || '-',
      score: resp.score,
      status: resp.status,
      submitTime: resp.submitTime,
      violationCount: resp.violationCount,
      manualEssayScore: resp.answers?._manual_essay_score ?? 0,
      maxEssayPoints,
      essayQuestions,
      details: evaluated.details,
    });
  });

  app.post('/api/results/:responseId/grade-essay', requireAuth, requireRoles('Admin', 'Guru'), async (req: AuthRequest, res) => {
    const db = getDb();
    const resp = db.responses.find((r) => r.responseID === req.params.responseId);
    if (!resp) {
      res.status(404).json({ success: false, message: 'Respon tidak ditemukan.' });
      return;
    }
    const exam = db.exams.find((e) => e.examID === resp.examID);
    if (exam && !checkGuruExamAccess(req.authUser!, exam)) {
      res.status(403).json({ success: false, message: 'Akses ditolak.' });
      return;
    }

    const essayScoreInput = Number((req.body as { essayScore?: number }).essayScore);
    if (!Number.isFinite(essayScoreInput) || essayScoreInput < 0) {
      res.status(400).json({ success: false, message: 'Nilai esai harus angka >= 0.' });
      return;
    }

    const examQuestions = db.questions.filter((q) => q.examID === resp.examID);
    const maxEssayPoints = examQuestions
      .filter((q) => q.type === 'Esai')
      .reduce((acc, q) => acc + (q.point || 10), 0);

    if (maxEssayPoints > 0 && essayScoreInput > maxEssayPoints) {
      res.status(400).json({
        success: false,
        message: `Poin esai (${essayScoreInput}) melebihi bobot maksimal soal esai (${maxEssayPoints}).`,
      });
      return;
    }

    resp.answers = { ...(resp.answers || {}), _manual_essay_score: essayScoreInput };
    const evaluated = evaluateExamSubmission(examQuestions, resp.answers);
    resp.score = evaluated.score;
    await saveDb();

    res.json({
      success: true,
      finalScore: evaluated.score,
      essayScore: essayScoreInput,
      maxEssayPoints,
      message: 'Nilai esai berhasil disimpan & skor total diperbarui.',
    });
  });

  app.post('/api/results/:responseId/unlock', requireAuth, requireRoles('Admin', 'Guru'), async (req: AuthRequest, res) => {
    const db = getDb();
    const resp = db.responses.find((r) => r.responseID === req.params.responseId);
    if (!resp) {
      res.status(404).json({ success: false, message: 'Data respon tidak ditemukan.' });
      return;
    }
    const exam = db.exams.find((e) => e.examID === resp.examID);
    if (exam && !checkGuruExamAccess(req.authUser!, exam)) {
      res.status(403).json({ success: false, message: 'Akses ditolak.' });
      return;
    }
    resp.status = 'In Progress';
    resp.violationCount = 0;
    resp.submitTime = '';
    await saveDb();
    res.json({ success: true, message: 'Kunci siswa dibuka. Siswa dapat melanjutkan ujian.' });
  });

  app.delete('/api/results/:responseId', requireAuth, requireRoles('Admin', 'Guru'), async (req: AuthRequest, res) => {
    const db = getDb();
    const resp = db.responses.find((r) => r.responseID === req.params.responseId);
    if (!resp) {
      res.status(404).json({ success: false, message: 'Data respon tidak ditemukan.' });
      return;
    }
    const exam = db.exams.find((e) => e.examID === resp.examID);
    if (exam && !checkGuruExamAccess(req.authUser!, exam)) {
      res.status(403).json({ success: false, message: 'Akses ditolak.' });
      return;
    }
    db.responses = db.responses.filter((r) => r.responseID !== req.params.responseId);
    await saveDb();
    res.json({ success: true, message: 'Data ujian siswa berhasil di-reset.' });
  });

  app.post('/api/results/recalculate/:examId', requireAuth, requireRoles('Admin', 'Guru'), async (req: AuthRequest, res) => {
    const db = getDb();
    const exam = db.exams.find((e) => e.examID === req.params.examId);
    if (!exam) {
      res.status(404).json({ success: false, message: 'Ujian tidak ditemukan.' });
      return;
    }
    if (!checkGuruExamAccess(req.authUser!, exam)) {
      res.status(403).json({ success: false, message: 'Akses ditolak.' });
      return;
    }
    const examQuestions = db.questions.filter((q) => q.examID === exam.examID);
    let updated = 0;
    for (const r of db.responses) {
      if (r.examID === exam.examID) {
        r.score = evaluateExamSubmission(examQuestions, r.answers || {}).score;
        updated++;
      }
    }
    await saveDb();
    res.json({ success: true, updated, message: `${updated} skor siswa berhasil dihitung ulang.` });
  });

  // Monitor Real-time (5 Buckets + Violation Logs + Filter Metadata)
  app.get('/api/monitor', requireAuth, requireRoles('Admin', 'Guru'), (req: AuthRequest, res) => {
    const db = getDb();
    const examId = String(req.query.examId || '');
    const filterKelas = String(req.query.kelas || '').trim().toLowerCase();
    const filterMapel = String(req.query.mapel || '').trim().toLowerCase();
    const userMap = new Map(db.users.map((u) => [u.userID, u]));
    const examMap = new Map(db.exams.map((e) => [e.examID, e]));

    const visibleExams = db.exams.filter((e) =>
      req.authUser!.role === 'Admin' ? true : checkGuruExamAccess(req.authUser!, e)
    );
    const visibleExamIds = new Set(visibleExams.map((e) => e.examID));

    const violMap = new Map<string, string[]>();
    for (const l of db.logs) {
      const key = `${l.userID}|${l.examID}`;
      const list = violMap.get(key) || [];
      list.push(l.details);
      violMap.set(key, list);
    }

    const responses = db.responses
      .filter((r) => {
        if (!visibleExamIds.has(r.examID)) return false;
        if (examId && r.examID !== examId) return false;
        const stu = userMap.get(r.userID);
        const ex = examMap.get(r.examID);
        if (filterKelas && String(stu?.class || '').trim().toLowerCase() !== filterKelas) return false;
        if (filterMapel && String(ex?.subject || '').trim().toLowerCase() !== filterMapel) return false;
        return true;
      })
      .map((r) => {
        const stu = userMap.get(r.userID);
        const ex = examMap.get(r.examID);
        const violList = violMap.get(`${r.userID}|${r.examID}`) || [];
        return {
          responseID: r.responseID,
          userID: r.userID,
          nama: stu?.nama || r.userID,
          kelas: stu?.class || '-',
          examID: r.examID,
          subject: ex?.subject || r.examID,
          status: r.status,
          score: r.score,
          violationCount: r.violationCount,
          violDetail: violList.join(', '),
          startTime: r.startTime,
          submitTime: r.submitTime,
        };
      });

    // Also compute students who haven't started if examId is selected
    let notStarted: Array<{ userID: string; nama: string; kelas: string }> = [];
    if (examId && examMap.has(examId)) {
      const targetExam = examMap.get(examId)!;
      const allowedClasses = targetExam.class.split(',').map((c) => c.trim());
      const startedSet = new Set(responses.map((r) => r.userID));
      notStarted = db.users
        .filter((u) => u.role === 'Siswa' && u.isActive && allowedClasses.includes(u.class) && !startedSet.has(u.userID))
        .map((u) => ({ userID: u.userID, nama: u.nama, kelas: u.class }));
    }

    // 5-Bucket Breakdown (mirrors code.gs getExamMonitorData)
    type BucketRow = {
      responseID?: string;
      userID: string;
      nama: string;
      kelas: string;
      examID?: string;
      subject: string;
      status: string;
      score: number;
      violationCount: number;
      violDetail?: string;
      startTime: string;
      submitTime: string;
    };
    const buckets: {
      belumLogin: BucketRow[];
      sudahLogin: BucketRow[];
      mengerjakan: BucketRow[];
      selesai: BucketRow[];
      curang: BucketRow[];
    } = {
      belumLogin: [],
      sudahLogin: [],
      mengerjakan: [],
      selesai: [],
      curang: [],
    };

    for (const r of responses) {
      if (r.status === 'Curang') buckets.curang.push(r);
      else if (r.status === 'Completed' || r.status === 'Selesai') buckets.selesai.push(r);
      else buckets.mengerjakan.push(r);
    }

    const activeExamsForWaitlist = visibleExams.filter((e) => {
      if (examId) return e.examID === examId;
      return e.status === 'Aktif';
    });
    const respondedUsers = new Set(
      db.responses
        .filter((r) => (!examId || r.examID === examId) && visibleExamIds.has(r.examID))
        .map((r) => r.userID)
    );

    const dropdownKelasSet = new Set<string>();
    const dropdownMapelSet = new Set<string>();
    for (const ex of visibleExams) {
      if (ex.subject) dropdownMapelSet.add(ex.subject);
      ex.class
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean)
        .forEach((c) => dropdownKelasSet.add(c));
    }

    const allowedGuruClasses =
      req.authUser!.role === 'Guru'
        ? new Set(parseTeacherAssignments(req.authUser!.class).map((a) => a.kelas))
        : null;

    for (const u of db.users) {
      if (u.role !== 'Siswa' || !u.isActive) continue;
      const stuClass = String(u.class || '').trim();
      const stuClassLower = stuClass.toLowerCase();
      if (filterKelas && stuClassLower !== filterKelas) continue;
      if (allowedGuruClasses && allowedGuruClasses.size > 0 && !allowedGuruClasses.has(stuClassLower)) continue;
      if (stuClass) dropdownKelasSet.add(stuClass);
      if (respondedUsers.has(u.userID)) continue;

      const matchingActiveSubjects = activeExamsForWaitlist
        .filter((ex) => {
          if (filterMapel && String(ex.subject || '').trim().toLowerCase() !== filterMapel) return false;
          const classes = ex.class.split(',').map((c) => c.trim().toLowerCase());
          return classes.includes(stuClassLower);
        })
        .map((ex) => ex.subject);

      if (matchingActiveSubjects.length === 0) continue;

      const hasToken =
        (typeof u.sessionToken === 'string' && u.sessionToken.trim().length >= 10) ||
        (Array.isArray(u.sessionTokens) && u.sessionTokens.length > 0);

      const row: BucketRow = {
        userID: u.userID,
        nama: u.nama,
        kelas: stuClass || '-',
        subject: Array.from(new Set(matchingActiveSubjects)).join(', '),
        status: hasToken ? 'STANDBY (Online)' : 'BELUM LOGIN',
        score: 0,
        violationCount: 0,
        startTime: '-',
        submitTime: '-',
      };
      if (hasToken) buckets.sudahLogin.push(row);
      else buckets.belumLogin.push(row);
    }

    res.json({
      success: true,
      responses,
      notStarted,
      buckets,
      meta: {
        dropdownKelas: Array.from(dropdownKelasSet).sort(),
        dropdownMapel: Array.from(dropdownMapelSet).sort(),
      },
    });
  });

  app.post('/api/monitor/bulk-action', requireAuth, requireRoles('Admin', 'Guru'), async (req: AuthRequest, res) => {
    const { action, responseIds } = req.body as {
      action?: 'unlock' | 'reset';
      responseIds?: string[];
    };
    if (!Array.isArray(responseIds) || responseIds.length === 0) {
      res.status(400).json({ success: false, message: 'Pilih peserta terlebih dahulu.' });
      return;
    }
    const db = getDb();
    const idSet = new Set(responseIds);
    let count = 0;

    if (action === 'unlock') {
      for (const r of db.responses) {
        if (idSet.has(r.responseID)) {
          r.status = 'In Progress';
          r.violationCount = 0;
          r.submitTime = '';
          count++;
        }
      }
    } else if (action === 'reset') {
      const before = db.responses.length;
      db.responses = db.responses.filter((r) => !idSet.has(r.responseID));
      count = before - db.responses.length;
    }
    await saveDb();
    res.json({ success: true, count, message: `Aksi massal berhasil diterapkan ke ${count} peserta.` });
  });

  // =========================================================================
  // 7. USERS MANAGEMENT & KARTU UJIAN
  // =========================================================================
  app.get('/api/users', requireAuth, requireRoles('Admin', 'Guru'), (req: AuthRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const includeCardCode = req.query.cards === '1';

    if (user.role === 'Guru') {
      const rules = parseTeacherAssignments(user.class);
      const allowedClasses = new Set(rules.map((r) => r.kelas));
      const students = db.users
        .filter((u) => u.role === 'Siswa' && (allowedClasses.size === 0 || allowedClasses.has(u.class.toLowerCase())))
        .map((u) => toSafeUser(u, true));
      res.json({ success: true, data: students });
      return;
    }

    res.json({
      success: true,
      data: db.users.map((u) => toSafeUser(u, includeCardCode || true)),
    });
  });

  app.post('/api/users', requireAuth, requireRoles('Admin'), async (req, res) => {
    const db = getDb();
    const b = req.body as {
      userID?: string;
      nama?: string;
      password?: string;
      role?: User['role'];
      class?: string;
      isActive?: boolean;
      gender?: 'L' | 'P';
      nisn?: string;
      phone?: string;
    };
    const rawId = String(b.userID || '').trim() || `${b.role === 'Guru' ? 'GRU' : 'SIS'}-${Date.now().toString().slice(-6)}`;
    if (db.users.some((u) => u.userID.toLowerCase() === rawId.toLowerCase())) {
      res.status(400).json({ success: false, message: 'User ID sudah terdaftar.' });
      return;
    }
    const rawPass = String(b.password || '').trim() || '123456';
    const role: User['role'] = b.role === 'Admin' || b.role === 'Guru' ? b.role : 'Siswa';

    const newUser: User = {
      userID: rawId,
      nama: String(b.nama || rawId).trim(),
      role,
      class: String(b.class || '').trim(),
      isActive: b.isActive !== false,
      passwordHash: hashPassword(rawPass),
      examCardCode: role === 'Siswa' ? rawPass : undefined,
      sessionToken: '',
      gender: b.gender,
      nisn: b.nisn,
      phone: b.phone,
    };
    db.users.push(newUser);
    await saveDb();
    res.json({ success: true, data: toSafeUser(newUser, true), message: 'Pengguna berhasil ditambahkan.' });
  });

  app.put('/api/users/:userId', requireAuth, requireRoles('Admin'), async (req, res) => {
    const db = getDb();
    const idx = db.users.findIndex((u) => u.userID === req.params.userId);
    if (idx === -1) {
      res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
      return;
    }
    const existing = db.users[idx];
    const b = req.body as {
      nama?: string;
      password?: string;
      role?: User['role'];
      class?: string;
      isActive?: boolean;
      gender?: 'L' | 'P';
      nisn?: string;
      phone?: string;
    };

    const nextRole = b.role ?? existing.role;
    const nextPass = String(b.password ?? '').trim();

    db.users[idx] = {
      ...existing,
      nama: b.nama !== undefined ? String(b.nama).trim() : existing.nama,
      role: nextRole,
      class: b.class !== undefined ? String(b.class).trim() : existing.class,
      isActive: b.isActive !== undefined ? Boolean(b.isActive) : existing.isActive,
      passwordHash: nextPass ? hashPassword(nextPass) : existing.passwordHash,
      examCardCode:
        nextRole === 'Siswa'
          ? nextPass || existing.examCardCode
          : undefined,
      gender: b.gender ?? existing.gender,
      nisn: b.nisn ?? existing.nisn,
      phone: b.phone ?? existing.phone,
    };
    await saveDb();
    res.json({ success: true, data: toSafeUser(db.users[idx], true), message: 'Data pengguna diperbarui.' });
  });

  app.delete('/api/users/:userId', requireAuth, requireRoles('Admin'), async (req: AuthRequest, res) => {
    const db = getDb();
    if (req.params.userId === req.authUser!.userID) {
      res.status(400).json({ success: false, message: 'Tidak dapat menghapus akun yang sedang login.' });
      return;
    }
    const before = db.users.length;
    db.users = db.users.filter((u) => u.userID !== req.params.userId);
    if (db.users.length === before) {
      res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
      return;
    }
    await saveDb();
    res.json({ success: true, message: 'Pengguna berhasil dihapus.' });
  });

  app.post('/api/users/import-bulk', requireAuth, requireRoles('Admin'), async (req, res) => {
    const { users } = req.body as {
      users?: Array<{
        userID?: string;
        nama?: string;
        password?: string;
        role?: User['role'];
        class?: string;
      }>;
    };
    if (!Array.isArray(users) || users.length === 0) {
      res.status(400).json({ success: false, message: 'Data impor kosong.' });
      return;
    }
    const db = getDb();
    let added = 0;
    let skipped = 0;

    for (const item of users) {
      const id = String(item.userID || '').replace(/^'/, '').trim();
      const nama = String(item.nama || '').trim();
      if (!id || !nama) {
        skipped++;
        continue;
      }
      if (db.users.some((u) => u.userID.toLowerCase() === id.toLowerCase())) {
        skipped++;
        continue;
      }
      const rawPass = String(item.password || '123456').trim();
      const role: User['role'] = item.role === 'Admin' || item.role === 'Guru' ? item.role : 'Siswa';
      const createdUser: User = {
        userID: id,
        nama,
        role,
        class: String(item.class || '').trim(),
        isActive: true,
        passwordHash: hashPassword(rawPass),
        examCardCode: role === 'Siswa' ? rawPass : undefined,
        sessionToken: '',
      };
      db.users.push(createdUser);
      added++;
    }
    await saveDb();
    res.json({
      success: true,
      added,
      skipped,
      message: `${added} pengguna ditambahkan (${skipped} dilewati karena duplikat/kosong).`,
    });
  });

  // =========================================================================
  // 8. IMAGES & MASTER DATA
  // =========================================================================
  app.get('/api/images', requireAuth, requireRoles('Admin', 'Guru'), (_req, res) => {
    const db = getDb();
    res.json({ success: true, data: db.images });
  });

  app.post('/api/images', requireAuth, requireRoles('Admin', 'Guru'), async (req, res) => {
    const db = getDb();
    const { fileName, directLink, folderID } = req.body as {
      fileName?: string;
      directLink?: string;
      folderID?: string;
    };
    if (!directLink || !isSafeHttpUrl(directLink)) {
      res.status(400).json({ success: false, message: 'Link gambar harus URL HTTP/HTTPS yang valid.' });
      return;
    }
    const item = {
      imageID: `IMG-${Date.now().toString().slice(-6)}`,
      fileName: String(fileName || 'Gambar Soal').trim(),
      directLink: directLink.trim(),
      preview: directLink.trim(),
      folderID: String(folderID || 'manual').trim(),
      dateAdded: new Date().toISOString(),
    };
    db.images.unshift(item);
    await saveDb();
    res.json({ success: true, data: item, message: 'Gambar berhasil disimpan ke folder media.' });
  });

  app.delete('/api/images/:imageId', requireAuth, requireRoles('Admin', 'Guru'), async (req, res) => {
    const db = getDb();
    db.images = db.images.filter((i) => i.imageID !== req.params.imageId);
    await saveDb();
    res.json({ success: true, message: 'Gambar dihapus.' });
  });

  app.get('/api/master-data', requireAuth, (_req, res) => {
    const db = getDb();
    res.json({ success: true, data: db.masterData });
  });

  app.put('/api/master-data', requireAuth, requireRoles('Admin'), async (req, res) => {
    const db = getDb();
    const { listKelas, listMapel } = req.body as { listKelas?: string[]; listMapel?: string[] };
    db.masterData = {
      listKelas: Array.isArray(listKelas)
        ? Array.from(new Set(listKelas.map((s) => String(s).trim()).filter(Boolean)))
        : db.masterData.listKelas,
      listMapel: Array.isArray(listMapel)
        ? Array.from(new Set(listMapel.map((s) => String(s).trim()).filter(Boolean)))
        : db.masterData.listMapel,
    };
    await saveDb();
    res.json({ success: true, data: db.masterData, message: 'Data Master berhasil disimpan.' });
  });

  // =========================================================================
  // 9. FASE 1 SISTA ROMBEL: PROFIL SISWA, ORANG TUA & PENILAIAN KARAKTER
  // =========================================================================
  const parseCsvLine = (line: string, delimiter: string): string[] => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"' && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cur += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const escapeCsvCell = (val: unknown): string => {
    let s = String(val ?? '');
    if (/^[=+\-@\t\r]/.test(s)) {
      s = `'${s}`;
    }
    if (s.includes(';') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const getAllowedGuruClasses = (user: User): Set<string> | null => {
    if (user.role !== 'Guru') return null;
    const rules = parseTeacherAssignments(user.class);
    const set = new Set(rules.map((r) => r.kelas).filter(Boolean));
    return set.size > 0 ? set : null;
  };

  // 9. Penilaian Karakter & Rapor Terpadu (35% Karakter/Non-Akademik + 65% Kehadiran/Keuangan/Akademik)
  app.get('/api/sista/karakter', requireAuth, requireRoles('Admin', 'Guru'), (req: AuthRequest, res) => {
    const db = getDb();
    const allowedClasses = getAllowedGuruClasses(req.authUser!);
    const evaluations = db.karakterEvaluations.filter(
      (ev) => !allowedClasses || allowedClasses.has(String(ev.kelas || '').trim().toLowerCase())
    );

    // Compute per-student CBT average for optional auto-fill of Nilai Akademik
    const scoreBuckets = new Map<string, number[]>();
    for (const r of db.responses) {
      if (r.status === 'Completed' || r.status === 'Selesai') {
        const arr = scoreBuckets.get(r.userID) || [];
        arr.push(Number(r.score || 0));
        scoreBuckets.set(r.userID, arr);
      }
    }
    const studentCbtAverages: Record<string, number> = {};
    for (const [uid, arr] of scoreBuckets.entries()) {
      if (arr.length > 0) {
        studentCbtAverages[uid] =
          Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 100) / 100;
      }
    }

    const studentRealMetrics = buildRealStudentMetricsMap(db);
    const allPaketRecaps = getPaketRecapsFromWorksheets();
    const paketRecaps = allowedClasses
      ? allPaketRecaps.filter((p) => allowedClasses.has(String(p.kelas || '').trim().toLowerCase()))
      : allPaketRecaps;

    res.json({
      success: true,
      data: evaluations,
      weights: db.karakterWeights || DEFAULT_KARAKTER_WEIGHTS,
      studentCbtAverages,
      studentRealMetrics,
      paketRecaps,
    });
  });

  app.put('/api/sista/karakter/weights', requireAuth, requireRoles('Admin'), async (req, res) => {
    const db = getDb();
    const b = (req.body || {}) as Partial<KarakterWeightConfig>;
    const nextWeights: KarakterWeightConfig = {
      bobotKehadiran: Number(b.bobotKehadiran ?? 0),
      bobotKeuangan: Number(b.bobotKeuangan ?? 0),
      bobotAkademik: Number(b.bobotAkademik ?? 0),
    };

    const vals = Object.values(nextWeights);
    if (vals.some((v) => !Number.isFinite(v) || v < 0)) {
      res.status(400).json({ success: false, message: 'Semua bobot harus berupa angka non-negatif.' });
      return;
    }
    const total65 =
      Math.round(
        (nextWeights.bobotKehadiran + nextWeights.bobotKeuangan + nextWeights.bobotAkademik) * 100
      ) / 100;
    if (Math.abs(total65 - 65) > 0.01) {
      res.status(400).json({
        success: false,
        message: `Total bobot Kehadiran + Keuangan + Akademik harus tepat 65% (saat ini ${total65}%).`,
      });
      return;
    }

    db.karakterWeights = nextWeights;
    db.karakterEvaluations = recalculateKarakterEvaluations(db.karakterEvaluations, nextWeights);
    await syncKarakterWeightsToSupabase(nextWeights);
    await syncKarakterBatchToSupabase(db.karakterEvaluations);
    await saveDb(undefined, true);
    res.json({
      success: true,
      weights: nextWeights,
      data: db.karakterEvaluations,
      message: 'Konfigurasi bobot 65% diperbarui & seluruh nilai karakter dihitung ulang.',
    });
  });

  app.post('/api/sista/karakter', requireAuth, requireRoles('Admin', 'Guru'), async (req: AuthRequest, res) => {
    const db = getDb();
    const b = (req.body || {}) as Partial<KarakterEvaluation>;
    const userID = String(b.userID || '').trim();
    const stu = db.users.find((u) => u.userID === userID && u.role === 'Siswa');
    const kelas = String(b.kelas || stu?.class || '').trim();
    const allowedClasses = getAllowedGuruClasses(req.authUser!);
    if (allowedClasses && kelas && !allowedClasses.has(kelas.toLowerCase())) {
      res.status(403).json({ success: false, message: 'Anda tidak memiliki akses ke kelas siswa ini.' });
      return;
    }

    const weights = db.karakterWeights || DEFAULT_KARAKTER_WEIGHTS;
    const skalaMax: 4 | 5 | 100 = b.skalaMax === 4 || b.skalaMax === 100 ? b.skalaMax : 5;
    const metrics = computeKarakterMetrics({
      aspek: (b.aspek && typeof b.aspek === 'object' ? b.aspek : {}) as Record<string, number>,
      skalaMax,
      nilaiKehadiran: Number(b.nilaiKehadiran ?? 0),
      nilaiTabungan: Number(b.nilaiTabungan ?? 0),
      nilaiKeuangan100: Number(b.nilaiKeuangan100 ?? 0),
      nilaiAkademik: Number(b.nilaiAkademik ?? 0),
      weights,
    });

    const evalID =
      String(b.evalID || '').trim() ||
      `KAR-${Date.now().toString().slice(-6)}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
    const nowIso = new Date().toISOString();
    const semester: 'Ganjil' | 'Genap' = b.semester === 'Genap' ? 'Genap' : 'Ganjil';
    const tahunAjaran = String(b.tahunAjaran || db.config.academic_year || '2026/2027').trim();

    const record: KarakterEvaluation = {
      evalID,
      timestamp: String(b.timestamp || nowIso),
      userID,
      nisn: String(b.nisn || stu?.nisn || '').trim(),
      namaSiswa: String(b.namaSiswa || stu?.nama || userID).trim(),
      kelas,
      kelurahan: String(b.kelurahan || '').trim(),
      namaPengisi: String(b.namaPengisi || req.authUser!.nama).trim(),
      tahunAjaran,
      semester,
      skalaMax,
      status: b.status === 'Draft' ? 'Draft' : 'Final',
      ...metrics,
      rangking: 0,
      catatanTambahan: String(b.catatanTambahan || '').trim(),
      updatedAt: nowIso,
    };

    const idx = db.karakterEvaluations.findIndex((ev) => ev.evalID === evalID);
    if (idx >= 0) db.karakterEvaluations[idx] = record;
    else db.karakterEvaluations.unshift(record);

    db.karakterEvaluations = recalculateKarakterEvaluations(db.karakterEvaluations, weights);
    const savedRecord = db.karakterEvaluations.find((ev) => ev.evalID === evalID) || record;

    await syncKarakterBatchToSupabase(db.karakterEvaluations);
    await saveDb(undefined, true);
    res.json({ success: true, data: savedRecord, message: 'Penilaian karakter berhasil disimpan.' });
  });

  app.delete('/api/sista/karakter/:evalId', requireAuth, requireRoles('Admin', 'Guru'), async (req: AuthRequest, res) => {
    const db = getDb();
    const target = db.karakterEvaluations.find((ev) => ev.evalID === req.params.evalId);
    if (!target) {
      res.status(404).json({ success: false, message: 'Data penilaian tidak ditemukan.' });
      return;
    }
    const allowedClasses = getAllowedGuruClasses(req.authUser!);
    if (allowedClasses && !allowedClasses.has(String(target.kelas || '').trim().toLowerCase())) {
      res.status(403).json({ success: false, message: 'Anda tidak memiliki akses ke kelas siswa ini.' });
      return;
    }

    db.karakterEvaluations = recalculateKarakterEvaluations(
      db.karakterEvaluations.filter((ev) => ev.evalID !== req.params.evalId),
      db.karakterWeights || DEFAULT_KARAKTER_WEIGHTS
    );
    await deleteKarakterFromSupabase(req.params.evalId);
    await syncKarakterBatchToSupabase(db.karakterEvaluations);
    await saveDb(undefined, true);
    res.json({ success: true, message: 'Penilaian karakter dihapus & peringkat diperbarui.' });
  });

  app.post('/api/sista/karakter/import-csv', requireAuth, requireRoles('Admin', 'Guru'), async (req: AuthRequest, res) => {
    const { csvText, tahunAjaran, semester, skalaMax } = req.body as {
      csvText?: string;
      tahunAjaran?: string;
      semester?: 'Ganjil' | 'Genap';
      skalaMax?: 4 | 5 | 100;
    };
    if (!csvText || !String(csvText).trim()) {
      res.status(400).json({ success: false, message: 'File CSV kosong.' });
      return;
    }

    const lines = String(csvText)
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      res.status(400).json({ success: false, message: 'CSV harus berisi header dan minimal 1 baris data.' });
      return;
    }

    const headerLine = lines[0];
    const semiCount = (headerLine.match(/;/g) || []).length;
    const commaCount = (headerLine.match(/,/g) || []).length;
    const delimiter = semiCount >= commaCount ? ';' : ',';
    const headers = parseCsvLine(headerLine, delimiter).map((h) => h.toLowerCase());

    const colIdx = (name: string) => headers.indexOf(name.toLowerCase());
    const idxNamaSiswa = colIdx('Nama Siswa');
    const idxNis = colIdx('NIS/ID Siswa');
    if (idxNamaSiswa === -1 && idxNis === -1) {
      res.status(400).json({
        success: false,
        message: 'Header CSV tidak sesuai format YANG_INI (kolom "Nama Siswa" / "NIS/ID Siswa" tidak ditemukan).',
      });
      return;
    }

    const db = getDb();
    const weights = db.karakterWeights || DEFAULT_KARAKTER_WEIGHTS;
    const allowedClasses = getAllowedGuruClasses(req.authUser!);
    const targetScale: 4 | 5 | 100 = skalaMax === 4 || skalaMax === 100 ? skalaMax : 5;
    const targetYear = String(tahunAjaran || db.config.academic_year || '2026/2027').trim();
    const targetSem: 'Ganjil' | 'Genap' = semester === 'Genap' ? 'Genap' : 'Ganjil';

    let imported = 0;
    let skipped = 0;

    for (let r = 1; r < lines.length; r++) {
      const cells = parseCsvLine(lines[r], delimiter);
      const getVal = (colName: string) => {
        const i = colIdx(colName);
        return i >= 0 ? String(cells[i] ?? '').trim() : '';
      };

      const rawId = getVal('NIS/ID Siswa').replace(/^'/, '').trim();
      const rawName = getVal('Nama Siswa');
      if (!rawId && !rawName) {
        skipped++;
        continue;
      }

      const matchedUser = db.users.find(
        (u) =>
          u.role === 'Siswa' &&
          ((rawId && (u.userID === rawId || u.nisn === rawId)) ||
            (rawName && u.nama.toLowerCase() === rawName.toLowerCase()))
      );

      const userID = matchedUser?.userID || rawId || `IMP-${r}`;
      const kelas = getVal('Kelas') || matchedUser?.class || '-';
      if (allowedClasses && !allowedClasses.has(kelas.toLowerCase())) {
        skipped++;
        continue;
      }

      const aspek: Record<string, number> = {};
      let detectedMax = 0;
      for (const def of KARAKTER_ASPEK_LIST) {
        const num = Number(getVal(def.label).replace(',', '.')) || 0;
        aspek[def.key] = num;
        if (num > detectedMax) detectedMax = num;
      }

      const rowScale: 4 | 5 | 100 = detectedMax > 5 ? 100 : targetScale;
      const numOrZero = (col: string) => {
        const v = Number(getVal(col).replace(',', '.'));
        return Number.isFinite(v) ? v : 0;
      };

      const metrics = computeKarakterMetrics({
        aspek,
        skalaMax: rowScale,
        nilaiKehadiran: numOrZero('Nilai Kehadiran'),
        nilaiTabungan: numOrZero('Nilai Tabungan'),
        nilaiKeuangan100: numOrZero('Nilai Keuangan (100)'),
        nilaiAkademik: numOrZero('Nilai Akademik'),
        weights,
      });

      const evalID = `KAR-${Date.now().toString().slice(-6)}-${r}`;
      const statusRaw = getVal('Status');
      db.karakterEvaluations.unshift({
        evalID,
        timestamp: getVal('Timestamp') || new Date().toISOString(),
        userID,
        nisn: rawId || matchedUser?.nisn || '',
        namaSiswa: rawName || matchedUser?.nama || userID,
        kelas,
        kelurahan: getVal('Kelurahan') || '',
        namaPengisi: getVal('Nama Pengisi') || req.authUser!.nama,
        tahunAjaran: targetYear,
        semester: targetSem,
        skalaMax: rowScale,
        status: statusRaw.toLowerCase() === 'draft' ? 'Draft' : 'Final',
        ...metrics,
        rangking: 0,
        catatanTambahan: getVal('Catatan Tambahan'),
        updatedAt: new Date().toISOString(),
      });
      imported++;
    }

    db.karakterEvaluations = recalculateKarakterEvaluations(db.karakterEvaluations, weights);
    await syncKarakterBatchToSupabase(db.karakterEvaluations);
    await saveDb(undefined, true);
    res.json({
      success: true,
      imported,
      skipped,
      message: `${imported} penilaian karakter berhasil diimpor (${skipped} dilewati).`,
    });
  });

  app.get('/api/sista/karakter/export-csv', requireAuth, requireRoles('Admin', 'Guru'), (req: AuthRequest, res) => {
    const db = getDb();
    const allowedClasses = getAllowedGuruClasses(req.authUser!);
    const rows = db.karakterEvaluations.filter(
      (ev) => !allowedClasses || allowedClasses.has(String(ev.kelas || '').trim().toLowerCase())
    );

    const lines: string[] = [YANG_INI_CSV_HEADERS.map(escapeCsvCell).join(';')];
    for (const ev of rows) {
      const cols: unknown[] = [
        ev.timestamp,
        ev.namaPengisi,
        ev.kelas,
        ev.namaSiswa,
        ev.nisn || ev.userID,
        ...KARAKTER_ASPEK_LIST.map((a) => ev.aspek?.[a.key] ?? 0),
        ev.catatanTambahan,
        ev.kelurahan,
        ev.status,
        ev.skorMentahAspek,
        ev.karakterEtika15,
        ev.disiplinKemandirian10,
        ev.sosialKepemimpinan5,
        ev.kreativitasPengembangan5,
        ev.nilaiAspek100,
        ev.nilaiKehadiran,
        ev.nilaiTabungan,
        ev.nilaiKeuangan100,
        ev.nilaiKeseluruhan,
        ev.predikatAkhir,
        ev.rangking,
      ];
      lines.push(cols.map(escapeCsvCell).join(';'));
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="SISTA_PENILAIAN_KARAKTER.csv"');
    res.send('\uFEFF' + lines.join('\r\n'));
  });

  // =========================================================================
  // 10. FULL WORKBOOK EXCEL SYNC (EXPORT & IMPORT .XLSX)
  // =========================================================================
  app.get('/api/excel/export', requireAuth, requireRoles('Admin'), (_req, res) => {
    const db = getDb();
    const buffer = exportDatabaseToWorkbook(db);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="SISTA_ROMBEL_CBT_BACKUP.xlsx"');
    res.send(buffer);
  });

  app.post('/api/excel/import', requireAuth, requireRoles('Admin'), async (req: AuthRequest, res) => {
    const { base64 } = req.body as { base64?: string };
    if (!base64) {
      res.status(400).json({ success: false, message: 'File workbook kosong.' });
      return;
    }
    try {
      const buf = Buffer.from(base64, 'base64');
      const wb = XLSX.read(buf, { type: 'buffer' });
      if (!wb.Sheets['Users'] && !wb.Sheets['Exams'] && !wb.Sheets['Questions']) {
        res.status(400).json({
          success: false,
          message: 'Format workbook tidak sesuai. Pastikan ada sheet Users, Exams, atau Questions.',
        });
        return;
      }
      const nextDb = parseWorkbookToDatabase(wb);
      // Preserve existing Penilaian Karakter data if the uploaded workbook is pure CBT
      const currentDb = getDb();
      if (!wb.Sheets['Penilaian_Karakter'] && currentDb.karakterEvaluations.length > 0) {
        nextDb.karakterEvaluations = currentDb.karakterEvaluations;
      }
      nextDb.karakterWeights = currentDb.karakterWeights || DEFAULT_KARAKTER_WEIGHTS;
      // Preserve active Admin/Guru sessions so importing Excel does not log out the current user
      for (const oldUser of currentDb.users) {
        if ((oldUser.role === 'Admin' || oldUser.role === 'Guru') && (oldUser.sessionToken || oldUser.sessionTokens?.length)) {
          const target = nextDb.users.find((u) => u.userID.toLowerCase() === oldUser.userID.toLowerCase());
          if (target) {
            target.sessionToken = oldUser.sessionToken;
            target.sessionTokens = oldUser.sessionTokens;
          }
        }
      }
      if (req.authUser && req.authToken) {
        const selfTarget = nextDb.users.find((u) => u.userID.toLowerCase() === req.authUser!.userID.toLowerCase());
        if (selfTarget) {
          const tokens = new Set([...(selfTarget.sessionTokens || []), req.authToken]);
          selfTarget.sessionTokens = Array.from(tokens);
          selfTarget.sessionToken = req.authToken;
        }
      }
      await saveDb(nextDb);
      res.json({
        success: true,
        summary: {
          users: nextDb.users.length,
          exams: nextDb.exams.length,
          questions: nextDb.questions.length,
          responses: nextDb.responses.length,
        },
        message: `Workbook berhasil disinkronkan (${nextDb.users.length} user, ${nextDb.exams.length} ujian, ${nextDb.questions.length} soal).`,
      });
    } catch (err) {
      res.status(400).json({
        success: false,
        message: `Gagal membaca file Excel: ${err instanceof Error ? err.message : 'Format rusak'}`,
      });
    }
  });

  app.post('/api/excel/sync-worksheets', requireAuth, requireRoles('Admin'), async (_req, res) => {
    try {
      const stats = syncWorkspaceWorksheetsIntoDb();
      const db = getDb();
      await saveDb(db);
      res.json({
        success: true,
        stats,
        summary: {
          users: db.users.length,
          exams: db.exams.length,
          questions: db.questions.length,
          responses: db.responses.length,
          logs: db.logs.length,
        },
        message: `Worksheets disinkronkan (+${stats.usersAdded} user, +${stats.examsAdded} ujian, +${stats.questionsAdded} soal, +${stats.responsesAdded} hasil, +${stats.logsAdded} log). Total hasil: ${db.responses.length}.`,
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        message: `Gagal menyinkronkan worksheets: ${err instanceof Error ? err.message : 'Kesalahan internal'}`,
      });
    }
  });

  // =========================================================================
  // 11. SUPABASE CLOUD POSTGRESQL SYNC & STATUS (SERVER-SIDE SECRETS)
  // =========================================================================
  app.get('/api/supabase/status', requireAuth, requireRoles('Admin'), async (_req, res) => {
    const status = await getSupabaseStatus();
    const db = getDb();
    const localCounts: Record<string, number> = {
      cbt_config: 1,
      cbt_master_data: 1,
      cbt_users: db.users.length,
      cbt_exams: db.exams.length,
      cbt_questions: db.questions.length,
      cbt_responses: db.responses.length,
      cbt_violation_logs: db.logs.length,
      cbt_images: db.images.length,
      sista_penilaian_karakter: db.karakterEvaluations.length,
    };
    res.json({ success: true, data: { ...status, localCounts } });
  });

  app.get('/api/supabase/schema', requireAuth, requireRoles('Admin'), (_req, res) => {
    res.json({ success: true, sql: SISTA_SUPABASE_SCHEMA_SQL });
  });

  app.post('/api/supabase/push', requireAuth, requireRoles('Admin'), async (_req, res) => {
    try {
      const db = getDb();
      const counts = await pushDatabaseToSupabase(db);
      res.json({
        success: true,
        counts,
        message: `Seluruh data berhasil diunggah ke Supabase (${counts.cbt_users} user, ${counts.cbt_exams} ujian, ${counts.cbt_questions} soal, ${counts.sista_penilaian_karakter} nilai karakter).`,
      });
    } catch (err) {
      res.status(400).json({
        success: false,
        message: err instanceof Error ? err.message : 'Gagal mengirim data ke Supabase.',
      });
    }
  });

  app.post('/api/supabase/pull', requireAuth, requireRoles('Admin'), async (req: AuthRequest, res) => {
    try {
      const currentDb = getDb();
      const pulledDb = await pullDatabaseFromSupabase(currentDb);
      if (req.authUser && req.authToken) {
        const selfTarget = pulledDb.users.find(
          (u) => u.userID.toLowerCase() === req.authUser!.userID.toLowerCase()
        );
        if (selfTarget) {
          const merged = new Set([...(selfTarget.sessionTokens || []), req.authToken]);
          selfTarget.sessionTokens = Array.from(merged).filter(Boolean);
          selfTarget.sessionToken = req.authToken;
        }
      }
      await saveDb(pulledDb, true);
      res.json({
        success: true,
        summary: {
          users: pulledDb.users.length,
          exams: pulledDb.exams.length,
          questions: pulledDb.questions.length,
          responses: pulledDb.responses.length,
          karakterEvaluations: pulledDb.karakterEvaluations.length,
        },
        message: `Data berhasil ditarik dari Supabase (${pulledDb.users.length} user, ${pulledDb.exams.length} ujian, ${pulledDb.questions.length} soal, ${pulledDb.karakterEvaluations.length} nilai karakter).`,
      });
    } catch (err) {
      res.status(400).json({
        success: false,
        message: err instanceof Error ? err.message : 'Gagal menarik data dari Supabase.',
      });
    }
  });
}
