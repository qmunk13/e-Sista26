import { db, getNormalizedStatus } from './db';
import type { Siswa } from '../types';

export function parseAllSiswa(): Siswa[] {
  const rawSiswa = (db.get<any>('siswa') || db.get<any>('SISWA') || []) as any[];
  if (!Array.isArray(rawSiswa) || rawSiswa.length === 0) {
    return [];
  }

  return rawSiswa
    .filter((item) => item && typeof item === 'object')
    .map((item, idx) => {
      const noPdkt = String(
        item.noPdkt || item.nopdkt || item.NoPDKT || item.nis || item.NIS || ''
      ).trim();
      const id = String(item.id || item.SiswaID || noPdkt || `SIS_${String(idx + 1).padStart(3, '0')}`).trim();
      const nama = String(item.nama || item.name || item.Nama || item.NamaSiswa || `Siswa ${idx + 1}`).trim();
      const kelas = String(item.kelas || item.class || item.kelasId || item.Kelas || item.KelasSaatIni || '').trim();
      const status = getNormalizedStatus(item.status || item.Status);

      return {
        ...item,
        id,
        SiswaID: id,
        noPdkt: noPdkt || id,
        nopdkt: noPdkt || id,
        nis: String(item.nis || item.NIS || noPdkt || '').trim(),
        nisn: String(item.nisn || item.NISN || '').trim(),
        nama,
        name: nama,
        jk: String(item.jk || item.JK || item.jenisKelamin || 'L').trim().toUpperCase().startsWith('P') ? 'P' : 'L',
        kelas,
        class: kelas,
        kelasId: String(item.kelasId || kelas).trim(),
        kelasSaatIni: String(item.kelasSaatIni || kelas).trim(),
        status,
      } as Siswa;
    });
}
