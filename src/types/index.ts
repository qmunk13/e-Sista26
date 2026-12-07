export type UserRole = 'Admin' | 'Guru' | 'Siswa';

export interface UserAccount {
  id: string;
  username: string;
  password: string;
  role: UserRole;
  class: string; // For Siswa: "Kelas 4A", for Guru: "Matematika:Kelas 4A, IPA:Kelas 4A", for Admin: "-"
  isActive: boolean;
  photoUrl?: string;
  nisn?: string;
  hasLoggedIn?: boolean;
}

export type QuestionType = 'PG' | 'PG_KOMPLEKS' | 'BS' | 'JODOH' | 'Esai';

export interface ShuffleConfig {
  PG: boolean;
  PG_KOMPLEKS: boolean;
  BS: boolean;
  JODOH: boolean;
  Esai: boolean;
}

export interface Exam {
  id: string;
  subject: string;
  class: string; // comma separated classes, e.g. "Kelas 4, Kelas 5"
  date: string; // ISO datetime-local
  endDate: string; // ISO datetime-local
  duration: number;
  pin: string;
  status: 'Aktif' | 'Non-Aktif';
  jenisUjian?: string;
  shuffleConfig: ShuffleConfig;
}

export interface JodohPair {
  q: string;
  a: string;
}

export interface Question {
  id: string;
  examId: string;
  type: QuestionType;
  content: string;
  image?: string;
  options: string[] | JodohPair[];
  key: string; // PG: text or letter; PG_KOMPLEKS: JSON array; BS: JSON map {"0":"Benar"}; JODOH: "Auto-Check"; Esai: rubric
  isRequired: boolean;
  point: number;
}

export type ResponseStatus = 'In Progress' | 'Completed' | 'Curang';

export interface ExamResponse {
  responseId: string;
  studentId: string;
  examId: string;
  answers: Record<string, unknown>; // includes optional _manual_essay_score and _essay_scores?: Record<string, number>
  score: number;
  startTime: string;
  submitTime: string;
  status: ResponseStatus;
  violationCount: number;
  violDetail?: string;
}

export interface AppConfig {
  appName: string;
  appSubtitle: string;
  appLogo: string;
  appBackground: string;
  showExamResult: boolean;
}

export interface ImageAsset {
  id: string;
  name: string;
  link: string;
  folderId: string;
  date: string;
}

export interface ActivityLog {
  logId: string;
  userID: string;
  examID: string;
  violationCount: number;
  details: string;
  timestamp: string;
}

export type GenericRecord = Record<string, string | number | boolean>;

export type DataMasterKey =
  | 'SISWA'
  | 'BERKAS_SISWA'
  | 'ORANG_TUA'
  | 'TAHUN_AJARAN'
  | 'SEMESTER'
  | 'JENJANG'
  | 'KELAS'
  | 'MATA PELAJARAN'
  | 'JENIS_UJIAN'
  | 'BERKAS_RAPOR'
  | 'MATERI_DIGITAL'
  | 'MASTER_SILABUS'
  | 'BIAYA';

export type SidebarModuleKey =
  | 'ULANG TAHUN'
  | 'YATIM_PIATU'
  | 'REKAP_SISWA_KELURAHAN'
  | 'PRESTASI_SISWA'
  | 'KENAIKAN_KELAS'
  | 'KELULUSAN'
  | 'ALUMNI'
  | 'ABSENSI'
  | 'TUGAS'
  | 'PENGUMPULAN_TUGAS'
  | 'NILAI TUGAS'
  | 'RAPOR'
  | 'TAGIHAN'
  | 'PEMBAYARAN'
  | 'INVOICE'
  | 'TABUNGAN'
  | 'KAS'
  | 'PENGELUARAN'
  | 'PENDAPATAN'
  | 'BERKAS_KEUANGAN';

export interface FieldGroup {
  id: string;
  label: string;
  columns: string[];
}

export interface TableSchema {
  key: DataMasterKey | SidebarModuleKey;
  title: string;
  description: string;
  category: 'master' | 'kesiswaan' | 'akademik' | 'keuangan';
  columns: string[];
  idColumn: string;
  classColumn?: string;
  subjectColumn?: string;
  studentNameColumn?: string;
  studentIdColumn?: string;
  photoColumn?: string;
  currencyColumns?: string[];
  statusColumn?: string;
  dateColumn?: string;
  groups?: FieldGroup[];
}
