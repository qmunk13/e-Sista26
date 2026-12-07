import { db } from '../data/db';
import { useStore } from '../store';

export function syncUserAccountsFromMasterData(): { added: number; total: number } {
  const state = useStore.getState();
  const students = Array.isArray(state.students) ? state.students : [];
  const teachers = Array.isArray(state.teachers) ? state.teachers : [];
  const existingUsers = (db.get<any[]>('users') || db.get<any[]>('USERS') || []) as any[];

  const byKey = new Map<string, any>();
  const normalizedList: any[] = [];

  for (const u of existingUsers) {
    if (!u) continue;
    const uname = String(u.username || u.Username || u.userId || u.UserID || '').trim().toLowerCase();
    const uid = String(u.id || u.UserID || u.userId || '').trim().toLowerCase();
    normalizedList.push(u);
    if (uname) byKey.set(`u:${uname}`, u);
    if (uid) byKey.set(`id:${uid}`, u);
  }

  let added = 0;

  for (const s of students) {
    if (!s) continue;
    const nama = String(s.name || s.nama || '').trim();
    if (!nama || nama === '-' || nama === 'undefined') continue;
    const nopdkt = String(s.nopdkt || s.noPdkt || s.NoPDKT || s.nis || s.NIS || '').trim();
    const nisn = String(s.nisn || s.NISN || '').trim();
    const sid = String(s.id || s.SiswaID || nopdkt || nisn || '').trim();
    const username = String(nopdkt || nisn || sid).trim();
    if (!username) continue;

    const uKey = `u:${username.toLowerCase()}`;
    const idKey = sid ? `id:${sid.toLowerCase()}` : '';
    const nisnKey = nisn ? `u:${nisn.toLowerCase()}` : '';

    if (byKey.has(uKey) || (idKey && byKey.has(idKey)) || (nisnKey && byKey.has(nisnKey))) {
      continue;
    }

    const kelas = String(s.class || s.kelas || '').trim();
    const newUser = {
      id: sid || `USR_S_${username}`,
      UserID: sid || `USR_S_${username}`,
      userId: sid || `USR_S_${username}`,
      username,
      Username: username,
      password: String((s as any).kataSandi || (s as any).password || username).trim(),
      Password: String((s as any).kataSandi || (s as any).password || username).trim(),
      role: 'SISWA',
      Role: 'SISWA',
      roleId: 'RL-026',
      RoleID: 'RL-026',
      nama,
      name: nama,
      Nama: nama,
      nipNisn: nisn || nopdkt,
      NIP_NISN: nisn || nopdkt,
      class: kelas,
      kelas,
      status: String(s.status || 'Aktif'),
      Status: String(s.status || 'Aktif'),
    };
    normalizedList.push(newUser);
    byKey.set(uKey, newUser);
    if (idKey) byKey.set(idKey, newUser);
    added++;
  }

  for (const t of teachers) {
    if (!t) continue;
    const nama = String(t.name || t.nama || '').trim();
    if (!nama || nama === '-' || nama === 'undefined') continue;
    const nip = String(t.nip || t.nuptk || t.nik || t.id || '').trim();
    const username = String(t.username || nip || t.id || '').trim();
    if (!username) continue;

    const uKey = `u:${username.toLowerCase()}`;
    const tid = String(t.id || '').trim();
    const idKey = tid ? `id:${tid.toLowerCase()}` : '';

    if (byKey.has(uKey) || (idKey && byKey.has(idKey))) {
      continue;
    }

    const newTeacherUser = {
      id: tid || `USR_G_${username}`,
      UserID: tid || `USR_G_${username}`,
      userId: tid || `USR_G_${username}`,
      username,
      Username: username,
      password: String((t as any).password || username).trim(),
      Password: String((t as any).password || username).trim(),
      role: 'GURU',
      Role: 'GURU',
      roleId: 'RL-019',
      RoleID: 'RL-019',
      nama,
      name: nama,
      Nama: nama,
      nipNisn: nip,
      NIP_NISN: nip,
      class: String(t.waliKelas || t.class || ''),
      kelas: String(t.waliKelas || t.class || ''),
      status: String(t.status || 'Aktif'),
      Status: String(t.status || 'Aktif'),
    };
    normalizedList.push(newTeacherUser);
    byKey.set(uKey, newTeacherUser);
    if (idKey) byKey.set(idKey, newTeacherUser);
    added++;
  }

  if (added > 0) {
    db.set('users', normalizedList, { skipPush: true });
    db.set('USERS', normalizedList, { skipPush: true });
  }

  return { added, total: normalizedList.length };
}
