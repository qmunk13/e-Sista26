import { NextFunction, Request, Response } from 'express';
import { DecodedIdToken } from 'firebase-admin/auth';
import { getOrCreateUser } from '../db/users.ts';
import { adminAuth } from '../lib/firebase-admin.ts';
import { StudentSessionPayload, verifyStudentToken } from '../lib/password.ts';

export interface AuthUserContext {
  uid: string;
  email: string;
  displayName: string;
  role: 'Admin' | 'Guru';
}

export interface AuthRequest extends Request {
  firebaseToken?: DecodedIdToken;
  authUser?: AuthUserContext;
  studentSession?: StudentSessionPayload;
}

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing token' });
  }

  const token = authHeader.slice(7).trim();
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const dbUser = await getOrCreateUser(
      decoded.uid,
      decoded.email || '',
      decoded.name || decoded.email || 'Pengguna'
    );
    req.firebaseToken = decoded;
    req.authUser = {
      uid: dbUser.uid,
      email: dbUser.email,
      displayName: dbUser.displayName,
      role: dbUser.role === 'Admin' ? 'Admin' : 'Guru'
    };
    return next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};

export const requireAdmin = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.authUser || req.authUser.role !== 'Admin') {
    return res.status(403).json({ error: 'Forbidden: Admin access required' });
  }
  return next();
};

export const requireStudentAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing student token' });
  }
  const token = authHeader.slice(7).trim();
  const stuPayload = verifyStudentToken(token);
  if (stuPayload) {
    req.studentSession = stuPayload;
    return next();
  }
  return res.status(401).json({ error: 'Unauthorized: Invalid or expired student session' });
};
