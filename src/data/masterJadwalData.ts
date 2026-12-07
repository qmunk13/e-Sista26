export interface MasterJadwalSession {
  id: string;
  hari: 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat' | 'Sabtu' | 'Minggu';
  jam: string;
  jamMulai: string;
  jamSelesai: string;
  kelas: string;
  mapel: string;
  mataPelajaran: string;
  daftarMapel: string[];
  guru: string;
  ruang: string;
  semester: 'Ganjil' | 'Genap';
  tahunPelajaran: string;
  kategoriBelajar: string;
}

export function getStudentPersonalJadwal(
  cleanClassDigit: string,
  studentStatusKerja: string = '',
  tahunPelajaran: string = '2026/2027',
  semester: string = 'Ganjil'
): MasterJadwalSession[] {
  const digit = parseInt(String(cleanClassDigit || '4').replace(/\D/g, ''), 10) || 4;
  const semClean: 'Ganjil' | 'Genap' = String(semester).toLowerCase().includes('genap') ? 'Genap' : 'Ganjil';
  const kerjaLower = String(studentStatusKerja || '').toLowerCase();
  const isBekerja = kerjaLower.includes('bekerja') && !kerjaLower.includes('tidak');

  const paket = digit >= 10 ? 'Paket C' : digit >= 7 ? 'Paket B' : 'Paket A';
  const jamSoreMalam = isBekerja
    ? { start: '19:00', end: '21:00', label: '19.00 – 21.00 WIB' }
    : digit >= 10
      ? { start: '18:30', end: '20:30', label: '18.30 – 20.30 WIB' }
      : digit >= 7
        ? { start: '16:00', end: '18:00', label: '16.00 – 18.00 WIB' }
        : { start: '14:00', end: '16:00', label: '14.00 – 16.00 WIB' };

  const daysMatrix: Array<{
    hari: MasterJadwalSession['hari'];
    mapel: string;
    daftarMapel: string[];
    guru: string;
    ruang: string;
  }> =
    digit >= 10
      ? [
          {
            hari: 'Selasa',
            mapel: 'Bahasa Indonesia & Bahasa Inggris',
            daftarMapel: ['Bahasa Indonesia', 'Bahasa Inggris', 'Pendidikan Pancasila'],
            guru: 'Tim Tutor Bahasa & Humaniora',
            ruang: `R. ${paket} (Kls ${digit})`,
          },
          {
            hari: 'Kamis',
            mapel: 'Matematika & Ilmu Ekonomi',
            daftarMapel: ['Matematika', 'Ekonomi', 'Geografi'],
            guru: 'Tim Tutor Sains & IPS',
            ruang: `R. ${paket} (Kls ${digit})`,
          },
          {
            hari: 'Sabtu',
            mapel: 'Sosiologi, Sejarah & Vokasi',
            daftarMapel: ['Sosiologi', 'Sejarah Indonesia', 'Prakarya dan Kewirausahaan'],
            guru: 'Tim Tutor Pemberdayaan',
            ruang: `Aula Tambora`,
          },
        ]
      : digit >= 7
        ? [
            {
              hari: 'Senin',
              mapel: 'Bahasa Indonesia & PPKn',
              daftarMapel: ['Bahasa Indonesia', 'Pendidikan Pancasila', 'Pendidikan Agama Islam'],
              guru: 'Tim Tutor Paket B',
              ruang: `R. ${paket} (Kls ${digit})`,
            },
            {
              hari: 'Rabu',
              mapel: 'Matematika & IPA Terpadu',
              daftarMapel: ['Matematika', 'Ilmu Pengetahuan Alam', 'Informatika'],
              guru: 'Tim Tutor Matematika & IPA',
              ruang: `R. ${paket} (Kls ${digit})`,
            },
            {
              hari: 'Jumat',
              mapel: 'IPS, Bahasa Inggris & Prakarya',
              daftarMapel: ['Ilmu Pengetahuan Sosial', 'Bahasa Inggris', 'Prakarya'],
              guru: 'Tim Tutor IPS & Keterampilan',
              ruang: `R. ${paket} (Kls ${digit})`,
            },
          ]
        : [
            {
              hari: 'Senin',
              mapel: 'Literasi Bahasa Indonesia & PPKn',
              daftarMapel: ['Bahasa Indonesia', 'Pendidikan Pancasila', 'Pendidikan Agama'],
              guru: 'Wali Kelas Paket A',
              ruang: `R. ${paket} (Kls ${digit})`,
            },
            {
              hari: 'Rabu',
              mapel: 'Numerasi Matematika & IPAS',
              daftarMapel: ['Matematika', 'IPAS', 'PLBJ'],
              guru: 'Tutor Numerasi & Sains',
              ruang: `R. ${paket} (Kls ${digit})`,
            },
            {
              hari: 'Jumat',
              mapel: 'Seni Budaya, PJOK & Pemberdayaan',
              daftarMapel: ['Seni Budaya', 'PJOK', 'Keterampilan'],
              guru: 'Tutor Kreativitas & Vokasi',
              ruang: `R. Serbaguna KTCT`,
            },
          ];

  return daysMatrix.map((d, idx) => ({
    id: `JDW-KTCT-${digit}-${idx + 1}`,
    hari: d.hari,
    jam: jamSoreMalam.label,
    jamMulai: jamSoreMalam.start,
    jamSelesai: jamSoreMalam.end,
    kelas: String(digit),
    mapel: d.mapel,
    mataPelajaran: d.mapel,
    daftarMapel: d.daftarMapel,
    guru: d.guru,
    ruang: d.ruang,
    semester: semClean,
    tahunPelajaran,
    kategoriBelajar: isBekerja ? 'Aktif Bekerja' : 'Reguler',
  }));
}
