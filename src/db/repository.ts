import { and, count, eq, inArray } from 'drizzle-orm';
import { DATA_MASTER_SCHEMAS, SIDEBAR_MODULE_SCHEMAS } from '../data/schemas.ts';
import {
  INITIAL_CONFIG,
  INITIAL_EXAMS,
  INITIAL_IMAGES,
  INITIAL_LOGS,
  INITIAL_MASTER_DATA,
  INITIAL_QUESTIONS,
  INITIAL_RESPONSES,
  INITIAL_SIDEBAR_MODULES,
  INITIAL_USERS
} from '../data/seedData.ts';
import { hashPassword, verifyPassword } from '../lib/password.ts';
import {
  ActivityLog,
  AppConfig,
  DataMasterKey,
  Exam,
  ExamResponse,
  GenericRecord,
  ImageAsset,
  Question,
  SidebarModuleKey,
  UserAccount
} from '../types/index.ts';
import { gradeExamResponse } from '../utils/scoring.ts';
import { db } from './index.ts';
import {
  activityLogs,
  appConfigs,
  examResponses,
  exams,
  imageAssets,
  moduleRecords,
  questions,
  schoolUsers,
  syncSettings
} from './schema.ts';

export interface SyncStatusInfo {
  gasWebAppUrl: string;
  autoSyncOnWrite: boolean;
  lastSyncAt: string;
  lastSyncDirection: string;
  lastSyncSummary: string;
  hasEnvToken: boolean;
}

function emptyMasterData(): Record<DataMasterKey, GenericRecord[]> {
  const out = {} as Record<DataMasterKey, GenericRecord[]>;
  (Object.keys(DATA_MASTER_SCHEMAS) as DataMasterKey[]).forEach(k => {
    out[k] = [];
  });
  return out;
}

function emptySidebarModules(): Record<SidebarModuleKey, GenericRecord[]> {
  const out = {} as Record<SidebarModuleKey, GenericRecord[]>;
  (Object.keys(SIDEBAR_MODULE_SCHEMAS) as SidebarModuleKey[]).forEach(k => {
    out[k] = [];
  });
  return out;
}

export async function seedDatabaseIfEmpty(forceReset = false): Promise<void> {
  try {
    const existingUsers = await db.select({ total: count() }).from(schoolUsers);
    const existingExams = await db.select({ total: count() }).from(exams);

    if (!forceReset && (Number(existingUsers[0]?.total || 0) > 0 || Number(existingExams[0]?.total || 0) > 0)) {
      return;
    }

    await db.transaction(async tx => {
      if (forceReset) {
        await tx.delete(questions);
        await tx.delete(examResponses);
        await tx.delete(exams);
        await tx.delete(schoolUsers);
        await tx.delete(appConfigs);
        await tx.delete(imageAssets);
        await tx.delete(activityLogs);
        await tx.delete(moduleRecords);
      }

      // Config
      const cfgRows = [
        { key: 'appName', value: INITIAL_CONFIG.appName },
        { key: 'appSubtitle', value: INITIAL_CONFIG.appSubtitle },
        { key: 'appLogo', value: INITIAL_CONFIG.appLogo },
        { key: 'appBackground', value: INITIAL_CONFIG.appBackground },
        { key: 'showExamResult', value: String(INITIAL_CONFIG.showExamResult) }
      ];
      for (const row of cfgRows) {
        await tx
          .insert(appConfigs)
          .values(row)
          .onConflictDoUpdate({ target: appConfigs.key, set: { value: row.value } });
      }

      // School users
      for (const u of INITIAL_USERS) {
        await tx
          .insert(schoolUsers)
          .values({
            id: u.id,
            username: u.username,
            passwordHash: hashPassword(u.password || '123'),
            kartuPin: u.role === 'Siswa' ? u.password || '123' : '',
            role: u.role,
            className: u.class,
            isActive: u.isActive,
            photoUrl: u.photoUrl || '',
            nisn: u.nisn || '',
            hasLoggedIn: Boolean(u.hasLoggedIn)
          })
          .onConflictDoNothing();
      }

      // Exams
      for (const ex of INITIAL_EXAMS) {
        await tx
          .insert(exams)
          .values({
            id: ex.id,
            subject: ex.subject,
            className: ex.class,
            date: ex.date,
            endDate: ex.endDate,
            duration: ex.duration,
            pin: ex.pin,
            status: ex.status,
            jenisUjian: ex.jenisUjian || 'Sumatif',
            shuffleConfig: ex.shuffleConfig
          })
          .onConflictDoNothing();
      }

      // Questions
      for (const q of INITIAL_QUESTIONS) {
        await tx
          .insert(questions)
          .values({
            id: q.id,
            examId: q.examId,
            type: q.type,
            content: q.content,
            image: q.image || '',
            options: q.options as unknown[],
            key: q.key,
            isRequired: q.isRequired,
            point: q.point
          })
          .onConflictDoNothing();
      }

      // Responses
      for (const r of INITIAL_RESPONSES) {
        await tx
          .insert(examResponses)
          .values({
            responseId: r.responseId,
            studentId: r.studentId,
            examId: r.examId,
            answers: r.answers,
            score: r.score,
            startTime: r.startTime,
            submitTime: r.submitTime,
            status: r.status,
            violationCount: r.violationCount,
            violDetail: r.violDetail || ''
          })
          .onConflictDoNothing();
      }

      // Images
      for (const img of INITIAL_IMAGES) {
        await tx
          .insert(imageAssets)
          .values({
            id: img.id,
            name: img.name,
            link: img.link,
            folderId: img.folderId,
            date: img.date
          })
          .onConflictDoNothing();
      }

      // Logs
      for (const lg of INITIAL_LOGS) {
        await tx
          .insert(activityLogs)
          .values({
            logId: lg.logId,
            userId: lg.userID,
            examId: lg.examID,
            violationCount: lg.violationCount,
            details: lg.details,
            timestamp: lg.timestamp
          })
          .onConflictDoNothing();
      }

      // Data Master & Sidebar Modules
      const insertRecordsBatch = async (
        mapObj: Record<string, GenericRecord[]>,
        schemaMap: Record<string, { idColumn: string }>
      ) => {
        for (const [mKey, rows] of Object.entries(mapObj)) {
          const idCol = schemaMap[mKey]?.idColumn || 'id';
          for (let i = 0; i < rows.length; i++) {
            const rec = rows[i];
            const recordId = String(rec[idCol] || `${mKey}-${i + 1}`);
            const uid = `${mKey}::${recordId}`;
            await tx
              .insert(moduleRecords)
              .values({
                uid,
                moduleKey: mKey,
                recordId,
                data: rec
              })
              .onConflictDoNothing();
          }
        }
      };

      await insertRecordsBatch(INITIAL_MASTER_DATA, DATA_MASTER_SCHEMAS);
      await insertRecordsBatch(INITIAL_SIDEBAR_MODULES, SIDEBAR_MODULE_SCHEMAS);

      // Default sync settings
      await tx
        .insert(syncSettings)
        .values({
          id: 'default',
          gasWebAppUrl: '',
          autoSyncOnWrite: false,
          lastSyncAt: '',
          lastSyncDirection: '',
          lastSyncSummary: ''
        })
        .onConflictDoNothing();
    });
  } catch (error) {
    console.error('Database seed failed:', error);
    throw new Error('Failed to initialize database records.', { cause: error });
  }
}

