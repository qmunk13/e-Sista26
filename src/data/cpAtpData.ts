export interface CpAtpItem {
  CpaID: string;
  Mapel: string;
  Fase: string;
  Elemen: string;
  CapaianPembelajaran: string;
  TujuanPembelajaran: string;
  AlurTujuan: string;
  Kelas: string;
  Semester: string;
  Jenjang?: string;
  AlokasiWaktuJP?: number;
  MateriPokok?: string;
  KodeModul?: string;
  [key: string]: any;
}

function resolveFaseAndJenjang(rawKelas?: string, rawPaket?: string): { fase: string; jenjang: string; kelas: string } {
  const cleanDigits = parseInt(String(rawKelas || '').replace(/\D/g, ''), 10);
  const paketLower = String(rawPaket || '').toLowerCase();

  if (cleanDigits === 4) return { fase: 'Fase B', jenjang: 'SD / Paket A', kelas: 'Kelas 4' };
  if (cleanDigits === 5 || cleanDigits === 6) return { fase: 'Fase C', jenjang: 'SD / Paket A', kelas: `Kelas ${cleanDigits}` };
  if (cleanDigits >= 7 && cleanDigits <= 9) return { fase: 'Fase D', jenjang: 'SMP / Paket B', kelas: `Kelas ${cleanDigits}` };
  if (cleanDigits === 10) return { fase: 'Fase E', jenjang: 'SMA / Paket C', kelas: 'Kelas 10' };
  if (cleanDigits === 11 || cleanDigits === 12) return { fase: 'Fase F', jenjang: 'SMA / Paket C', kelas: `Kelas ${cleanDigits}` };

  if (paketLower.includes('c')) return { fase: 'Fase E/F', jenjang: 'SMA / Paket C', kelas: rawKelas || 'Kelas 10' };
  if (paketLower.includes('b')) return { fase: 'Fase D', jenjang: 'SMP / Paket B', kelas: rawKelas || 'Kelas 7' };
  return { fase: 'Fase B/C', jenjang: 'SD / Paket A', kelas: rawKelas || 'Kelas 4' };
}

export function convertKurikulumModulToCpAtp(modul: any, idx: number = 0): CpAtpItem {
  const mapel = String(modul?.mataPelajaran || modul?.MataPelajaran || modul?.mapel || modul?.Mapel || 'Mata Pelajaran').trim();
  const tema = String(modul?.temaModul || modul?.TemaModul || modul?.topikSubTugas || modul?.TopikSubTugas || `Modul ${idx + 1}`).trim();
  const rawKelas = String(modul?.kelas || modul?.Kelas || '4').trim();
  const rawPaket = String(modul?.paket || modul?.Paket || '').trim();
  const { fase, jenjang, kelas } = resolveFaseAndJenjang(rawKelas, rawPaket);
  const semesterRaw = String(modul?.semester || modul?.Semester || 'Ganjil').trim();
  const semester = /genap|2|ii$/i.test(semesterRaw) ? 'Genap' : 'Ganjil';
  const subBabList = Array.isArray(modul?.subBab) ? modul.subBab : [];
  const materiText = subBabList.length > 0 ? subBabList.join(', ') : tema;
  const kode = String(modul?.kode || modul?.kodeSubTugas || modul?.id || `CPA-${String(idx + 1).padStart(3, '0')}`).trim();

  return {
    CpaID: kode.startsWith('CPA-') ? kode : `CPA-${kode}`,
    Mapel: mapel,
    Fase: String(modul?.Fase || fase),
    Elemen: String(modul?.Elemen || `Pemahaman & Aplikasi ${mapel}`),
    CapaianPembelajaran: String(
      modul?.CapaianPembelajaran ||
        `Peserta didik mampu memahami, menganalisis, dan menerapkan konsep utama dalam ${tema} secara mandiri dan kontekstual.`
    ),
    TujuanPembelajaran: String(
      modul?.TujuanPembelajaran ||
        `Menjelaskan gagasan pokok ${tema} serta menyelesaikan studi kasus terapan pada mata pelajaran ${mapel}.`
    ),
    AlurTujuan: String(
      modul?.AlurTujuan ||
        (subBabList.length > 0
          ? subBabList.map((s: string, i: number) => `${i + 1}. ${s}`).join(' → ')
          : `1. Pengenalan konsep ${tema} → 2. Latihan terbimbing → 3. Asesmen sumatif`)
    ),
    Kelas: kelas,
    Semester: semester,
    Jenjang: jenjang,
    AlokasiWaktuJP: Number(modul?.AlokasiWaktuJP || 36) || 36,
    MateriPokok: materiText,
    KodeModul: kode,
  };
}

