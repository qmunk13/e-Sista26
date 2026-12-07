import { db } from './db';

export interface AuditLogItem {
  id: string;
  timestamp: string;
  user: string;
  role: string;
  modul: string;
  aksi: string;
  target: string;
  rincian: string;
  ipAddress?: string;
  status: 'SUKSES' | 'PERINGATAN' | 'GAGAL' | string;
}

export function ensureAuditLogSeedData(): AuditLogItem[] {
  const existing = db.get<AuditLogItem>('audit_logs') || [];
  if (Array.isArray(existing) && existing.length > 0) {
    return existing;
  }
  const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
  const initialLogs: AuditLogItem[] = [
    {
      id: 'AUDIT-INIT-001',
      timestamp: nowStr,
      user: 'Superadmin',
      role: 'Super Administrator',
      modul: 'Sistem & Keamanan',
      aksi: 'SINKRON',
      target: 'Inisialisasi Sistem SISTAKU',
      rincian: 'Log audit keamanan aktif memantau perubahan data master, akademik, keuangan, dan otentikasi.',
      ipAddress: '127.0.0.1',
      status: 'SUKSES',
    },
  ];
  db.set('audit_logs', initialLogs, { skipPush: true });
  return initialLogs;
}