export async function getPublicPortalConfig(): Promise<AppConfig> {
  try {
    await seedDatabaseIfEmpty(false);
    const rows = await db.select().from(appConfigs);
    const map: Record<string, string> = {};
    rows.forEach(r => {
      map[r.key] = r.value;
    });
    return {
      appName: map.appName || INITIAL_CONFIG.appName,
      appSubtitle: map.appSubtitle || INITIAL_CONFIG.appSubtitle,
      appLogo: map.appLogo || INITIAL_CONFIG.appLogo,
      appBackground: map.appBackground || INITIAL_CONFIG.appBackground,
      showExamResult: map.showExamResult !== 'false'
    };
  } catch (error) {
    console.error('Failed to load portal config:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getFullWorkspaceState() {
  try {
    await seedDatabaseIfEmpty(false);
    const [
      cfgRows,
      userRows,
      examRows,
      questionRows,
      responseRows,
      imageRows,
      logRows,
      modRows
    ] = await Promise.all([
      db.select().from(appConfigs),
      db.select().from(schoolUsers),
      db.select().from(exams),
      db.select().from(questions),
      db.select().from(examResponses),
      db.select().from(imageAssets),
      db.select().from(activityLogs),
      db.select().from(moduleRecords)
    ]);

    const cfgMap: Record<string, string> = {};
    cfgRows.forEach(r => {
      cfgMap[r.key] = r.value;
    });

    const config: AppConfig = {
      appName: cfgMap.appName || INITIAL_CONFIG.appName,
      appSubtitle: cfgMap.appSubtitle || INITIAL_CONFIG.appSubtitle,
      appLogo: cfgMap.appLogo || INITIAL_CONFIG.appLogo,
      appBackground: cfgMap.appBackground || INITIAL_CONFIG.appBackground,
      showExamResult: cfgMap.showExamResult !== 'false'
    };

    const users: UserAccount[] = userRows.map(u => ({
      id: u.id,
      username: u.username,
      password: u.role === 'Siswa' ? u.kartuPin || '123' : '••••••',
      role: (u.role as UserAccount['role']) || 'Siswa',
      class: u.className,
      isActive: u.isActive,
      photoUrl: u.photoUrl || undefined,
      nisn: u.nisn || undefined,
      hasLoggedIn: u.hasLoggedIn
    }));

    const examList: Exam[] = examRows.map(e => ({
      id: e.id,
      subject: e.subject,
      class: e.className,
      date: e.date,
      endDate: e.endDate,
      duration: e.duration,
      pin: e.pin,
      status: e.status === 'Non-Aktif' ? 'Non-Aktif' : 'Aktif',
      jenisUjian: e.jenisUjian,
      shuffleConfig: e.shuffleConfig
    }));

    const questionList: Question[] = questionRows.map(q => ({
      id: q.id,
      examId: q.examId,
      type: q.type as Question['type'],
      content: q.content,
      image: q.image || undefined,
      options: q.options as Question['options'],
      key: q.key,
      isRequired: q.isRequired,
      point: q.point
    }));

    const responseList: ExamResponse[] = responseRows.map(r => ({
      responseId: r.responseId,
      studentId: r.studentId,
      examId: r.examId,
      answers: r.answers,
      score: r.score,
      startTime: r.startTime,
      submitTime: r.submitTime,
      status: r.status as ExamResponse['status'],
      violationCount: r.violationCount,
      violDetail: r.violDetail || undefined
    }));

    const images: ImageAsset[] = imageRows.map(i => ({
      id: i.id,
      name: i.name,
      link: i.link,
      folderId: i.folderId,
      date: i.date
    }));

    const logs: ActivityLog[] = logRows.map(l => ({
      logId: l.logId,
      userID: l.userId,
      examID: l.examId,
      violationCount: l.violationCount,
      details: l.details,
      timestamp: l.timestamp
    }));

    const masterData = emptyMasterData();
    const sidebarModules = emptySidebarModules();
    modRows.forEach(mr => {
      if (mr.moduleKey in DATA_MASTER_SCHEMAS) {
        masterData[mr.moduleKey as DataMasterKey].push(mr.data);
      } else if (mr.moduleKey in SIDEBAR_MODULE_SCHEMAS) {
        sidebarModules[mr.moduleKey as SidebarModuleKey].push(mr.data);
      }
    });

    return {
      config,
      users,
      exams: examList,
      questions: questionList,
      responses: responseList,
      images,
      logs,
      masterData,
      sidebarModules
    };
  } catch (error) {
    console.error('Failed to load full workspace state:', error);
    throw new Error('Failed to load database state.', { cause: error });
  }
}

export async function authenticateStudentForCbt(userId: string, password: string, pin: string) {
  try {
    await seedDatabaseIfEmpty(false);
    const cleanId = userId.trim().toLowerCase();
    const allUsers = await db.select().from(schoolUsers);
    const stu = allUsers.find(u => u.id.trim().toLowerCase() === cleanId);
    if (!stu) {
      return { success: false as const, message: 'ID Pengguna tidak ditemukan.' };
    }
    if (stu.role !== 'Siswa') {
      return {
        success: false as const,
        message: 'Akun Admin/Guru wajib masuk menggunakan tombol Masuk dengan Google.'
      };
    }
    if (!verifyPassword(password, stu.passwordHash)) {
      return { success: false as const, message: 'Password tidak sesuai.' };
    }
    if (!stu.isActive) {
      return { success: false as const, message: 'Akun Anda sedang dinonaktifkan oleh Admin.' };
    }

    const cleanPin = pin.trim();
    if (!cleanPin) {
      return { success: false as const, message: 'Siswa wajib memasukkan PIN Sesi Ujian.' };
    }

    const examRows = await db.select().from(exams).where(eq(exams.pin, cleanPin));
    const matchingExam = examRows[0];
    if (!matchingExam) {
      return { success: false as const, message: 'PIN Ujian tidak valid atau belum terdaftar.' };
    }
    if (matchingExam.status !== 'Aktif') {
      return {
        success: false as const,
        message: `Ujian ${matchingExam.subject} saat ini berstatus Non-Aktif.`
      };
    }

    const assignedClasses = matchingExam.className.split(',').map(c => c.trim().toLowerCase());
    if (!assignedClasses.includes(stu.className.trim().toLowerCase())) {
      return {
        success: false as const,
        message: `Ujian ${matchingExam.subject} hanya diperuntukkan bagi kelas ${matchingExam.className}.`
      };
    }

    const existingRespRows = await db
      .select()
      .from(examResponses)
      .where(and(eq(examResponses.studentId, stu.id), eq(examResponses.examId, matchingExam.id)));
    const existingResp = existingRespRows[0];

    if (existingResp?.status === 'Curang') {
      return {
        success: false as const,
        message: 'Sesi ujian Anda terkunci karena pelanggaran. Hubungi pengawas untuk Unlock.'
      };
    }

    await db
      .update(schoolUsers)
      .set({ hasLoggedIn: true, updatedAt: new Date() })
      .where(eq(schoolUsers.id, stu.id));

    const examQuestions = await db
      .select()
      .from(questions)
      .where(eq(questions.examId, matchingExam.id));

    // Strip answer keys from student exam questions unless already completed
    const sanitizedQuestions: Question[] = examQuestions.map(q => ({
      id: q.id,
      examId: q.examId,
      type: q.type as Question['type'],
      content: q.content,
      image: q.image || undefined,
      options: q.options as Question['options'],
      key: existingResp?.status === 'Completed' ? q.key : '',
      isRequired: q.isRequired,
      point: q.point
    }));

    const config = await getPublicPortalConfig();

    const userAccount: UserAccount = {
      id: stu.id,
      username: stu.username,
      password: '',
      role: 'Siswa',
      class: stu.className,
      isActive: stu.isActive,
      photoUrl: stu.photoUrl || undefined,
      nisn: stu.nisn || undefined,
      hasLoggedIn: true
    };

    const examObj: Exam = {
      id: matchingExam.id,
      subject: matchingExam.subject,
      class: matchingExam.className,
      date: matchingExam.date,
      endDate: matchingExam.endDate,
      duration: matchingExam.duration,
      pin: matchingExam.pin,
      status: 'Aktif',
      jenisUjian: matchingExam.jenisUjian,
      shuffleConfig: matchingExam.shuffleConfig
    };

    const respObj: ExamResponse | null = existingResp
      ? {
          responseId: existingResp.responseId,
          studentId: existingResp.studentId,
          examId: existingResp.examId,
          answers: existingResp.answers,
          score: existingResp.score,
          startTime: existingResp.startTime,
          submitTime: existingResp.submitTime,
          status: existingResp.status as ExamResponse['status'],
          violationCount: existingResp.violationCount,
          violDetail: existingResp.violDetail || undefined
        }
      : null;

    return {
      success: true as const,
      user: userAccount,
      exam: examObj,
      questions: sanitizedQuestions,
      existingResponse: respObj,
      config
    };
  } catch (error) {
    console.error('Student login error:', error);
    throw new Error('Failed to verify student credentials.', { cause: error });
  }
}

export async function saveConfigInDb(cfg: AppConfig) {
  try {
    const entries = [
      { key: 'appName', value: String(cfg.appName || '') },
      { key: 'appSubtitle', value: String(cfg.appSubtitle || '') },
      { key: 'appLogo', value: String(cfg.appLogo || '') },
      { key: 'appBackground', value: String(cfg.appBackground || '') },
      { key: 'showExamResult', value: String(Boolean(cfg.showExamResult)) }
    ];
    for (const row of entries) {
      await db
        .insert(appConfigs)
        .values({ ...row, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: appConfigs.key,
          set: { value: row.value, updatedAt: new Date() }
        });
    }
  } catch (error) {
    throw new Error('Failed to save application config.', { cause: error });
  }
}

export async function saveSchoolUserInDb(u: UserAccount) {
  try {
    const existing = await db.select().from(schoolUsers).where(eq(schoolUsers.id, u.id));
    const cur = existing[0];
    const shouldUpdatePass = u.password && u.password !== '••••••';
    const passwordHash = shouldUpdatePass
      ? hashPassword(u.password)
      : cur?.passwordHash || hashPassword('123');
    const kartuPin =
      u.role === 'Siswa'
        ? shouldUpdatePass
          ? u.password
          : cur?.kartuPin || '123'
        : '';

    await db
      .insert(schoolUsers)
      .values({
        id: u.id,
        username: u.username,
        passwordHash,
        kartuPin,
        role: u.role,
        className: u.class,
        isActive: u.isActive,
        photoUrl: u.photoUrl || '',
        nisn: u.nisn || '',
        hasLoggedIn: Boolean(u.hasLoggedIn),
        updatedAt: new Date()
      })
      .onConflictDoUpdate({
        target: schoolUsers.id,
        set: {
          username: u.username,
          passwordHash,
          kartuPin,
          role: u.role,
          className: u.class,
          isActive: u.isActive,
          photoUrl: u.photoUrl || '',
          nisn: u.nisn || '',
          updatedAt: new Date()
        }
      });
  } catch (error) {
    throw new Error('Failed to save user.', { cause: error });
  }
}

export async function deleteSchoolUserInDb(id: string) {
  try {
    await db.delete(schoolUsers).where(eq(schoolUsers.id, id));
  } catch (error) {
    throw new Error('Failed to delete user.', { cause: error });
  }
}

export async function toggleSchoolUserStatusInDb(id: string) {
  try {
    const rows = await db.select().from(schoolUsers).where(eq(schoolUsers.id, id));
    if (!rows[0]) return;
    await db
      .update(schoolUsers)
      .set({ isActive: !rows[0].isActive, updatedAt: new Date() })
      .where(eq(schoolUsers.id, id));
  } catch (error) {
    throw new Error('Failed to toggle user status.', { cause: error });
  }
}

export async function importSchoolUsersInDb(rows: UserAccount[]): Promise<number> {
  try {
    let added = 0;
    for (const r of rows) {
      if (!r.id) continue;
      const existing = await db.select().from(schoolUsers).where(eq(schoolUsers.id, r.id));
      if (existing.length === 0) added++;
      await saveSchoolUserInDb(r);
    }
    return added;
  } catch (error) {
    throw new Error('Failed to import users.', { cause: error });
  }
}

export async function saveExamInDb(ex: Exam) {
  try {
    await db
      .insert(exams)
      .values({
        id: ex.id,
        subject: ex.subject,
        className: ex.class,
        date: ex.date,
        endDate: ex.endDate,
        duration: ex.duration,
        pin: ex.pin,
        status: ex.status,
        jenisUjian: ex.jenisUjian || 'Sumatif',
        shuffleConfig: ex.shuffleConfig,
        updatedAt: new Date()
      })
      .onConflictDoUpdate({
        target: exams.id,
        set: {
          subject: ex.subject,
          className: ex.class,
          date: ex.date,
          endDate: ex.endDate,
          duration: ex.duration,
          pin: ex.pin,
          status: ex.status,
          jenisUjian: ex.jenisUjian || 'Sumatif',
          shuffleConfig: ex.shuffleConfig,
          updatedAt: new Date()
        }
      });
  } catch (error) {
    throw new Error('Failed to save exam.', { cause: error });
  }
}

export async function deleteExamInDb(examId: string) {
  try {
    await db.delete(exams).where(eq(exams.id, examId));
  } catch (error) {
    throw new Error('Failed to delete exam.', { cause: error });
  }
}

export async function toggleExamStatusInDb(examId: string) {
  try {
    const rows = await db.select().from(exams).where(eq(exams.id, examId));
    if (!rows[0]) return;
    const nextStatus = rows[0].status === 'Aktif' ? 'Non-Aktif' : 'Aktif';
    await db
      .update(exams)
      .set({ status: nextStatus, updatedAt: new Date() })
      .where(eq(exams.id, examId));
  } catch (error) {
    throw new Error('Failed to toggle exam status.', { cause: error });
  }
}

export async function saveQuestionInDb(q: Question) {
  try {
    await db
      .insert(questions)
      .values({
        id: q.id,
        examId: q.examId,
        type: q.type,
        content: q.content,
        image: q.image || '',
        options: q.options as unknown[],
        key: q.key,
        isRequired: q.isRequired,
        point: q.point,
        updatedAt: new Date()
      })
      .onConflictDoUpdate({
        target: questions.id,
        set: {
          examId: q.examId,
          type: q.type,
          content: q.content,
          image: q.image || '',
          options: q.options as unknown[],
          key: q.key,
          isRequired: q.isRequired,
          point: q.point,
          updatedAt: new Date()
        }
      });
  } catch (error) {
    throw new Error('Failed to save question.', { cause: error });
  }
}

export async function deleteQuestionInDb(qId: string) {
  try {
    await db.delete(questions).where(eq(questions.id, qId));
  } catch (error) {
    throw new Error('Failed to delete question.', { cause: error });
  }
}

export async function deleteBulkQuestionsInDb(qIds: string[]) {
  try {
    if (qIds.length === 0) return;
    await db.delete(questions).where(inArray(questions.id, qIds));
  } catch (error) {
    throw new Error('Failed to bulk delete questions.', { cause: error });
  }
}

export async function importQuestionsInDb(list: Question[]) {
  try {
    for (const q of list) {
      await saveQuestionInDb(q);
    }
  } catch (error) {
    throw new Error('Failed to import questions.', { cause: error });
  }
}

export async function copyQuestionsToExamInDb(sourceExamId: string, targetExamId: string, qIds: string[]) {
  try {
    const srcRows = await db.select().from(questions).where(eq(questions.examId, sourceExamId));
    const idSet = new Set(qIds);
    const filtered = srcRows.filter(q => idSet.size === 0 || idSet.has(q.id));
    for (let idx = 0; idx < filtered.length; idx++) {
      const q = filtered[idx];
      await saveQuestionInDb({
        id: `Q-CPY-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        examId: targetExamId,
        type: q.type as Question['type'],
        content: q.content,
        image: q.image || undefined,
        options: q.options as Question['options'],
        key: q.key,
        isRequired: q.isRequired,
        point: q.point
      });
    }
    return filtered.length;
  } catch (error) {
    throw new Error('Failed to copy questions.', { cause: error });
  }
}

export async function saveStudentProgressInDb(
  examId: string,
  studentId: string,
  answers: Record<string, unknown>,
  startTime: string,
  violationCount: number
) {
  try {
    const existing = await db
      .select()
      .from(examResponses)
      .where(and(eq(examResponses.examId, examId), eq(examResponses.studentId, studentId)));
    const cur = existing[0];
    const responseId = cur?.responseId || `RES-${Date.now()}`;
    await db
      .insert(examResponses)
      .values({
        responseId,
        studentId,
        examId,
        answers,
        score: cur?.score || 0,
        startTime: cur?.startTime || startTime,
        submitTime: cur?.submitTime || '',
        status: cur?.status || 'In Progress',
        violationCount,
        violDetail: cur?.violDetail || '',
        updatedAt: new Date()
      })
      .onConflictDoUpdate({
        target: examResponses.responseId,
        set: {
          answers,
          violationCount,
          updatedAt: new Date()
        }
      });
  } catch (error) {
    throw new Error('Failed to save progress.', { cause: error });
  }
}

export async function submitStudentExamInDb(
  examId: string,
  studentId: string,
  answers: Record<string, unknown>,
  startTime: string,
  status: ExamResponse['status'] = 'Completed',
  violationCount = 0
): Promise<ExamResponse> {
  try {
    const qRows = await db.select().from(questions).where(eq(questions.examId, examId));
    const examQuestions: Question[] = qRows.map(q => ({
      id: q.id,
      examId: q.examId,
      type: q.type as Question['type'],
      content: q.content,
      image: q.image || undefined,
      options: q.options as Question['options'],
      key: q.key,
      isRequired: q.isRequired,
      point: q.point
    }));
    const graded = gradeExamResponse(answers, examQuestions);
    const nowStr = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const existing = await db
      .select()
      .from(examResponses)
      .where(and(eq(examResponses.examId, examId), eq(examResponses.studentId, studentId)));
    const cur = existing[0];
    const finalResp: ExamResponse = {
      responseId: cur?.responseId || `RES-${Date.now()}`,
      studentId,
      examId,
      answers,
      score: graded.finalScore,
      startTime: cur?.startTime || startTime,
      submitTime: status === 'Completed' ? nowStr : '',
      status,
      violationCount,
      violDetail: status === 'Curang' ? 'Pelanggaran fokus jendela ujian' : cur?.violDetail
    };

    await db
      .insert(examResponses)
      .values({
        responseId: finalResp.responseId,
        studentId: finalResp.studentId,
        examId: finalResp.examId,
        answers: finalResp.answers,
        score: finalResp.score,
        startTime: finalResp.startTime,
        submitTime: finalResp.submitTime,
        status: finalResp.status,
        violationCount: finalResp.violationCount,
        violDetail: finalResp.violDetail || '',
        updatedAt: new Date()
      })
      .onConflictDoUpdate({
        target: examResponses.responseId,
        set: {
          answers: finalResp.answers,
          score: finalResp.score,
          submitTime: finalResp.submitTime,
          status: finalResp.status,
          violationCount: finalResp.violationCount,
          violDetail: finalResp.violDetail || '',
          updatedAt: new Date()
        }
      });

    return finalResp;
  } catch (error) {
    throw new Error('Failed to submit exam answers.', { cause: error });
  }
}

export async function saveEssayGradesInDb(
  responseId: string,
  perQuestionScores: Record<string, number>,
  totalEssayScore: number
) {
  try {
    const rows = await db
      .select()
      .from(examResponses)
      .where(eq(examResponses.responseId, responseId));
    const target = rows[0];
    if (!target) return null;

    const qRows = await db.select().from(questions).where(eq(questions.examId, target.examId));
    const examQuestions: Question[] = qRows.map(q => ({
      id: q.id,
      examId: q.examId,
      type: q.type as Question['type'],
      content: q.content,
      image: q.image || undefined,
      options: q.options as Question['options'],
      key: q.key,
      isRequired: q.isRequired,
      point: q.point
    }));

    const nextAnswers: Record<string, unknown> = {
      ...target.answers,
      _essay_scores: perQuestionScores,
      _manual_essay_score: totalEssayScore
    };
    const graded = gradeExamResponse(nextAnswers, examQuestions);

    await db
      .update(examResponses)
      .set({
        answers: nextAnswers,
        score: graded.finalScore,
        updatedAt: new Date()
      })
      .where(eq(examResponses.responseId, responseId));

    return graded.finalScore;
  } catch (error) {
    throw new Error('Failed to save essay grades.', { cause: error });
  }
}

export async function unlockResponseInDb(responseIds: string[]) {
  try {
    if (responseIds.length === 0) return;
    await db
      .update(examResponses)
      .set({ status: 'In Progress', violationCount: 0, violDetail: '', updatedAt: new Date() })
      .where(inArray(examResponses.responseId, responseIds));
  } catch (error) {
    throw new Error('Failed to unlock responses.', { cause: error });
  }
}

export async function resetResponseInDb(responseIds: string[]) {
  try {
    if (responseIds.length === 0) return;
    await db.delete(examResponses).where(inArray(examResponses.responseId, responseIds));
  } catch (error) {
    throw new Error('Failed to reset responses.', { cause: error });
  }
}

export async function addImageAssetInDb(asset: ImageAsset) {
  try {
    await db
      .insert(imageAssets)
      .values({
        id: asset.id,
        name: asset.name,
        link: asset.link,
        folderId: asset.folderId,
        date: asset.date,
        updatedAt: new Date()
      })
      .onConflictDoUpdate({
        target: imageAssets.id,
        set: { name: asset.name, link: asset.link, updatedAt: new Date() }
      });
  } catch (error) {
    throw new Error('Failed to save image asset.', { cause: error });
  }
}

export async function deleteImageAssetInDb(id: string) {
  try {
    await db.delete(imageAssets).where(eq(imageAssets.id, id));
  } catch (error) {
    throw new Error('Failed to delete image asset.', { cause: error });
  }
}

export async function saveModuleRecordInDb(
  key: DataMasterKey | SidebarModuleKey,
  record: GenericRecord,
  originalId?: string
): Promise<GenericRecord> {
  try {
    const isMaster = key in DATA_MASTER_SCHEMAS;
    const schema = isMaster
      ? DATA_MASTER_SCHEMAS[key as DataMasterKey]
      : SIDEBAR_MODULE_SCHEMAS[key as SidebarModuleKey];
    const idCol = schema.idColumn;
    const recordId = String(record[idCol] || '').trim() || `${key.slice(0, 3)}-${Date.now()}`;
    const today = new Date().toISOString().slice(0, 10);
    const enriched: GenericRecord = {
      ...record,
      [idCol]: recordId,
      ...(schema.columns.includes('UpdatedAt') ? { UpdatedAt: today } : {}),
      ...(schema.columns.includes('CreatedAt') && !record.CreatedAt ? { CreatedAt: today } : {})
    };

    if (originalId && originalId !== recordId) {
      await db.delete(moduleRecords).where(eq(moduleRecords.uid, `${key}::${originalId}`));
    }
    const uid = `${key}::${recordId}`;
    await db
      .insert(moduleRecords)
      .values({
        uid,
        moduleKey: key,
        recordId,
        data: enriched,
        updatedAt: new Date()
      })
      .onConflictDoUpdate({
        target: moduleRecords.uid,
        set: { recordId, data: enriched, updatedAt: new Date() }
      });
    return enriched;
  } catch (error) {
    throw new Error('Failed to save module record.', { cause: error });
  }
}

export async function deleteModuleRecordInDb(key: string, recordId: string) {
  try {
    await db.delete(moduleRecords).where(eq(moduleRecords.uid, `${key}::${recordId}`));
  } catch (error) {
    throw new Error('Failed to delete module record.', { cause: error });
  }
}

export async function importModuleRecordsInDb(key: string, rows: GenericRecord[]): Promise<number> {
  try {
    const isMaster = key in DATA_MASTER_SCHEMAS;
    const schema = isMaster
      ? DATA_MASTER_SCHEMAS[key as DataMasterKey]
      : SIDEBAR_MODULE_SCHEMAS[key as SidebarModuleKey];
    if (!schema) return 0;
    const idCol = schema.idColumn;
    const today = new Date().toISOString().slice(0, 10);
    let countProcessed = 0;

    await db.transaction(async tx => {
      for (let idx = 0; idx < rows.length; idx++) {
        const raw = rows[idx];
        const idVal = String(raw[idCol] || '').trim() || `${key.slice(0, 3)}-IMP-${Date.now()}-${idx}`;
        const rec: GenericRecord = {
          ...raw,
          [idCol]: idVal,
          ...(schema.columns.includes('CreatedAt') && !raw.CreatedAt ? { CreatedAt: today } : {}),
          ...(schema.columns.includes('UpdatedAt') ? { UpdatedAt: today } : {})
        };
        await tx
          .insert(moduleRecords)
          .values({
            uid: `${key}::${idVal}`,
            moduleKey: key,
            recordId: idVal,
            data: rec,
            updatedAt: new Date()
          })
          .onConflictDoUpdate({
            target: moduleRecords.uid,
            set: { data: rec, updatedAt: new Date() }
          });
        countProcessed++;
      }
    });

    return countProcessed;
  } catch (error) {
    throw new Error('Failed to import module records.', { cause: error });
  }
}

export async function importMultiSheetBundleInDb(
  sheets: Array<{ key: string; rows: GenericRecord[] }>,
  syncSiswaToUsers: boolean
) {
  try {
    const today = new Date().toISOString().slice(0, 10);
    let totalRows = 0;
    let syncedUsers = 0;

    await db.transaction(async tx => {
      for (const { key, rows } of sheets) {
        if (key === 'Users') {
          for (const r of rows) {
            const uid = String(r.UserID || r.id || '').trim();
            const uname = String(r.Nama || r.username || '').trim();
            if (!uid || !uname) continue;
            const role = ['Admin', 'Guru', 'Siswa'].includes(String(r.Role))
              ? String(r.Role)
              : 'Siswa';
            const plainPass = String(r.Password || '123');
            await tx
              .insert(schoolUsers)
              .values({
                id: uid,
                username: uname,
                passwordHash: hashPassword(plainPass),
                kartuPin: role === 'Siswa' ? plainPass : '',
                role,
                className: String(r.Kelas || r.Class || 'Kelas 4'),
                nisn: String(r.NISN || ''),
                photoUrl: String(r.PhotoUrl || ''),
                isActive: String(r.Status || r.IsActive || 'TRUE').toLowerCase() !== 'false' &&
                  String(r.Status || '').toLowerCase() !== 'non-aktif',
                updatedAt: new Date()
              })
              .onConflictDoUpdate({
                target: schoolUsers.id,
                set: {
                  username: uname,
                  role,
                  className: String(r.Kelas || r.Class || 'Kelas 4'),
                  nisn: String(r.NISN || ''),
                  photoUrl: String(r.PhotoUrl || ''),
                  updatedAt: new Date()
                }
              });
            totalRows++;
          }
          continue;
        }

        const isMaster = key in DATA_MASTER_SCHEMAS;
        const isSidebar = key in SIDEBAR_MODULE_SCHEMAS;
        if (!isMaster && !isSidebar) continue;

        const schema = isMaster
          ? DATA_MASTER_SCHEMAS[key as DataMasterKey]
          : SIDEBAR_MODULE_SCHEMAS[key as SidebarModuleKey];
        const idCol = schema.idColumn;

        for (let idx = 0; idx < rows.length; idx++) {
          const raw = rows[idx];
          const idVal = String(raw[idCol] || '').trim() || `${key.slice(0, 3)}-BLK-${Date.now()}-${idx}`;
          const rec: GenericRecord = {
            ...raw,
            [idCol]: idVal,
            ...(schema.columns.includes('CreatedAt') && !raw.CreatedAt ? { CreatedAt: today } : {}),
            ...(schema.columns.includes('UpdatedAt') ? { UpdatedAt: today } : {})
          };
          await tx
            .insert(moduleRecords)
            .values({
              uid: `${key}::${idVal}`,
              moduleKey: key,
              recordId: idVal,
              data: rec,
              updatedAt: new Date()
            })
            .onConflictDoUpdate({
              target: moduleRecords.uid,
              set: { data: rec, updatedAt: new Date() }
            });
          totalRows++;
        }

        if (key === 'SISWA' && syncSiswaToUsers) {
          const existingUsers = await tx.select().from(schoolUsers);
          for (let idx = 0; idx < rows.length; idx++) {
            const s = rows[idx];
            const nama = String(s.NamaLengkap || '').trim();
            if (!nama) continue;
            const nisn = String(s.NISN || '').trim();
            const noPdkt = String(s.NoPDKT || '').trim();
            const uid = nisn || noPdkt || `SIS-IMP-${idx + 1}`;
            const cls = String(s.KelasSaatIni || 'Kelas 4').trim();
            const foto = String(s.PasFoto || '').trim();
            const matched = existingUsers.find(u => u.id === uid || (nisn && u.nisn === nisn));
            const targetId = matched?.id || uid;

            await tx
              .insert(schoolUsers)
              .values({
                id: targetId,
                username: nama,
                passwordHash: matched?.passwordHash || hashPassword('123'),
                kartuPin: matched?.kartuPin || '123',
                role: 'Siswa',
                className: cls,
                nisn,
                photoUrl: foto || matched?.photoUrl || '',
                isActive: String(s.Status || '').toLowerCase() !== 'non-aktif',
                updatedAt: new Date()
              })
              .onConflictDoUpdate({
                target: schoolUsers.id,
                set: {
                  username: nama,
                  className: cls,
                  nisn: nisn || matched?.nisn || '',
                  photoUrl: foto || matched?.photoUrl || '',
                  updatedAt: new Date()
                }
              });
            syncedUsers++;
          }
        }
      }
    });

    return { totalRows, sheetsCount: sheets.length, syncedUsers };
  } catch (error) {
    throw new Error('Failed to import multi-sheet bundle.', { cause: error });
  }
}

/* ===========================================================
   GOOGLE APPS SCRIPT WEB APP 2-WAY SYNC ENGINE
   =========================================================== */
export function validateGasWebAppUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl.trim());
  if (parsed.protocol !== 'https:') {
    throw new Error('URL Google Apps Script wajib menggunakan HTTPS.');
  }
  const allowedHosts = ['script.google.com', 'script.googleusercontent.com'];
  if (!allowedHosts.includes(parsed.hostname.toLowerCase())) {
    throw new Error('URL harus berasal dari domain resmi script.google.com.');
  }
  return parsed;
}

export async function getSyncSettingsFromDb(): Promise<SyncStatusInfo> {
  try {
    const rows = await db.select().from(syncSettings).where(eq(syncSettings.id, 'default'));
    const row = rows[0];
    return {
      gasWebAppUrl: row?.gasWebAppUrl || '',
      autoSyncOnWrite: Boolean(row?.autoSyncOnWrite),
      lastSyncAt: row?.lastSyncAt || '',
      lastSyncDirection: row?.lastSyncDirection || '',
      lastSyncSummary: row?.lastSyncSummary || '',
      hasEnvToken: Boolean(process.env.GAS_SYNC_TOKEN && process.env.GAS_SYNC_TOKEN.trim())
    };
  } catch (error) {
    throw new Error('Failed to read sync settings.', { cause: error });
  }
}

export async function saveSyncSettingsInDb(gasWebAppUrl: string, autoSyncOnWrite: boolean) {
  try {
    const cleanUrl = gasWebAppUrl.trim();
    if (cleanUrl) {
      validateGasWebAppUrl(cleanUrl);
    }
    await db
      .insert(syncSettings)
      .values({
        id: 'default',
        gasWebAppUrl: cleanUrl,
        autoSyncOnWrite,
        updatedAt: new Date()
      })
      .onConflictDoUpdate({
        target: syncSettings.id,
        set: {
          gasWebAppUrl: cleanUrl,
          autoSyncOnWrite,
          updatedAt: new Date()
        }
      });
    return getSyncSettingsFromDb();
  } catch (error) {
    if (error instanceof Error && error.message.includes('Google Apps Script')) {
      throw error;
    }
    throw new Error('Failed to save sync settings.', { cause: error });
  }
}

export async function pushDatabaseToGasWebApp() {
  const settings = await getSyncSettingsFromDb();
  if (!settings.gasWebAppUrl) {
    throw new Error('URL Web App Google Apps Script belum diisi.');
  }
  const targetUrl = validateGasWebAppUrl(settings.gasWebAppUrl);
  const fullState = await getFullWorkspaceState();

  const payload = {
    action: 'syncFromDatabase',
    token: process.env.GAS_SYNC_TOKEN || '',
    bundle: {
      config: fullState.config,
      users: fullState.users.map(u => ({
        UserID: u.id,
        Nama: u.username,
        Password: u.role === 'Siswa' ? u.password : '',
        Role: u.role,
        Class: u.class,
        IsActive: u.isActive ? 'TRUE' : 'FALSE',
        PhotoUrl: u.photoUrl || '',
        NISN: u.nisn || ''
      })),
      exams: fullState.exams,
      questions: fullState.questions,
      responses: fullState.responses,
      images: fullState.images,
      masterData: fullState.masterData,
      sidebarModules: fullState.sidebarModules
    }
  };

  const resp = await fetch(targetUrl.toString(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    redirect: 'follow'
  });

  if (!resp.ok) {
    throw new Error(`GAS Web App merespons HTTP ${resp.status}`);
  }
  const result = (await resp.json().catch(() => ({}))) as {
    success?: boolean;
    message?: string;
    summary?: string;
  };
  if (result.success === false) {
    throw new Error(result.message || 'Sinkronisasi ke GAS ditolak.');
  }

  const nowStr = new Date().toISOString();
  const summary =
    result.summary ||
    `${fullState.users.length} akun, ${fullState.exams.length} ujian, ${fullState.questions.length} soal, ${Object.values(fullState.masterData).reduce((a, b) => a + b.length, 0)} master tersinkron ke GAS.`;

  await db
    .update(syncSettings)
    .set({
      lastSyncAt: nowStr,
      lastSyncDirection: 'PostgreSQL -> GAS Web App',
      lastSyncSummary: summary,
      updatedAt: new Date()
    })
    .where(eq(syncSettings.id, 'default'));

  return { success: true, summary, settings: await getSyncSettingsFromDb() };
}

export async function applyIncomingGasBundleToDb(bundle: {
  config?: Partial<AppConfig>;
  users?: Array<Record<string, unknown>>;
  exams?: Exam[];
  questions?: Question[];
  responses?: ExamResponse[];
  images?: ImageAsset[];
  masterData?: Record<string, GenericRecord[]>;
  sidebarModules?: Record<string, GenericRecord[]>;
}, sourceDirection = 'GAS Web App -> PostgreSQL') {
  let counts = { users: 0, exams: 0, questions: 0, responses: 0, sheets: 0 };

  if (bundle.config) {
    const curCfg = await getPublicPortalConfig();
    await saveConfigInDb({ ...curCfg, ...bundle.config });
  }

  if (Array.isArray(bundle.users)) {
    for (const u of bundle.users) {
      const id = String(u.UserID || u.id || '').trim();
      const username = String(u.Nama || u.username || '').trim();
      if (!id || !username) continue;
      const role = (['Admin', 'Guru', 'Siswa'].includes(String(u.Role || u.role))
        ? String(u.Role || u.role)
        : 'Siswa') as UserAccount['role'];
      const pass = String(u.Password || u.password || '');
      await saveSchoolUserInDb({
        id,
        username,
        password: pass || '••••••',
        role,
        class: String(u.Class || u.class || '-'),
        isActive: String(u.IsActive ?? u.isActive ?? 'TRUE').toUpperCase() !== 'FALSE',
        photoUrl: String(u.PhotoUrl || u.photoUrl || ''),
        nisn: String(u.NISN || u.nisn || '')
      });
      counts.users++;
    }
  }

  if (Array.isArray(bundle.exams)) {
    for (const ex of bundle.exams) {
      if (!ex.id) continue;
      await saveExamInDb(ex);
      counts.exams++;
    }
  }

  if (Array.isArray(bundle.questions)) {
    for (const q of bundle.questions) {
      if (!q.id || !q.examId) continue;
      await saveQuestionInDb(q);
      counts.questions++;
    }
  }

  if (Array.isArray(bundle.responses)) {
    for (const r of bundle.responses) {
      if (!r.responseId || !r.studentId || !r.examId) continue;
      await db
        .insert(examResponses)
        .values({
          responseId: r.responseId,
          studentId: r.studentId,
          examId: r.examId,
          answers: r.answers || {},
          score: Number(r.score) || 0,
          startTime: r.startTime || '',
          submitTime: r.submitTime || '',
          status: r.status || 'Completed',
          violationCount: Number(r.violationCount) || 0,
          violDetail: r.violDetail || '',
          updatedAt: new Date()
        })
        .onConflictDoUpdate({
          target: examResponses.responseId,
          set: {
            answers: r.answers || {},
            score: Number(r.score) || 0,
            submitTime: r.submitTime || '',
            status: r.status || 'Completed',
            violationCount: Number(r.violationCount) || 0,
            updatedAt: new Date()
          }
        });
      counts.responses++;
    }
  }

  if (Array.isArray(bundle.images)) {
    for (const img of bundle.images) {
      if (!img.id) continue;
      await addImageAssetInDb(img);
    }
  }

  const sheetPayloads: Array<{ key: string; rows: GenericRecord[] }> = [];
  if (bundle.masterData) {
    Object.entries(bundle.masterData).forEach(([k, rows]) => {
      if (Array.isArray(rows) && rows.length > 0) {
        sheetPayloads.push({ key: k, rows });
      }
    });
  }
  if (bundle.sidebarModules) {
    Object.entries(bundle.sidebarModules).forEach(([k, rows]) => {
      if (Array.isArray(rows) && rows.length > 0) {
        sheetPayloads.push({ key: k, rows });
      }
    });
  }
  if (sheetPayloads.length > 0) {
    await importMultiSheetBundleInDb(sheetPayloads, false);
    counts.sheets = sheetPayloads.length;
  }

  const summary = `Diterima ${counts.users} akun, ${counts.exams} ujian, ${counts.questions} soal, ${counts.responses} hasil, ${counts.sheets} sheet.`;
  await db
    .update(syncSettings)
    .set({
      lastSyncAt: new Date().toISOString(),
      lastSyncDirection: sourceDirection,
      lastSyncSummary: summary,
      updatedAt: new Date()
    })
    .where(eq(syncSettings.id, 'default'));

  return { success: true, summary, counts };
}

export async function pullGasWebAppToDatabase() {
  const settings = await getSyncSettingsFromDb();
  if (!settings.gasWebAppUrl) {
    throw new Error('URL Web App Google Apps Script belum diisi.');
  }
  const targetUrl = validateGasWebAppUrl(settings.gasWebAppUrl);

  const resp = await fetch(targetUrl.toString(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'exportSyncBundle',
      token: process.env.GAS_SYNC_TOKEN || ''
    }),
    redirect: 'follow'
  });

  if (!resp.ok) {
    throw new Error(`GAS Web App merespons HTTP ${resp.status}`);
  }
  const data = (await resp.json().catch(() => ({}))) as {
    success?: boolean;
    message?: string;
    bundle?: Parameters<typeof applyIncomingGasBundleToDb>[0];
  };
  if (data.success === false || !data.bundle) {
    throw new Error(data.message || 'Gagal membaca data bundle dari GAS Web App.');
  }

  const applied = await applyIncomingGasBundleToDb(data.bundle, 'GAS Web App -> PostgreSQL');
  return { ...applied, settings: await getSyncSettingsFromDb() };
}
