export type UserRole = 'Admin' | 'Guru' | 'Siswa';

export type QuestionType = 'PG' | 'PG_KOMPLEKS' | 'BS' | 'JODOH' | 'Isian' | 'Esai';

export interface User {
  userID: string;
  nama: string;
  role: UserRole;
  class: string; // Class for Siswa, "Mapel:Kelas,..." for Guru, "-" for Admin
  isActive: boolean;
  passwordHash?: string;
  examCardCode?: string; // Stored only for Siswa so Admin/Guru can print Kartu Ujian
  sessionToken?: string;
  sessionTokens?: string[];
  gender?: 'L' | 'P';
  nisn?: string;
  phone?: string;
}

export interface SafeUser {
  userID: string;
  nama: string;
  role: UserRole;
  class: string;
  isActive: boolean;
  examCardCode?: string;
  gender?: 'L' | 'P';
  nisn?: string;
  phone?: string;
}

export interface ShuffleConfig {
  PG: boolean;
  PG_KOMPLEKS: boolean;
  BS: boolean;
  JODOH: boolean;
  Isian: boolean;
  Esai: boolean;
}

export interface Exam {
  examID: string;
  subject: string;
  class: string; // comma-separated e.g. "IV, V"
  date: string; // ISO string or YYYY-MM-DDTHH:mm
  endDate: string;
  duration: number;
  pin: string;
  status: 'Aktif' | 'Non-Aktif' | 'Selesai';
  shuffleConfig: ShuffleConfig;
  mapel?: string;
  jenisUjian?: string;
  jamMulai?: string;
  jamSelesai?: string;
  kkm?: number;
  tahunAjaran?: string;
  semester?: string;
  jenjang?: string;
  batasPelanggaran?: number;
  questionCount?: number;
  responseCount?: number;
}

export interface JodohPair {
  q: string;
  a: string;
}

export interface Question {
  questionID: string;
  examID: string;
  type: QuestionType;
  content: string;
  imageURL: string;
  options: string[] | JodohPair[];
  correctAnswer: unknown; // string | string[] | Record<string, string>
  isRequired: boolean;
  point: number;
  mapel?: string;
}

export interface SanitizedQuestion {
  questionID: string;
  examID: string;
  type: QuestionType;
  content: string;
  imageURL: string;
  options: string[] | JodohPair[];
  jodohChoices?: string[];
  isRequired: boolean;
  point: number;
}

export type AnswerMap = Record<string, unknown> & {
  _manual_essay_score?: number;
};

export interface ExamResponse {
  responseID: string;
  userID: string;
  examID: string;
  answers: AnswerMap;
  score: number;
  startTime: string;
  submitTime: string;
  status: 'In Progress' | 'Completed' | 'Selesai' | 'Curang';
  violationCount: number;
}

export interface ViolationLog {
  logID: string;
  userID: string;
  examID: string;
  violationCount: number;
  details: string;
  timestamp: string;
}

export interface ImageItem {
  imageID: string;
  fileName: string;
  directLink: string;
  preview: string;
  folderID: string;
  dateAdded: string;
}

export interface AppConfig {
  app_name: string;
  app_subtitle: string;
  app_logo: string;
  app_background: string;
  show_exam_result: boolean;
  school_name?: string;
  school_address?: string;
  academic_year?: string;
}

export interface MasterData {
  listKelas: string[];
  listMapel: string[];
}

// --- PENILAIAN KARAKTER (35% Karakter + 65% Kehadiran/Keuangan/Akademik) ---
export interface KarakterWeightConfig {
  bobotKehadiran: number;
  bobotKeuangan: number;
  bobotAkademik: number;
}

export interface KarakterEvaluation {
  evalID: string;
  timestamp: string;
  userID: string;
  nisn: string;
  namaSiswa: string;
  kelas: string;
  kelurahan: string;
  namaPengisi: string;
  tahunAjaran: string;
  semester: 'Ganjil' | 'Genap';
  skalaMax: 4 | 5 | 100;
  status: 'Final' | 'Draft';
  aspek: Record<string, number>;
  skorMentahAspek: number;
  karakterEtika15: number;
  disiplinKemandirian10: number;
  sosialKepemimpinan5: number;
  kreativitasPengembangan5: number;
  nilaiAspek100: number;
  nilaiKehadiran: number;
  nilaiTabungan: number;
  nilaiKeuangan100: number;
  nilaiAkademik: number;
  nilaiKeseluruhan: number;
  predikatAkhir: string;
  rangking: number;
  catatanTambahan: string;
  updatedAt: string;
}

export interface DashboardStats {
  totalSiswa: number;
  siswaAktif: number;
  lakiLaki?: number;
  perempuan?: number;
  totalPenilaianKarakter: number;
  rataRataNilaiKeseluruhan: number;
  ujianAktif: number;
  totalUjian: number;
  totalSoal: number;
}

export interface AnswerDetailItem {
  no: number;
  questionID: string;
  type: QuestionType;
  content: string;
  imageURL: string;
  studentAnswerDisplay: string;
  correctAnswerDisplay: string;
  isCorrect: boolean;
  isPartial?: boolean;
  earnedPoint: number;
  maxPoint: number;
}
