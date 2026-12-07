import React, { useState, useEffect } from 'react';
import { useStore } from '../store';
import { 
  Lock, 
  User, 
  Eye, 
  EyeOff, 
  ArrowRight,
  Globe
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { setActiveRole } from '../lib/permissions';
import { recordUserSession } from '../lib/auditLogger';
import { AuthService } from '../services/authService';
import { syncCoreSpreadsheetData } from '../utils/coreDataSync';
import { requestAdminToken, setAdminBearerToken } from '../lib/adminSession';
import { setAuthToken } from '../components/sista-cbt/api';

interface LoginProps {
  onOpenPublicPortal?: () => void;
}

async function syncSsoSessionToCbt(
  bearerToken: string | undefined,
  userId: string,
  password: string
): Promise<void> {
  if (bearerToken) {
    try {
      const resp = await fetch('/api/auth/erp-sso', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          Authorization: `Bearer ${bearerToken}`,
        },
        credentials: 'include',
      });
      const sso = await resp.json().catch(() => null);
      if (resp.ok && sso?.success && sso?.token) {
        setAuthToken(sso.token);
        return;
      }
    } catch {}
  }

  if (!userId || !password) return;
  try {
    const resp = await fetch('/api/auth/erp-sso', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      credentials: 'include',
      body: JSON.stringify({ userId, password }),
    });
    const sso = await resp.json().catch(() => null);
    if (resp.ok && sso?.success && sso?.token) {
      setAuthToken(sso.token);
    }
  } catch {}
}