export function generateCpAtpListFromKurikulumModul(modulList: any[] = [], silabusList: any[] = []): CpAtpItem[] {
  const items: CpAtpItem[] = [];
  const seen = new Set<string>();

  if (Array.isArray(modulList)) {
    modulList.forEach((m, idx) => {
      if (!m) return;
      const converted = convertKurikulumModulToCpAtp(m, idx);
      if (!seen.has(converted.CpaID)) {
        seen.add(converted.CpaID);
        items.push(converted);
      }
    });
  }

  if (Array.isArray(silabusList)) {
    silabusList.forEach((s, idx) => {
      if (!s) return;
      const converted = convertKurikulumModulToCpAtp(
        {
          kode: s.kodeSubTugas || s.kodePaket || `SIL-${idx + 1}`,
          mataPelajaran: s.mataPelajaran || s.NamaMapel || s.mapel,
          temaModul: s.temaModul || s.topikSubTugas,
          kelas: s.kelas,
          paket: s.paket,
          semester: s.semester,
          subBab: s.topikSubTugas ? [s.topikSubTugas] : [],
        },
        items.length + idx
      );
      if (!seen.has(converted.CpaID)) {
        seen.add(converted.CpaID);
        items.push(converted);
      }
    });
  }

  if (items.length === 0) {
    const defaults = [
      { mapel: 'Bahasa Indonesia', kelas: '4', semester: 'Ganjil', tema: 'Literasi Teks Informasi & Narasi Kontekstual' },
      { mapel: 'Matematika', kelas: '5', semester: 'Ganjil', tema: 'Bilangan Cacah, Pecahan & Pengukuran Praktis' },
      { mapel: 'Ilmu Pengetahuan Alam dan Sosial', kelas: '6', semester: 'Genap', tema: 'Ekosistem & Interaksi Lingkungan Perkotaan' },
      { mapel: 'Bahasa Indonesia', kelas: '7', semester: 'Ganjil', tema: 'Teks Deskripsi, Eksplanasi & Argumentasi Efektif' },
      { mapel: 'Matematika', kelas: '8', semester: 'Genap', tema: 'Aljabar Linear, Geometri & Analisis Data' },
      { mapel: 'Ekonomi & Kewirausahaan', kelas: '10', semester: 'Ganjil', tema: 'Pengelolaan Usaha Mandiri & Literasi Keuangan' },
      { mapel: 'Bahasa Inggris', kelas: '11', semester: 'Ganjil', tema: 'Analytical Exposition & Functional Workplace English' },
      { mapel: 'Pendidikan Pancasila', kelas: '12', semester: 'Genap', tema: 'Konstitusi, Demokrasi & Kewargaan Digital' },
    ];
    return defaults.map((d, idx) => convertKurikulumModulToCpAtp({ kode: `DEF-${idx + 1}`, mataPelajaran: d.mapel, kelas: d.kelas, semester: d.semester, temaModul: d.tema }, idx));
  }

  return items;
}

export function getFilteredCpAtp(
  list: CpAtpItem[],
  filters?: { fase?: string; mapel?: string; semester?: string; search?: string }
): CpAtpItem[] {
  let result = Array.isArray(list) ? [...list] : [];
  if (!filters) return result;
  if (filters.fase && filters.fase !== 'SEMUA') {
    result = result.filter((i) => (i.Fase || '').toLowerCase() === filters.fase!.toLowerCase());
  }
  if (filters.mapel && filters.mapel !== 'SEMUA') {
    result = result.filter((i) => (i.Mapel || '').toLowerCase().includes(filters.mapel!.toLowerCase()));
  }
  if (filters.semester && filters.semester !== 'SEMUA') {
    result = result.filter((i) => (i.Semester || '').toLowerCase().includes(filters.semester!.toLowerCase()));
  }
  if (filters.search && filters.search.trim()) {
    const q = filters.search.trim().toLowerCase();
    result = result.filter(
      (i) =>
        (i.Mapel || '').toLowerCase().includes(q) ||
        (i.Elemen || '').toLowerCase().includes(q) ||
        (i.CapaianPembelajaran || '').toLowerCase().includes(q) ||
        (i.TujuanPembelajaran || '').toLowerCase().includes(q) ||
        (i.MateriPokok || '').toLowerCase().includes(q)
    );
  }
  return result;
}
