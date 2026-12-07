import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const ADMIN_ALLOWED_ROLE_IDS = new Set(['RL-001', 'RL-002', 'RL-003', 'RL-004']);

const ADMIN_SECRET_PATH = path.resolve(process.cwd(), 'data', '.admin_session_secret');
let cachedAdminSessionSecret: string | null = null;

function getAdminSessionSecret(): string {
  const envSecret = String(process.env.SESSION_SECRET || '').trim();
  if (envSecret.length >= 16) return envSecret;
  if (cachedAdminSessionSecret) return cachedAdminSessionSecret;
  try {
    const dir = path.dirname(ADMIN_SECRET_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    if (fs.existsSync(ADMIN_SECRET_PATH)) {
      const existing = fs.readFileSync(ADMIN_SECRET_PATH, 'utf8').trim();
      if (existing.length >= 32) {
        cachedAdminSessionSecret = existing;
        return existing;
      }
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(ADMIN_SECRET_PATH, generated, 'utf8');
    cachedAdminSessionSecret = generated;
    return generated;
  } catch {
    cachedAdminSessionSecret = crypto.randomBytes(32).toString('hex');
    return cachedAdminSessionSecret;
  }
}

export function safeCompareSecret(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(String(a || '')).digest();
  const digestB = crypto.createHash('sha256').update(String(b || '')).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function signAdminSessionToken(payload: {
  username: string;
  roleId: string;
  roleName: string;
}): {
  token: string;
  expiresAt: number;
} {
  const expiresAt = Date.now() + 12 * 60 * 60 * 1000;
  const body = Buffer.from(
    JSON.stringify({
      u: payload.username,
      r: payload.roleId,
      rn: payload.roleName,
      exp: expiresAt,
    }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getAdminSessionSecret()).update(body).digest('base64url');
  return { token: `${body}.${sig}`, expiresAt };
}

export function verifyAdminSessionToken(
  token: string
): { username: string; roleId: string; roleName: string; exp: number } | null {
  const parts = String(token || '').trim().split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', getAdminSessionSecret()).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() >= parsed.exp) return null;
    if (!ADMIN_ALLOWED_ROLE_IDS.has(String(parsed.r || '').toUpperCase())) return null;
    return parsed;
  } catch {
    return null;
  }
}
