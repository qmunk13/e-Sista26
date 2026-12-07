import crypto from 'node:crypto';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  applyIncomingGasBundleToDb,
  authenticateStudentForCbt,
  deleteModuleRecordInDb,
  getFullWorkspaceState,
  getPublicPortalConfig,
  getSyncSettingsFromDb,
  importModuleRecordsInDb,
  importMultiSheetBundleInDb,
  pullGasWebAppToDatabase,
  pushDatabaseToGasWebApp,
  resetResponseInDb,
  saveEssayGradesInDb,
  saveModuleRecordInDb,
  saveStudentProgressInDb,
  saveSyncSettingsInDb,
  seedDatabaseIfEmpty,
  submitStudentExamInDb,
  unlockResponseInDb
} from './src/db/repository.ts';
import { signStudentToken } from './src/lib/password.ts';
import {
  requireAdmin,
  requireAuth,
  requireStudentAuth,
  type AuthRequest
} from './src/middleware/auth.ts';
import {
  safeCompareSecret,
  signAdminSessionToken,
  verifyAdminSessionToken
} from './src/server/adminTokenRegistry.ts';
import { getDb, hashPassword, saveDb, verifyPassword } from './src/server/db.ts';
import { registerSistakuRoutes } from './src/server/sistakuRoutes.ts';
import { getSupabaseStatus, isSupabaseEnvConfigured } from './src/server/supabase.ts';
import type { DataMasterKey, GenericRecord, SidebarModuleKey } from './src/types/index.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(process.cwd(), 'data');
const PRIMARY_SETTINGS_PATH = path.join(DATA_DIR, 'erp_settings.json');
const FALLBACK_SETTINGS_PATH = '/tmp/sista-erp-settings.json';
const PRIMARY_ADMIN_AUTH_PATH = path.join(DATA_DIR, '.admin_auth.json');
const FALLBACK_ADMIN_AUTH_PATH = '/tmp/sista-admin-auth.json';

interface ClaimedAdminRecord {
  username: string;
  passwordHash: string;
  claimedAt: string;
}

function readJsonFileSafe<T>(primaryPath: string, fallbackPath: string): T | null {
  for (const p of [primaryPath, fallbackPath]) {
    try {
      if (fs.existsSync(p)) {
        return JSON.parse(fs.readFileSync(p, 'utf8')) as T;
      }
    } catch {
      // try next path
    }
  }
  return null;
}

function writeJsonFileSafe(primaryPath: string, fallbackPath: string, data: unknown): void {
  const raw = JSON.stringify(data, null, 2);
  try {
    const dir = path.dirname(primaryPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(primaryPath, raw, 'utf8');
    return;
  } catch {
    // fallback to /tmp
  }
  try {
    fs.writeFileSync(fallbackPath, raw, 'utf8');
  } catch {
    // ignore read-only disk environments
  }
}

const SENSITIVE_SETTINGS_KEYS = new Set([
  'adminPassword',
  'serviceRoleKey',
  'supabaseServiceRoleKey',
  'dbUrl',
  'geminiApiKey',
  'webhookSecret'
]);

function sanitizeErpSettings(input: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input || {})) {
    if (SENSITIVE_SETTINGS_KEYS.has(k)) continue;
    clean[k] = v;
  }
  return clean;
}

function loadErpSettings(): Record<string, unknown> {
  const stored = readJsonFileSafe<Record<string, unknown>>(PRIMARY_SETTINGS_PATH, FALLBACK_SETTINGS_PATH);
  return sanitizeErpSettings(stored || {});
}

function saveErpSettings(partial: Record<string, unknown>): Record<string, unknown> {
  const current = loadErpSettings();
  const next = sanitizeErpSettings({ ...current, ...partial });
  writeJsonFileSafe(PRIMARY_SETTINGS_PATH, FALLBACK_SETTINGS_PATH, next);
  return next;
}

function isAllowedGasUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (host === 'script.google.com' || host === 'script.googleusercontent.com') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

const ALLOWED_IMAGE_HOSTS = new Set([
  'drive.google.com',
  'drive.usercontent.google.com',
  'docs.google.com'
]);

function isAllowedImageProxyUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return null;
    }
    if (ALLOWED_IMAGE_HOSTS.has(host) || host.endsWith('.googleusercontent.com')) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function requireErpAdmin(req: Request, res: Response, next: NextFunction) {
  const header = String(req.headers.authorization || '');
  const bearer = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (bearer) {
    const adminPayload = verifyAdminSessionToken(bearer);
    if (adminPayload) {
      return next();
    }
  }
  // Fallback to Firebase admin check if Firebase Bearer token is used
  return requireAuth(req as AuthRequest, res, () => requireAdmin(req as AuthRequest, res, next));
}

