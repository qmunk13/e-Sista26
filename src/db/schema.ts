import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp
} from 'drizzle-orm/pg-core';

// 1. Firebase Auth linked users
export const authUsers = pgTable('auth_users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default(''),
  role: text('role').notNull().default('Guru'), // 'Admin' | 'Guru'
  createdAt: timestamp('created_at').defaultNow()
});

// 2. App configuration key-value store
export const appConfigs = pgTable('app_configs', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: timestamp('updated_at').defaultNow()
});

// 3. School CBT accounts (Admin, Guru, Siswa)
export const schoolUsers = pgTable('school_users', {
  id: text('id').primaryKey(),
  username: text('username').notNull(),
  passwordHash: text('password_hash').notNull(),
  kartuPin: text('kartu_pin').notNull().default(''),
  role: text('role').notNull().default('Siswa'),
  className: text('class_name').notNull().default('-'),
  isActive: boolean('is_active').notNull().default(true),
  photoUrl: text('photo_url').notNull().default(''),
  nisn: text('nisn').notNull().default(''),
  hasLoggedIn: boolean('has_logged_in').notNull().default(false),
  updatedAt: timestamp('updated_at').defaultNow()
});

// 4. CBT Exams
export const exams = pgTable('exams', {
  id: text('id').primaryKey(),
  subject: text('subject').notNull(),
  className: text('class_name').notNull(),
  date: text('date').notNull(),
  endDate: text('end_date').notNull(),
  duration: integer('duration').notNull().default(60),
  pin: text('pin').notNull(),
  status: text('status').notNull().default('Aktif'),
  jenisUjian: text('jenis_ujian').notNull().default('Sumatif'),
  shuffleConfig: jsonb('shuffle_config')
    .$type<{ PG: boolean; PG_KOMPLEKS: boolean; BS: boolean; JODOH: boolean; Esai: boolean }>()
    .notNull(),
  updatedAt: timestamp('updated_at').defaultNow()
});

// 5. CBT Questions linked to Exams
export const questions = pgTable('questions', {
  id: text('id').primaryKey(),
  examId: text('exam_id')
    .notNull()
    .references(() => exams.id, { onDelete: 'cascade' }),
  type: text('type').notNull(),
  content: text('content').notNull(),
  image: text('image').notNull().default(''),
  options: jsonb('options').$type<unknown[]>().notNull(),
  key: text('key').notNull().default(''),
  isRequired: boolean('is_required').notNull().default(true),
  point: integer('point').notNull().default(10),
  updatedAt: timestamp('updated_at').defaultNow()
});

// 6. CBT Exam Responses
export const examResponses = pgTable('exam_responses', {
  responseId: text('response_id').primaryKey(),
  studentId: text('student_id').notNull(),
  examId: text('exam_id').notNull(),
  answers: jsonb('answers').$type<Record<string, unknown>>().notNull(),
  score: integer('score').notNull().default(0),
  startTime: text('start_time').notNull().default(''),
  submitTime: text('submit_time').notNull().default(''),
  status: text('status').notNull().default('In Progress'),
  violationCount: integer('violation_count').notNull().default(0),
  violDetail: text('viol_detail').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow()
});

// 7. Image Assets
export const imageAssets = pgTable('image_assets', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  link: text('link').notNull(),
  folderId: text('folder_id').notNull().default('LOCAL'),
  date: text('date').notNull(),
  updatedAt: timestamp('updated_at').defaultNow()
});

// 8. Activity Logs
export const activityLogs = pgTable('activity_logs', {
  logId: text('log_id').primaryKey(),
  userId: text('user_id').notNull(),
  examId: text('exam_id').notNull(),
  violationCount: integer('violation_count').notNull().default(0),
  details: text('details').notNull().default(''),
  timestamp: text('timestamp').notNull()
});

// 9. Generic Records for 13 Data Master & 19 Persistent Sidebar Modules
export const moduleRecords = pgTable('module_records', {
  uid: text('uid').primaryKey(), // `${moduleKey}::${recordId}`
  moduleKey: text('module_key').notNull(),
  recordId: text('record_id').notNull(),
  data: jsonb('data').$type<Record<string, string | number | boolean>>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow()
});

// 10. Google Apps Script Web App Sync Settings
export const syncSettings = pgTable('sync_settings', {
  id: text('id').primaryKey(),
  gasWebAppUrl: text('gas_webapp_url').notNull().default(''),
  autoSyncOnWrite: boolean('auto_sync_on_write').notNull().default(false),
  lastSyncAt: text('last_sync_at').notNull().default(''),
  lastSyncDirection: text('last_sync_direction').notNull().default(''),
  lastSyncSummary: text('last_sync_summary').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow()
});

export const examsRelations = relations(exams, ({ many }) => ({
  questions: many(questions)
}));

export const questionsRelations = relations(questions, ({ one }) => ({
  exam: one(exams, {
    fields: [questions.examId],
    references: [exams.id]
  })
}));
