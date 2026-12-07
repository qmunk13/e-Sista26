export interface MasterSilabusItem {
  id?: string;
  no?: number;
  paket?: string;
  kodePaket?: string;
  kelas?: string;
  tingkatKelas?: string;
  semester?: string;
  mataPelajaran?: string;
  mapel?: string;
  sing?: string;
  modul?: number;
  temaModul?: string;
  subKe?: number;
  kodeSubTugas?: string;
  topikSubTugas?: string;
  status?: string;
  fileUrl?: string;
  fileName?: string;
  [key: string]: any;
}