async function triggerAutoSyncIfEnabled() {
  try {
    const syncCfg = await getSyncSettingsFromDb();
    if (syncCfg.autoSyncOnWrite && syncCfg.gasWebAppUrl) {
      await pushDatabaseToGasWebApp();
    }
  } catch (err) {
    console.error('Background auto-sync to GAS failed:', err);
  }
}

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '20mb' }));

  // =========================================================
  // SERVER TIME & ENV READINESS DIAGNOSTICS
  // =========================================================
  app.get('/api/server-time', (_req, res) => {
    res.json({
      success: true,
      nowMs: Date.now(),
      iso: new Date().toISOString()
    });
  });

  app.get('/api/system/check-env', (_req, res) => {
    const saved = loadErpSettings();
    const gasUrl = String(process.env.GAS_URL || saved.scriptUrl || saved.gasUrl || '').trim();
    const spreadsheetId = String(process.env.SPREADSHEET_ID || saved.spreadsheetId || '').trim();
    const geminiConfigured = Boolean((process.env.GEMINI_API_KEY || '').trim());
    const adminPassConfigured = Boolean((process.env.ADMIN_PASSWORD || '').trim());
    const sessionSecretConfigured = Boolean((process.env.SESSION_SECRET || '').trim());
    const supabaseConfigured = isSupabaseEnvConfigured();
    const sqlConfigured = Boolean(process.env.SQL_HOST && process.env.SQL_DB_NAME);

    const variables = [
      {
        key: 'GEMINI_API_KEY',
        name: 'Google Gemini API Key',
        category: 'Artificial Intelligence',
        required: false,
        configured: geminiConfigured,
        preview: geminiConfigured ? 'Configured (Server Secret)' : null,
        description: 'Digunakan untuk generator soal AI & analisis pendidikan.',
        setupGuide: 'Tambahkan GEMINI_API_KEY di panel Secrets.',
        severity: 'warning' as const
      },
      {
        key: 'GAS_URL',
        name: 'Google Apps Script Web App URL',
        category: 'Database & Cloud Drive',
        required: false,
        configured: Boolean(gasUrl),
        preview: gasUrl ? `${gasUrl.slice(0, 38)}...` : null,
        description: 'URL Web App Google Apps Script untuk sinkronisasi Google Spreadsheet.',
        setupGuide: 'Atur URL Web App GAS di menu Pengaturan.',
        severity: 'info' as const
      },
      {
        key: 'SPREADSHEET_ID',
        name: 'Database Google Spreadsheet ID',
        category: 'Database & Cloud Drive',
        required: false,
        configured: Boolean(spreadsheetId),
        preview: spreadsheetId ? `${spreadsheetId.slice(0, 12)}...` : null,
        description: 'ID Spreadsheet untuk sinkronisasi data 2 arah.',
        setupGuide: 'Atur Spreadsheet ID di menu Pengaturan.',
        severity: 'info' as const
      },
      {
        key: 'SQL_HOST',
        name: 'Cloud SQL PostgreSQL',
        category: 'Database Server',
        required: false,
        configured: sqlConfigured,
        preview: sqlConfigured ? String(process.env.SQL_DB_NAME || 'postgres') : null,
        description: 'Database relasional Cloud SQL PostgreSQL.',
        setupGuide: 'Otomatis dikonfigurasi oleh environment.',
        severity: 'info' as const
      },
      {
        key: 'SUPABASE_URL',
        name: 'Supabase PostgreSQL Sync',
        category: 'Database Cloud',
        required: false,
        configured: supabaseConfigured,
        preview: supabaseConfigured ? 'Configured (Server Secret)' : null,
        description: 'Sinkronisasi cadangan ke Supabase PostgreSQL.',
        setupGuide: 'Atur SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di Secrets.',
        severity: 'info' as const
      },
      {
        key: 'ADMIN_PASSWORD',
        name: 'Admin Portal Passcode',
        category: 'Keamanan',
        required: false,
        configured: adminPassConfigured || Boolean(readJsonFileSafe(PRIMARY_ADMIN_AUTH_PATH, FALLBACK_ADMIN_AUTH_PATH)),
        preview: adminPassConfigured ? 'Configured (Server Secret)' : null,
        description: 'Kredensial Administrator SISTA ROMBEL.',
        setupGuide: 'Atur ADMIN_PASSWORD di Secrets atau buat melalui form Setup Perdana.',
        severity: 'warning' as const
      },
      {
        key: 'SESSION_SECRET',
        name: 'Session Signing Secret',
        category: 'Keamanan',
        required: false,
        configured: sessionSecretConfigured,
        preview: sessionSecretConfigured ? 'Configured' : 'Auto-generated',
        description: 'Kunci penandatanganan token sesi admin.',
        setupGuide: 'Opsional: isi SESSION_SECRET di Secrets.',
        severity: 'info' as const
      }
    ];

    const configuredCount = variables.filter((v) => v.configured).length;
    res.json({
      success: true,
      platform: process.env.VERCEL ? 'vercel' : process.env.NODE_ENV || 'development',
      isVercel: Boolean(process.env.VERCEL),
      allConfigured: configuredCount === variables.length,
      hasCriticalMissing: false,
      summary: {
        total: variables.length,
        configured: configuredCount,
        missing: variables.length - configuredCount,
        criticalMissingCount: 0
      },
      variables,
      checkedAt: new Date().toISOString()
    });
  });

  // =========================================================
  // ADMIN BOOTSTRAP / CLAIM / TOKEN AUTHENTICATION
  // =========================================================
  app.get('/api/auth/admin-bootstrap-status', (_req, res) => {
    const envPass = String(process.env.ADMIN_PASSWORD || '').trim();
    const claimed = readJsonFileSafe<ClaimedAdminRecord>(PRIMARY_ADMIN_AUTH_PATH, FALLBACK_ADMIN_AUTH_PATH);
    const needsClaim = !envPass && !claimed?.passwordHash;
    res.json({
      success: true,
      needsClaim,
      hasEnvPassword: Boolean(envPass)
    });
  });

  app.post('/api/auth/admin-claim', async (req, res) => {
    try {
      const envPass = String(process.env.ADMIN_PASSWORD || '').trim();
      const existingClaim = readJsonFileSafe<ClaimedAdminRecord>(PRIMARY_ADMIN_AUTH_PATH, FALLBACK_ADMIN_AUTH_PATH);
      if (envPass || existingClaim?.passwordHash) {
        return res.status(403).json({
          success: false,
          error: 'Akun Administrator sudah diinisialisasi. Silakan login menggunakan kata sandi yang terdaftar.'
        });
      }

      const username = String(req.body?.username || 'superadmin').trim() || 'superadmin';
      const password = String(req.body?.password || '').trim();
      if (password.length < 8) {
        return res.status(400).json({
          success: false,
          error: 'Kata sandi Superadmin awal minimal 8 karakter.'
        });
      }

      const passwordHash = hashPassword(password);
      writeJsonFileSafe(PRIMARY_ADMIN_AUTH_PATH, FALLBACK_ADMIN_AUTH_PATH, {
        username,
        passwordHash,
        claimedAt: new Date().toISOString()
      } satisfies ClaimedAdminRecord);

      // Sync Admin credential into SISTAKU CBT DB so CBT SSO works seamlessly
      const cbtDb = getDb();
      const existingAdmin = cbtDb.users.find(
        (u) => u.role === 'Admin' && (u.userID.toLowerCase() === username.toLowerCase() || u.userID.toLowerCase() === 'superadmin')
      );
      if (existingAdmin) {
        existingAdmin.passwordHash = passwordHash;
        existingAdmin.isActive = true;
      } else {
        cbtDb.users.push({
          userID: username,
          nama: 'Super Administrator Utama',
          role: 'Admin',
          class: '',
          isActive: true,
          passwordHash,
          sessionToken: '',
          sessionTokens: []
        });
      }
      await saveDb(cbtDb, true);

      const signed = signAdminSessionToken({
        username,
        roleId: 'RL-001',
        roleName: 'Super Administrator'
      });

      return res.json({
        success: true,
        username,
        token: signed.token,
        expiresAt: signed.expiresAt
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'Gagal menginisialisasi akun Administrator.'
      });
    }
  });

  app.post('/api/auth/admin-token', (req, res) => {
    const username = String(req.body?.username || '').trim();
    const password = String(req.body?.password || '').trim();
    if (!username || !password) {
      return res.status(400).json({ success: false, error: 'Username dan kata sandi wajib diisi.' });
    }

    const envPass = String(process.env.ADMIN_PASSWORD || '').trim();
    const claimed = readJsonFileSafe<ClaimedAdminRecord>(PRIMARY_ADMIN_AUTH_PATH, FALLBACK_ADMIN_AUTH_PATH);
    let verified = false;

    if (envPass) {
      verified = safeCompareSecret(password, envPass);
    } else if (claimed?.passwordHash) {
      verified = verifyPassword(password, claimed.passwordHash);
    } else {
      const cbtDb = getDb();
      const adminMatch = cbtDb.users.find(
        (u) =>
          u.role === 'Admin' &&
          u.isActive &&
          u.userID.toLowerCase() === username.toLowerCase()
      );
      if (adminMatch?.passwordHash) {
        verified = verifyPassword(password, adminMatch.passwordHash);
      }
    }

    if (!verified) {
      return res.status(401).json({
        success: false,
        error: 'Username atau kata sandi Administrator tidak valid.'
      });
    }

    const signed = signAdminSessionToken({
      username,
      roleId: 'RL-001',
      roleName: 'Administrator'
    });
    return res.json({
      success: true,
      username,
      token: signed.token,
      expiresAt: signed.expiresAt
    });
  });

  // =========================================================
  // ERP SETTINGS (/api/settings)
  // =========================================================
  app.get('/api/settings', (_req, res) => {
    res.json(loadErpSettings());
  });

  app.post('/api/settings', requireErpAdmin, (req, res) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({ success: false, error: 'Payload settings tidak valid.' });
    }
    const updated = saveErpSettings(req.body as Record<string, unknown>);
    return res.json({ success: true, settings: updated });
  });

  // =========================================================
  // SAFE IMAGE PROXY (/api/proxy-image)
  // =========================================================
  app.get('/api/proxy-image', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    const target = isAllowedImageProxyUrl(rawUrl);
    if (!target) {
      return res.status(400).json({ success: false, error: 'URL gambar tidak diizinkan.' });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const upstream = await fetch(target.toString(), {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal
      });
      if (!upstream.ok) {
        return res.status(upstream.status).end();
      }
      const finalUrl = isAllowedImageProxyUrl(upstream.url || target.toString());
      if (!finalUrl) {
        return res.status(403).json({ success: false, error: 'Redirect domain tidak diizinkan.' });
      }
      const contentType = String(upstream.headers.get('content-type') || '').toLowerCase();
      if (!contentType.startsWith('image/')) {
        return res.status(415).json({ success: false, error: 'Konten bukan merupakan file gambar.' });
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      if (buf.byteLength > 10 * 1024 * 1024) {
        return res.status(413).json({ success: false, error: 'Ukuran gambar melebihi batas 10 MB.' });
      }
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.send(buf);
    } catch {
      return res.status(502).json({ success: false, error: 'Gagal memuat gambar dari sumber.' });
    } finally {
      clearTimeout(timer);
    }
  });

  // =========================================================
  // GOOGLE APPS SCRIPT PROXY & SHEET SYNC ENDPOINTS
  // =========================================================
  const handleGasProxyPost = async (req: Request, res: Response) => {
    const rawUrl = String(req.body?.url || req.query?.url || '').trim();
    const target = isAllowedGasUrl(rawUrl);
    if (!target) {
      return res.status(400).json({
        success: false,
        status: 'error',
        error: 'URL Google Apps Script tidak valid atau bukan domain Apps Script resmi.'
      });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 35000);
    try {
      const upstream = await fetch(target.toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(req.body?.payload ?? req.body ?? {}),
        redirect: 'follow',
        signal: controller.signal
      });
      const text = await upstream.text();
      const trimmed = text.trim();
      if (trimmed.startsWith('<') || trimmed.toLowerCase().includes('<!doctype')) {
        return res.json({
          success: false,
          status: 'html_response',
          isHtml: true,
          error: 'Google Apps Script mengembalikan halaman HTML alih-alih JSON.'
        });
      }
      try {
        return res.json(JSON.parse(trimmed));
      } catch {
        return res.json({ success: upstream.ok, raw: trimmed });
      }
    } catch (err) {
      return res.status(502).json({
        success: false,
        status: 'network_error',
        isOffline: true,
        error: err instanceof Error ? err.message : 'Gagal menghubungi Google Apps Script.'
      });
    } finally {
      clearTimeout(timer);
    }
  };

  app.post('/api/gas-proxy', handleGasProxyPost);
  app.post('/api/gas/proxy', handleGasProxyPost);

  app.get('/api/gas-proxy', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    const target = isAllowedGasUrl(rawUrl);
    if (!target) {
      return res.status(400).json({ success: false, error: 'URL GAS tidak valid.' });
    }
    for (const [k, v] of Object.entries(req.query)) {
      if (k === 'url') continue;
      if (typeof v === 'string') target.searchParams.set(k, v);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 35000);
    try {
      const upstream = await fetch(target.toString(), { redirect: 'follow', signal: controller.signal });
      const text = await upstream.text();
      try {
        return res.json(JSON.parse(text));
      } catch {
        return res.json({ success: false, isHtml: text.trim().startsWith('<'), raw: text.slice(0, 500) });
      }
    } catch (err) {
      return res.status(502).json({
        success: false,
        isOffline: true,
        error: err instanceof Error ? err.message : 'Gagal menghubungi GAS.'
      });
    } finally {
      clearTimeout(timer);
    }
  });

  app.get('/api/sheet-data/:sheetName', async (req, res) => {
    const sheetName = String(req.params.sheetName || '').trim().toUpperCase();
    const saved = loadErpSettings();
    const rawGasUrl = String(req.query.scriptUrl || saved.scriptUrl || saved.gasUrl || process.env.GAS_URL || '').trim();
    const target = isAllowedGasUrl(rawGasUrl);
    if (!target) {
      return res.json({ success: false, data: [], message: `URL GAS belum dikonfigurasi untuk sheet ${sheetName}.` });
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const upstream = await fetch(target.toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'GET_SHEET',
          sheetName,
          spreadsheetId: String(req.query.spreadsheetId || saved.spreadsheetId || '')
        }),
        redirect: 'follow',
        signal: controller.signal
      });
      const json = (await upstream.json().catch(() => null)) as { data?: unknown[]; status?: string } | null;
      const rows = Array.isArray(json?.data) ? json.data : [];
      return res.json({ success: rows.length > 0 || json?.status === 'success', data: rows });
    } catch {
      return res.json({ success: false, data: [], message: `Gagal memuat sheet ${sheetName}.` });
    } finally {
      clearTimeout(timer);
    }
  });

  app.get('/api/sync-sheets', async (req, res) => {
    const sheetsParam = String(req.query.sheets || '');
    const names = sheetsParam
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    const saved = loadErpSettings();
    const rawGasUrl = String(saved.scriptUrl || saved.gasUrl || process.env.GAS_URL || '').trim();
    const target = isAllowedGasUrl(rawGasUrl);
    if (!target || names.length === 0) {
      return res.json({ success: false, data: {}, message: 'URL GAS belum dikonfigurasi atau daftar sheet kosong.' });
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      const upstream = await fetch(target.toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'GET_SHEETS_BATCH',
          sheets: names,
          spreadsheetId: String(saved.spreadsheetId || '')
        }),
        redirect: 'follow',
        signal: controller.signal
      });
      const json = (await upstream.json().catch(() => null)) as Record<string, unknown> | null;
      if (json && typeof json === 'object') {
        return res.json({ success: true, source: 'gas', data: json.data ?? json });
      }
      return res.json({ success: false, data: {} });
    } catch {
      return res.json({ success: false, data: {} });
    } finally {
      clearTimeout(timer);
    }
  });

  app.get('/api/sync-all-sheets', async (_req, res) => {
    const saved = loadErpSettings();
    const rawGasUrl = String(saved.scriptUrl || saved.gasUrl || process.env.GAS_URL || '').trim();
    const target = isAllowedGasUrl(rawGasUrl);
    if (!target) {
      return res.json({ success: false, data: {}, message: 'URL GAS belum dikonfigurasi.' });
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 35000);
    try {
      const upstream = await fetch(target.toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'GET_ALL_SHEETS',
          spreadsheetId: String(saved.spreadsheetId || '')
        }),
        redirect: 'follow',
        signal: controller.signal
      });
      const json = (await upstream.json().catch(() => null)) as Record<string, unknown> | null;
      if (json && typeof json === 'object') {
        const dataMap = (json.data && typeof json.data === 'object' ? json.data : json) as Record<string, unknown>;
        return res.json({ success: true, sheetCount: Object.keys(dataMap).length, data: dataMap });
      }
      return res.json({ success: false, data: {} });
    } catch {
      return res.json({ success: false, data: {} });
    } finally {
      clearTimeout(timer);
    }
  });

  // =========================================================
  // SUPABASE SETTINGS SUMMARY (SAFE MASKED METADATA ONLY)
  // =========================================================
  app.get('/api/supabase/config', requireErpAdmin, (_req, res) => {
    const saved = loadErpSettings();
    const envUrl = String(process.env.SUPABASE_URL || '').trim();
    res.json({
      success: true,
      config: {
        enabled: isSupabaseEnvConfigured() || Boolean(saved.supabaseEnabled),
        supabaseUrl: envUrl || String(saved.supabaseUrl || ''),
        syncMode: String(saved.supabaseSyncMode || 'standby'),
        schemaName: String(saved.supabaseSchemaName || 'public'),
        hasAnonKey: Boolean((process.env.SUPABASE_ANON_KEY || '').trim()),
        hasServiceRoleKey: Boolean((process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim()),
        hasDbUrl: Boolean(process.env.SQL_HOST && process.env.SQL_DB_NAME)
      }
    });
  });

  app.post('/api/supabase/config', requireErpAdmin, (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    saveErpSettings({
      supabaseEnabled: Boolean(body.enabled),
      supabaseUrl: typeof body.supabaseUrl === 'string' ? body.supabaseUrl.trim() : '',
      supabaseSyncMode: typeof body.syncMode === 'string' ? body.syncMode : 'standby',
      supabaseSchemaName: typeof body.schemaName === 'string' ? body.schemaName : 'public'
    });
    return res.json({
      success: true,
      message: 'Preferensi sinkronisasi tersimpan. Kunci rahasia (Service Role Key) dikonfigurasi via panel Secrets server.'
    });
  });

  app.get('/api/supabase/status-summary', async (_req, res) => {
    try {
      const status = isSupabaseEnvConfigured() ? await getSupabaseStatus() : null;
      const syncCfg = await getSyncSettingsFromDb().catch(() => null);
      res.json({
        success: true,
        configured: isSupabaseEnvConfigured(),
        connected: Boolean(status?.connected),
        webhookSync: syncCfg
          ? {
              lastSyncAt: syncCfg.lastSyncAt,
              lastSyncDirection: syncCfg.lastSyncDirection,
              lastSyncSummary: syncCfg.lastSyncSummary
            }
          : null
      });
    } catch {
      res.json({ success: true, configured: false, connected: false, webhookSync: null });
    }
  });

  // =========================================================
  // SISTAKU CBT & PENILAIAN KARAKTER ROUTES
  // =========================================================
  registerSistakuRoutes(app);

  // =========================================================
  // PUBLIC PORTAL & LEGACY CLOUD SQL CBT ROUTES
  // =========================================================
  app.get('/api/public/config', async (_req, res) => {
    try {
      const config = await getPublicPortalConfig();
      res.json({ config });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal memuat portal.' });
    }
  });

  app.post('/api/cbt/student-login', async (req, res) => {
    try {
      const { userId, password, pin } = req.body as {
        userId?: string;
        password?: string;
        pin?: string;
      };
      if (!userId || !password) {
        return res.status(400).json({ success: false, message: 'ID Pengguna dan Password wajib diisi.' });
      }
      const result = await authenticateStudentForCbt(String(userId), String(password), String(pin || ''));
      if (!result.success) {
        return res.status(401).json(result);
      }
      const studentToken = signStudentToken(result.user.id, result.exam.id);
      return res.json({ ...result, studentToken });
    } catch (err) {
      return res.status(500).json({
        success: false,
        message: err instanceof Error ? err.message : 'Terjadi kesalahan saat verifikasi CBT.'
      });
    }
  });

  app.post('/api/cbt/progress', requireStudentAuth, async (req: AuthRequest, res) => {
    try {
      const sess = req.studentSession!;
      const { answers, startTime, violationCount } = req.body as {
        answers: Record<string, unknown>;
        startTime: string;
        violationCount: number;
      };
      await saveStudentProgressInDb(
        sess.examId,
        sess.studentId,
        answers || {},
        String(startTime || ''),
        Number(violationCount) || 0
      );
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal menyimpan progres.' });
    }
  });

  app.post('/api/cbt/submit', requireStudentAuth, async (req: AuthRequest, res) => {
    try {
      const sess = req.studentSession!;
      const { answers, startTime, status, violationCount } = req.body as {
        answers: Record<string, unknown>;
        startTime: string;
        status?: 'In Progress' | 'Completed' | 'Curang';
        violationCount?: number;
      };
      const finalResp = await submitStudentExamInDb(
        sess.examId,
        sess.studentId,
        answers || {},
        String(startTime || ''),
        status || 'Completed',
        Number(violationCount) || 0
      );
      void triggerAutoSyncIfEnabled();
      res.json({ success: true, response: finalResp });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal mengumpulkan ujian.' });
    }
  });

  // =========================================================
  // GAS WEBHOOK ROUTE (GAS -> POSTGRESQL REALTIME SYNC)
  // =========================================================
  app.post('/api/sync/webhook', async (req, res) => {
    try {
      const expectedToken = (process.env.GAS_SYNC_TOKEN || '').trim();
      const providedToken = String(req.headers['x-sync-token'] || req.body?.token || '').trim();
      if (!expectedToken) {
        return res.status(403).json({
          success: false,
          message: 'GAS_SYNC_TOKEN belum dikonfigurasi di server environment.'
        });
      }
      const bufExpected = Buffer.from(expectedToken);
      const bufProvided = Buffer.from(providedToken);
      if (bufExpected.length !== bufProvided.length || !crypto.timingSafeEqual(bufExpected, bufProvided)) {
        return res.status(401).json({ success: false, message: 'Token sinkronisasi tidak valid.' });
      }
      const bundle = req.body?.bundle || req.body;
      const result = await applyIncomingGasBundleToDb(bundle, 'Webhook GAS -> PostgreSQL');
      return res.json(result);
    } catch (err) {
      return res.status(500).json({
        success: false,
        message: err instanceof Error ? err.message : 'Gagal memproses sinkronisasi GAS.'
      });
    }
  });

  // =========================================================
  // STAFF / ADMIN PROTECTED ROUTES (CLOUD SQL WORKSPACE)
  // =========================================================
  app.get('/api/state', requireAuth, async (req: AuthRequest, res) => {
    try {
      const state = await getFullWorkspaceState();
      res.json({
        authUser: req.authUser,
        state
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal memuat data.' });
    }
  });

  app.post('/api/reset-demo', requireAuth, requireAdmin, async (_req, res) => {
    try {
      await seedDatabaseIfEmpty(true);
      const state = await getFullWorkspaceState();
      res.json({ success: true, state });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal reset demo.' });
    }
  });

  app.patch('/api/users/:id/toggle', requireAuth, requireAdmin, async (req, res) => {
    try {
      const { toggleSchoolUserStatusInDb } = await import('./src/db/repository.ts');
      await toggleSchoolUserStatusInDb(req.params.id);
      void triggerAutoSyncIfEnabled();
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal mengubah status.' });
    }
  });

  app.patch('/api/exams/:id/toggle', requireAuth, async (req, res) => {
    try {
      const { toggleExamStatusInDb } = await import('./src/db/repository.ts');
      await toggleExamStatusInDb(req.params.id);
      void triggerAutoSyncIfEnabled();
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal mengubah status ujian.' });
    }
  });

  app.post('/api/questions/bulk-delete', requireAuth, async (req, res) => {
    try {
      const { deleteBulkQuestionsInDb } = await import('./src/db/repository.ts');
      await deleteBulkQuestionsInDb((req.body?.ids || []) as string[]);
      void triggerAutoSyncIfEnabled();
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal menghapus soal.' });
    }
  });

  app.post('/api/questions/copy', requireAuth, async (req, res) => {
    try {
      const { copyQuestionsToExamInDb } = await import('./src/db/repository.ts');
      const { sourceExamId, targetExamId, qIds } = req.body as {
        sourceExamId: string;
        targetExamId: string;
        qIds: string[];
      };
      const copied = await copyQuestionsToExamInDb(sourceExamId, targetExamId, qIds || []);
      void triggerAutoSyncIfEnabled();
      res.json({ success: true, copied });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal menyalin soal.' });
    }
  });

  app.post('/api/responses/:id/essay-grades', requireAuth, async (req, res) => {
    try {
      const { perQuestionScores, totalEssayScore } = req.body as {
        perQuestionScores: Record<string, number>;
        totalEssayScore: number;
      };
      const finalScore = await saveEssayGradesInDb(
        req.params.id,
        perQuestionScores || {},
        Number(totalEssayScore) || 0
      );
      void triggerAutoSyncIfEnabled();
      res.json({ success: true, finalScore });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal menyimpan nilai esai.' });
    }
  });

  app.post('/api/responses/unlock', requireAuth, async (req, res) => {
    try {
      await unlockResponseInDb((req.body?.ids || []) as string[]);
      void triggerAutoSyncIfEnabled();
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal unlock peserta.' });
    }
  });

  app.post('/api/responses/reset', requireAuth, async (req, res) => {
    try {
      await resetResponseInDb((req.body?.ids || []) as string[]);
      void triggerAutoSyncIfEnabled();
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal reset peserta.' });
    }
  });

  // 13 Data Master & 19 Sidebar Modules (Admin)
  app.post('/api/modules/bulk-import', requireAuth, requireAdmin, async (req, res) => {
    try {
      const { sheets, syncSiswaToUsers } = req.body as {
        sheets: Array<{ key: string; rows: GenericRecord[] }>;
        syncSiswaToUsers: boolean;
      };
      const result = await importMultiSheetBundleInDb(sheets || [], Boolean(syncSiswaToUsers));
      const freshState = await getFullWorkspaceState();
      void triggerAutoSyncIfEnabled();
      res.json({ success: true, ...result, state: freshState });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal import massal.' });
    }
  });

  app.post('/api/modules/:key', requireAuth, requireAdmin, async (req, res) => {
    try {
      const key = decodeURIComponent(req.params.key) as DataMasterKey | SidebarModuleKey;
      const { record, originalId } = req.body as {
        record: GenericRecord;
        originalId?: string;
      };
      const saved = await saveModuleRecordInDb(key, record, originalId);
      void triggerAutoSyncIfEnabled();
      res.json({ success: true, record: saved });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal menyimpan data modul.' });
    }
  });

  app.delete('/api/modules/:key/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
      const key = decodeURIComponent(req.params.key);
      const id = decodeURIComponent(req.params.id);
      await deleteModuleRecordInDb(key, id);
      void triggerAutoSyncIfEnabled();
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal menghapus data modul.' });
    }
  });

  app.post('/api/modules/:key/import', requireAuth, requireAdmin, async (req, res) => {
    try {
      const key = decodeURIComponent(req.params.key);
      const rows = (req.body?.rows || []) as GenericRecord[];
      const count = await importModuleRecordsInDb(key, rows);
      void triggerAutoSyncIfEnabled();
      res.json({ success: true, count });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal import modul.' });
    }
  });

  // =========================================================
  // 2-WAY GAS SYNC SETTINGS & ACTIONS (ADMIN ONLY)
  // =========================================================
  app.get('/api/sync/settings', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const settings = await getSyncSettingsFromDb();
      res.json({ success: true, settings });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal memuat pengaturan sync.' });
    }
  });

  app.put('/api/sync/settings', requireAuth, requireAdmin, async (req, res) => {
    try {
      const { gasWebAppUrl, autoSyncOnWrite } = req.body as {
        gasWebAppUrl?: string;
        autoSyncOnWrite?: boolean;
      };
      const settings = await saveSyncSettingsInDb(
        String(gasWebAppUrl || ''),
        Boolean(autoSyncOnWrite)
      );
      res.json({ success: true, settings });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'URL GAS tidak valid.' });
    }
  });

  app.post('/api/sync/push', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const result = await pushDatabaseToGasWebApp();
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal push ke GAS.' });
    }
  });

  app.post('/api/sync/pull', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const result = await pullGasWebAppToDatabase();
      const state = await getFullWorkspaceState();
      res.json({ ...result, state });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal tarik dari GAS.' });
    }
  });

  app.get('/api/download/keuangan-tabungan.zip', (_req, res) => {
    const bundleCandidates = [
      path.join(DATA_DIR, 'keuangan-tabungan-bundle.zip'),
      path.resolve(process.cwd(), 'public', 'keuangan-tabungan-bundle.zip'),
    ];
    const target = bundleCandidates.find((p) => fs.existsSync(p));
    if (!target) {
      res.status(404).json({ success: false, error: 'Paket ZIP Keuangan & Tabungan belum tersedia.' });
      return;
    }
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="keuangan-tabungan-bundle.zip"');
    res.sendFile(target);
  });

  const MODULE_ZIP_MAP: Record<string, string> = {
    'keuangan-tabungan': 'keuangan-tabungan-bundle.zip',
    siswa: 'siswa-bundle.zip',
    laporan: 'laporan-bundle.zip',
    absensi: 'absensi-bundle.zip',
    'ujian-cbt': 'ujian-cbt-bundle.zip',
    'akademik-penugasan': 'akademik-penugasan-bundle.zip',
    'operasional-lainnya': 'operasional-lainnya-bundle.zip',
    'semua-src': 'semua-aplikasi-src-bundle.zip',
    spmb: 'spmb-bundle.zip',
    'portal-publik': 'portal-publik-bundle.zip',
    'portal-siswa': 'portal-siswa-bundle.zip',
    'portal-orang-tua': 'portal-orang-tua-bundle.zip',
    guru: 'guru-bundle.zip',
    superadmin: 'superadmin-bundle.zip',
    tampilan: 'tampilan-bundle.zip',
  };

  app.get('/api/download/modul/:bundleId', (req, res) => {
    const rawId = String(req.params.bundleId || '').replace(/\.zip$/i, '').trim().toLowerCase();
    const zipFilename = MODULE_ZIP_MAP[rawId];
    if (!zipFilename) {
      res.status(404).json({ success: false, error: 'Paket modul tidak ditemukan.' });
      return;
    }
    const target = path.join(DATA_DIR, zipFilename);
    if (!fs.existsSync(target)) {
      res.status(404).json({ success: false, error: `File ${zipFilename} belum tersedia.` });
      return;
    }
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${zipFilename}"`);
    res.sendFile(target);
  });

  // Prevent unknown /api/* requests from returning SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ success: false, error: 'Endpoint API tidak ditemukan.' });
  });

  return app;
}

async function startServer() {
  const app = createApiApp();

  // =========================================================
  // VITE DEV MIDDLEWARE OR PRODUCTION STATIC HOSTING
  // =========================================================
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

const isVercel = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
const isDirectExecution = (() => {
  try {
    return Boolean(process.argv[1]) && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
  } catch {
    return false;
  }
})();

if (!isVercel && isDirectExecution) {
  startServer().catch(err => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

export default createApiApp;