export default function Login({ onOpenPublicPortal }: LoginProps) {
  const { login, settings, students, teachers } = useStore();
  
  // Single Clean Input State
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [needsAdminClaim, setNeedsAdminClaim] = useState(false);
  const [claimMode, setClaimMode] = useState(false);
  const [confirmClaimPassword, setConfirmClaimPassword] = useState('');

  const schoolName = settings?.schoolName || 'ROMBEL KTCT';
  const subtitle = 'ROMBONGAN BELAJAR KARANG TARUNA KECAMATAN TAMBORA';
  const tahunPelajaran = settings?.tahunPelajaran || '2026/2027';

  // Sinkronisasi data akun sheet USERS & status inisialisasi admin di latar belakang
  useEffect(() => {
    AuthService.fetchUsersFromSpreadsheet(settings?.spreadsheetId, true).catch(() => {});
    syncCoreSpreadsheetData().catch(() => {});
    fetch('/api/auth/admin-bootstrap-status')
      .then((r) => r.json())
      .then((d) => {
        if (d?.success && d?.needsClaim) {
          setNeedsAdminClaim(true);
        }
      })
      .catch(() => {});
  }, [settings?.spreadsheetId]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanInput = identifier.trim();
    const query = cleanInput.toLowerCase();
    const passClean = password.trim();

    if (!cleanInput) {
      setError('Silakan masukkan Username atau NISN Anda.');
      return;
    }

    if (!passClean) {
      setError('Silakan masukkan kata sandi Anda.');
      return;
    }

    setIsLoggingIn(true);

    // 1. CEK AKUN DARI SHEET USER / USERS GOOGLE SPREADSHEET
    let loadedUsers = AuthService.getLoadedUsers();
    if (loadedUsers.length === 0) {
      try {
        loadedUsers = await AuthService.fetchUsersFromSpreadsheet(settings?.spreadsheetId, true);
      } catch {}
    }

    const sheetUserMatch = loadedUsers.find(u => {
      if (!u) return false;
      const uName = (u.username || '').toLowerCase();
      const uNip = (u.nipNisn || '').toLowerCase();
      const uEmail = (u.email || '').toLowerCase();
      const uId = (u.id || '').toLowerCase();
      const uUserId = (u.userId || '').toLowerCase();
      return uName === query || uNip === query || uEmail === query || uId === query || uUserId === query;
    });

    if (sheetUserMatch) {
      const statusUpper = (sheetUserMatch.status || 'AKTIF').toUpperCase();
      if (statusUpper.includes('NON') || statusUpper.includes('TIDAK') || statusUpper === 'KELUAR') {
        setIsLoggingIn(false);
        setError(`Akun "${sheetUserMatch.nama || cleanInput}" berstatus ${sheetUserMatch.status}. Hubungi administrator sekolah.`);
        return;
      }

      const dbPass = (sheetUserMatch.password || '').trim();
      const isSheetPassValid = dbPass
        ? passClean === dbPass
        : Boolean(
            (sheetUserMatch.nipNisn && sheetUserMatch.nipNisn !== '-' && passClean === sheetUserMatch.nipNisn.trim()) ||
            (sheetUserMatch.username && passClean === sheetUserMatch.username.trim())
          );

      if (isSheetPassValid) {
        let targetRoleId = 'RL-026';
        const rUpper = (sheetUserMatch.role || sheetUserMatch.roleId || '').toUpperCase();
        if (rUpper.includes('ADMIN') || rUpper.includes('SUPER') || query === 'admin' || query === 'superadmin') {
          targetRoleId = 'RL-001';
        } else if (rUpper.includes('GURU')) {
          targetRoleId = 'RL-019';
        } else if (rUpper.includes('ORTU') || rUpper.includes('PARENT')) {
          targetRoleId = 'RL-027';
        } else if (sheetUserMatch.roleId && sheetUserMatch.roleId.startsWith('RL-')) {
          targetRoleId = sheetUserMatch.roleId;
        }

        setActiveRole(targetRoleId);
        try {
          localStorage.setItem('sista_is_authenticated', 'true');
          sessionStorage.setItem('sista_is_authenticated', 'true');
          localStorage.setItem('current_active_role_id', targetRoleId);
          sessionStorage.setItem('current_active_role_id', targetRoleId);
          localStorage.setItem('authenticated_user', JSON.stringify(sheetUserMatch));
          sessionStorage.setItem('authenticated_user', JSON.stringify(sheetUserMatch));
          localStorage.setItem('ERP_active_portal', 'erp');
          sessionStorage.setItem('ERP_active_portal', 'erp');

          if (targetRoleId === 'RL-026') {
            const sId = sheetUserMatch.id || sheetUserMatch.userId || cleanInput;
            sessionStorage.setItem('portal_active_student_id', sId);
            localStorage.setItem('portal_active_student_id', sId);
            sessionStorage.setItem('current_auth_student_id', sId);
            localStorage.setItem('current_auth_student_id', sId);
          } else if (targetRoleId === 'RL-027') {
            const sId = sheetUserMatch.id || sheetUserMatch.userId || cleanInput;
            sessionStorage.setItem('portal_parent_student_id', sId);
            localStorage.setItem('portal_parent_student_id', sId);
          }
        } catch {}

        recordUserSession({
          id: sheetUserMatch.id || `USR-${targetRoleId}`,
          name: sheetUserMatch.nama || sheetUserMatch.name || cleanInput,
          role: sheetUserMatch.role || targetRoleId,
          username: sheetUserMatch.username || cleanInput
        });

        let adminBearer: string | undefined;
        if (['RL-001', 'RL-002', 'RL-003', 'RL-004'].includes(String(targetRoleId).toUpperCase())) {
          const adminRes = await requestAdminToken(sheetUserMatch.username || cleanInput, passClean).catch(() => null);
          if (adminRes?.success && adminRes.token) {
            adminBearer = adminRes.token;
          }
        }
        await syncSsoSessionToCbt(
          adminBearer,
          sheetUserMatch.username || sheetUserMatch.nipNisn || cleanInput,
          passClean
        );

        setIsLoggingIn(false);
        login(sheetUserMatch, targetRoleId);
        return;
      } else {
        setIsLoggingIn(false);
        setError('Kata sandi tidak sesuai dengan data akun pada Sheet USERS!');
        return;
      }
    }

    // 2. CEK KREDENSIAL ADMINISTRATOR DI SERVER (jika tidak terdaftar di Sheet USERS, atau inisialisasi perdana)
    if (claimMode && needsAdminClaim) {
      if (passClean.length < 8) {
        setIsLoggingIn(false);
        setError('Kata sandi Superadmin awal minimal 8 karakter.');
        return;
      }
      if (passClean !== confirmClaimPassword.trim()) {
        setIsLoggingIn(false);
        setError('Konfirmasi kata sandi tidak cocok.');
        return;
      }
      try {
        const claimResp = await fetch('/api/auth/admin-claim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: cleanInput || 'superadmin', password: passClean })
        });
        const claimData = await claimResp.json().catch(() => ({}));
        if (!claimResp.ok || !claimData?.success || !claimData?.token) {
          setIsLoggingIn(false);
          setError(claimData?.error || 'Gagal menginisialisasi akun Superadmin.');
          return;
        }
        setAdminBearerToken(String(claimData.token), Number(claimData.expiresAt || 0) || undefined);
        await syncSsoSessionToCbt(String(claimData.token), claimData.username || cleanInput, passClean);
        const claimedUser = {
          id: 'USR_SUPERADMIN',
          username: claimData.username || cleanInput,
          nama: 'Super Administrator Utama',
          role: 'SUPERADMIN',
          roleId: 'RL-001'
        };
        setActiveRole('RL-001');
        try {
          localStorage.setItem('sista_is_authenticated', 'true');
          sessionStorage.setItem('sista_is_authenticated', 'true');
          localStorage.setItem('current_active_role_id', 'RL-001');
          sessionStorage.setItem('current_active_role_id', 'RL-001');
          localStorage.setItem('authenticated_user', JSON.stringify(claimedUser));
          sessionStorage.setItem('authenticated_user', JSON.stringify(claimedUser));
          localStorage.setItem('ERP_active_portal', 'erp');
          sessionStorage.setItem('ERP_active_portal', 'erp');
        } catch {}
        setIsLoggingIn(false);
        login(claimedUser, 'RL-001');
        return;
      } catch (err: any) {
        setIsLoggingIn(false);
        setError(err?.message || 'Gagal menghubungi server.');
        return;
      }
    }

    const correctUsername = (settings?.adminUsername || 'admin_ktct').trim().toLowerCase();
    const isFallbackAdminIdentity =
      query === correctUsername ||
      query === 'admin' ||
      query === 'superadmin' ||
      query === 'admin_ktct';

    if (isFallbackAdminIdentity) {
      const serverAuth = await requestAdminToken(query, passClean);
      if (serverAuth.success && serverAuth.token) {
        await syncSsoSessionToCbt(serverAuth.token, query, passClean);
        setActiveRole('RL-001');
        const adminUserObj = {
          id: 'USR_SUPERADMIN',
          username: query,
          nama: 'Super Administrator Utama',
          role: 'SUPERADMIN',
          roleId: 'RL-001'
        };
        try {
          localStorage.setItem('sista_is_authenticated', 'true');
          sessionStorage.setItem('sista_is_authenticated', 'true');
          localStorage.setItem('current_active_role_id', 'RL-001');
          sessionStorage.setItem('current_active_role_id', 'RL-001');
          localStorage.setItem('authenticated_user', JSON.stringify(adminUserObj));
          sessionStorage.setItem('authenticated_user', JSON.stringify(adminUserObj));
          localStorage.setItem('ERP_active_portal', 'erp');
          sessionStorage.setItem('ERP_active_portal', 'erp');
        } catch {}

        recordUserSession({
          id: 'USR-RL-001',
          name: 'Super Administrator Utama',
          role: 'SUPERADMIN',
          username: query
        });

        setIsLoggingIn(false);
        login(adminUserObj, 'RL-001');
        return;
      }
    }

    // 3. VERIFIKASI SISWA AKTIF DARI MASTER DATA (WAJIB MEMILIKI KATA SANDI VALID)
    if (students && students.length > 0) {
      const cleanDigits = cleanInput.replace(/\D/g, '');
      const sMatch = students.find((s: any) => {
        const sNisn = String(s.nisn || s.NISN || '').trim();
        const sNopdkt = String(s.nopdkt || s.noPdkt || s.nis || '').trim();
        const sNama = String(s.nama || s.name || '').trim().toLowerCase();
        if (sNisn && (sNisn === cleanInput || (cleanDigits.length >= 6 && sNisn.replace(/\D/g, '') === cleanDigits))) return true;
        if (sNopdkt && sNopdkt === cleanInput) return true;
        if (sNama && sNama === query) return true;
        return false;
      });

      const storedStudentPass = String((sMatch as any)?.password || (sMatch as any)?.Password || '').trim();
      if (sMatch && storedStudentPass && passClean === storedStudentPass) {
        const studentUserObj = {
          id: sMatch.id,
          username: sMatch.nisn || sMatch.nopdkt || sMatch.id,
          nama: sMatch.name || sMatch.nama,
          role: 'SISWA',
          roleId: 'RL-026'
        };
        try {
          localStorage.setItem('sista_is_authenticated', 'true');
          sessionStorage.setItem('sista_is_authenticated', 'true');
          localStorage.setItem('portal_active_student_id', sMatch.id);
          sessionStorage.setItem('portal_active_student_id', sMatch.id);
          localStorage.setItem('current_auth_student_id', sMatch.id);
          sessionStorage.setItem('current_auth_student_id', sMatch.id);
          localStorage.setItem('authenticated_user', JSON.stringify(studentUserObj));
          sessionStorage.setItem('authenticated_user', JSON.stringify(studentUserObj));
          localStorage.setItem('current_active_role_id', 'RL-026');
          sessionStorage.setItem('current_active_role_id', 'RL-026');
          localStorage.setItem('ERP_active_portal', 'erp');
          sessionStorage.setItem('ERP_active_portal', 'erp');
        } catch {}
        setActiveRole('RL-026');
        await syncSsoSessionToCbt(undefined, sMatch.nisn || sMatch.nopdkt || cleanInput, passClean);
        setIsLoggingIn(false);
        login(studentUserObj, 'RL-026');
        return;
      }
    }

    // 4. VERIFIKASI GURU DARI MASTER DATA (WAJIB MEMILIKI KATA SANDI VALID)
    if (teachers && teachers.length > 0) {
      const tMatch = teachers.find((t: any) => {
        const tNip = String(t.nip || '').trim().toLowerCase();
        const tNik = String(t.nik || '').trim().toLowerCase();
        const tNama = String(t.name || t.nama || '').trim().toLowerCase();
        return tNip === query || tNik === query || tNama === query;
      });

      const storedTeacherPass = String((tMatch as any)?.password || (tMatch as any)?.Password || '').trim();
      if (tMatch && storedTeacherPass && passClean === storedTeacherPass) {
        const teacherUserObj = {
          id: tMatch.id,
          username: tMatch.nip || query,
          nama: tMatch.name || tMatch.nama,
          role: 'GURU',
          roleId: 'RL-019'
        };
        try {
          localStorage.setItem('sista_is_authenticated', 'true');
          sessionStorage.setItem('sista_is_authenticated', 'true');
          localStorage.setItem('authenticated_user', JSON.stringify(teacherUserObj));
          sessionStorage.setItem('authenticated_user', JSON.stringify(teacherUserObj));
          localStorage.setItem('current_active_role_id', 'RL-019');
          sessionStorage.setItem('current_active_role_id', 'RL-019');
          localStorage.setItem('ERP_active_portal', 'erp');
          sessionStorage.setItem('ERP_active_portal', 'erp');
        } catch {}
        setActiveRole('RL-019');
        await syncSsoSessionToCbt(undefined, tMatch.nip || cleanInput, passClean);
        setIsLoggingIn(false);
        login(teacherUserObj, 'RL-019');
        return;
      }
    }

    // 5. VERIFIKASI AKUN TERINTEGRASI SERVER CBT / KARAKTER (Admin / Guru / Siswa)
    try {
      const ssoResp = await fetch('/api/auth/erp-sso', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ userId: cleanInput, password: passClean }),
      });
      const ssoData = await ssoResp.json().catch(() => ({}));
      if (ssoResp.ok && ssoData?.success && ssoData?.user && ssoData?.token) {
        setAuthToken(ssoData.token);
        const srvUser = ssoData.user;
        const targetRoleId =
          srvUser.role === 'Admin' ? 'RL-001' : srvUser.role === 'Guru' ? 'RL-019' : 'RL-026';
        const erpUserObj = {
          id: srvUser.userID,
          username: srvUser.userID,
          nama: srvUser.nama,
          role: srvUser.role === 'Admin' ? 'SUPERADMIN' : srvUser.role.toUpperCase(),
          roleId: targetRoleId,
          class: srvUser.class,
          nisn: srvUser.nisn,
        };
        setActiveRole(targetRoleId);
        try {
          localStorage.setItem('sista_is_authenticated', 'true');
          sessionStorage.setItem('sista_is_authenticated', 'true');
          localStorage.setItem('authenticated_user', JSON.stringify(erpUserObj));
          sessionStorage.setItem('authenticated_user', JSON.stringify(erpUserObj));
          localStorage.setItem('current_active_role_id', targetRoleId);
          sessionStorage.setItem('current_active_role_id', targetRoleId);
          localStorage.setItem('ERP_active_portal', 'erp');
          sessionStorage.setItem('ERP_active_portal', 'erp');
          if (targetRoleId === 'RL-026') {
            localStorage.setItem('portal_active_student_id', srvUser.userID);
            sessionStorage.setItem('portal_active_student_id', srvUser.userID);
            localStorage.setItem('current_auth_student_id', srvUser.userID);
            sessionStorage.setItem('current_auth_student_id', srvUser.userID);
          }
        } catch {}
        recordUserSession({
          id: srvUser.userID,
          name: srvUser.nama,
          role: srvUser.role,
          username: srvUser.userID,
        });
        setIsLoggingIn(false);
        login(erpUserObj, targetRoleId);
        return;
      }
    } catch {}

    // Gagal verifikasi
    setIsLoggingIn(false);
    setError('Username atau kata sandi tidak ditemukan di sistem.');
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-slate-950 via-[#0b192e] to-[#0f2442] flex flex-col justify-between p-4 sm:p-6 lg:p-8 font-sans text-white select-none relative overflow-x-hidden">
      <div className="pointer-events-none absolute -top-28 -left-28 w-96 h-96 rounded-full bg-blue-600/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-28 -right-28 w-96 h-96 rounded-full bg-cyan-500/10 blur-3xl" />

      {/* 1. TOP HEADER BRAND */}
      <div className="flex items-center justify-between w-full max-w-7xl mx-auto z-10">
        <div className="flex items-center gap-3">
          <img 
            src="/logo-rombel.png" 
            alt="Logo Rombel KTCT" 
            className="w-12 h-12 rounded-2xl object-contain bg-white/10 p-1 border border-slate-700/80 shadow-md"
            onError={(e) => {
              (e.target as HTMLElement).style.display = 'none';
            }}
          />
          <div>
            <h2 className="text-sm sm:text-base font-extrabold tracking-wider text-white uppercase">
              {schoolName}
            </h2>
            <p className="text-[10px] sm:text-[11px] font-semibold text-sky-200/80 tracking-wide uppercase">
              {subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onOpenPublicPortal && (
            <button
              type="button"
              onClick={onOpenPublicPortal}
              className="hidden sm:flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900/70 hover:bg-slate-800 border border-slate-700/80 text-slate-200 hover:text-white text-xs font-bold transition cursor-pointer"
            >
              <Globe size={14} className="text-cyan-400" />
              <span>Portal Publik</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. CENTER LOGIN CARD */}
      <div className="w-full flex items-center justify-center my-auto py-8 z-10">
        <motion.div
          initial={{ opacity: 0, y: 15, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className="w-full max-w-[440px] bg-slate-900/85 backdrop-blur-xl border border-slate-700/70 rounded-3xl p-7 sm:p-10 shadow-2xl shadow-slate-950/80 text-center"
        >
          {/* LOGO RBI_OK */}
          <div className="flex justify-center mb-4">
            <img
              src="/LOGO RBI_OK.png"
              alt="LOGO RBI_OK"
              className="w-20 h-20 sm:w-24 sm:h-24 object-contain drop-shadow-lg"
              onError={(e) => {
                const target = e.currentTarget;
                if (!target.src.endsWith('/logo-rbi.png')) {
                  target.src = '/logo-rbi.png';
                }
              }}
            />
          </div>

          {/* Judul & Keterangan */}
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            SISTA ROMBEL
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-sky-200 mt-1">
            Sistem Akademik Terpadu &amp; Ujian CBT
          </p>
          <p className="text-[11px] sm:text-xs font-medium text-slate-400 mt-0.5 mb-6">
            Semester Ganjil Tahun Ajaran {tahunPelajaran}
          </p>

          {/* Notifikasi Error */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mb-4 p-3 bg-rose-950/70 border border-rose-500/40 text-rose-200 text-xs rounded-xl font-semibold flex items-center gap-2 text-left"
              >
                <span className="w-2 h-2 rounded-full bg-rose-400 shrink-0" />
                <span>{error}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Form Login */}
          <form onSubmit={handleLogin} className="space-y-4">
            {/* Input 1: Username / NISN */}
            <div className="relative group text-left">
              <User className="absolute left-4 top-3.5 text-slate-400 group-focus-within:text-cyan-400 transition-colors w-5 h-5 pointer-events-none" />
              <input
                type="text"
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Username / NISN"
                className="w-full pl-12 pr-4 py-3.5 bg-slate-950/75 border border-slate-700/80 rounded-xl text-sm font-semibold text-white placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 transition-all font-mono"
                required
                disabled={isLoggingIn}
                autoFocus
              />
            </div>

            {/* Input 2: Kata Sandi */}
            <div className="relative group text-left">
              <Lock className="absolute left-4 top-3.5 text-slate-400 group-focus-within:text-cyan-400 transition-colors w-5 h-5 pointer-events-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Kata Sandi"
                className="w-full pl-12 pr-11 py-3.5 bg-slate-950/75 border border-slate-700/80 rounded-xl text-sm font-semibold text-white placeholder:text-slate-500 focus:outline-hidden focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 transition-all font-mono"
                disabled={isLoggingIn}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-3.5 text-slate-400 hover:text-white transition-colors p-0.5 rounded-lg cursor-pointer"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            {/* Input 3: Konfirmasi kata sandi saat inisialisasi Admin perdana */}
            {claimMode && needsAdminClaim && (
              <div className="relative group text-left">
                <Lock className="absolute left-4 top-3.5 text-amber-400 w-5 h-5 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmClaimPassword}
                  onChange={(e) => {
                    setConfirmClaimPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Konfirmasi Kata Sandi Admin (min. 8 karakter)"
                  className="w-full pl-12 pr-4 py-3.5 bg-slate-950/75 border border-amber-500/40 rounded-xl text-sm font-semibold text-white placeholder:text-slate-500 focus:outline-hidden focus:border-amber-400 focus:ring-2 focus:ring-amber-400/30 transition-all font-mono"
                  disabled={isLoggingIn}
                  required
                />
              </div>
            )}

            {/* Tombol Submit LOGIN */}
            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              type="submit"
              disabled={isLoggingIn}
              className="w-full mt-2 py-3.5 px-6 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-bold text-sm rounded-xl shadow-lg shadow-blue-950/60 transition-all flex items-center justify-center gap-2 cursor-pointer uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoggingIn ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>MEMVERIFIKASI...</span>
                </>
              ) : (
                <>
                  <span>{claimMode && needsAdminClaim ? 'AKTIFKAN AKUN SUPERADMIN' : 'MASUK KE SISTA ROMBEL'}</span>
                  <ArrowRight size={16} />
                </>
              )}
            </motion.button>
          </form>

          {needsAdminClaim && (
            <div className="mt-4 pt-3 border-t border-slate-800/80 text-center">
              <button
                type="button"
                onClick={() => {
                  setClaimMode((v) => !v);
                  setError('');
                }}
                className="text-xs font-semibold text-amber-300 hover:text-amber-200 underline underline-offset-4 cursor-pointer"
              >
                {claimMode
                  ? 'Kembali ke Login Reguler'
                  : 'Pengaturan Perdana: Buat Kata Sandi Superadmin'}
              </button>
            </div>
          )}
        </motion.div>
      </div>

      {/* 3. FOOTER HAK CIPTA */}
      <div className="text-center text-[11px] text-slate-400 font-medium pb-2 space-y-0.5 z-10">
        <p>© 2026 Rombongan Belajar Karang Taruna Kecamatan Tambora</p>
        <p className="text-[10px] text-slate-500">All Rights Reserved | SISTA ROMBEL Terpadu</p>
      </div>

    </div>
  );
}
