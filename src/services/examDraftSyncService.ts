import { db } from '../data/db';
import { PenugasanSoalItem, ExamEvaluationSummary, EssayGradingStatus } from '../types/penugasanSoal';
import { calculateExamScore, EssayScoreOverrideItem } from '../utils/penugasanScoring';
import { gradeEssayWithAI } from './aiPenugasanService';
import { submitCbtExamResult, CbtSubmissionPayload } from './cbtSubmissionService';
import { getStoredGasUrl } from '../utils/gasSync';

const DRAFT_KEY_PREFIX = 'sista_exam_draft_v1_';
const OFFLINE_QUEUE_KEY = 'sista_offline_submit_queue_v1';
const RECENT_PENUGASAN_RESULTS_KEY = 'sista_recent_penugasan_results_v1';

export type DraftSyncState = 'IDLE' | 'MENYIMPAN' | 'TERSIMPAN' | 'OFFLINE' | 'GAGAL_MENYIMPAN';

export interface StoredStudentDraft {
  mode: 'penugasan' | 'cbt';
  targetId: string;
  studentKey: string;
  answers: Record<string, any>;
  currentIndex: number;
  flaggedIds: string[];
  startedAt: string;
  updatedAt: string;
  remainingSeconds?: number;
}

export interface OfflineQueuedSubmission {
  queueId: string;
  mode: 'penugasan' | 'cbt';
  queuedAt: string;
  payload: any;
}

function buildDraftStorageKey(mode: 'penugasan' | 'cbt', targetId: string, studentKey: string): string {
  const safeTarget = String(targetId || 'unknown').replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeStudent = String(studentKey || 'anon').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${DRAFT_KEY_PREFIX}${mode}_${safeTarget}_${safeStudent}`;
}

export function saveLocalDraft(draft: StoredStudentDraft): void {
  if (typeof window === 'undefined') return;
  try {
    const key = buildDraftStorageKey(draft.mode, draft.targetId, draft.studentKey);
    localStorage.setItem(key, JSON.stringify({ ...draft, updatedAt: new Date().toISOString() }));
  } catch {
    // Ignore storage quota warning
  }
}

export function loadLocalDraft(
  mode: 'penugasan' | 'cbt',
  targetId: string,
  studentKey: string
): StoredStudentDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const key = buildDraftStorageKey(mode, targetId, studentKey);
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as StoredStudentDraft) : null;
  } catch {
    return null;
  }
}

export function clearLocalDraft(mode: 'penugasan' | 'cbt', targetId: string, studentKey: string): void {
  if (typeof window === 'undefined') return;
  try {
    const key = buildDraftStorageKey(mode, targetId, studentKey);
    localStorage.removeItem(key);
  } catch {}
}

export function listActiveStudentDrafts(studentKey: string): StoredStudentDraft[] {
  if (typeof window === 'undefined') return [];
  const safeStudent = String(studentKey || '').replace(/[^a-zA-Z0-9_-]/g, '_');
  const result: StoredStudentDraft[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(DRAFT_KEY_PREFIX)) continue;
      if (safeStudent && !k.endsWith(`_${safeStudent}`)) continue;
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw) as StoredStudentDraft;
        if (parsed?.targetId) result.push(parsed);
      } catch {}
    }
  } catch {}
  return result;
}

export async function syncDraftToServer(params: {
  mode: 'penugasan' | 'cbt';
  targetId: string;
  studentId: string;
  nisn: string;
  namaSiswa: string;
  kelas: string;
  answers: Record<string, any>;
  currentIndex: number;
  remainingSeconds?: number;
}): Promise<{ ok: boolean; status: DraftSyncState }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, status: 'OFFLINE' };
  }
  try {
    const res = await fetch('/api/penugasan/draft', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tugasId: params.mode === 'penugasan' ? params.targetId : undefined,
        ujianId: params.mode === 'cbt' ? params.targetId : undefined,
        siswaId: params.studentId,
        nisn: params.nisn,
        namaSiswa: params.namaSiswa,
        kelas: params.kelas,
        answers: params.answers,
        currentIndex: params.currentIndex,
        remainingSeconds: params.remainingSeconds ?? 0,
        status: 'SEDANG_DIKERJAKAN',
        scriptUrl: getStoredGasUrl()
      })
    });
    if (!res.ok) return { ok: false, status: 'GAGAL_MENYIMPAN' };
    return { ok: true, status: 'TERSIMPAN' };
  } catch {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { ok: false, status: 'OFFLINE' };
    }
    return { ok: false, status: 'GAGAL_MENYIMPAN' };
  }
}

export function getOfflineSubmissionQueue(): OfflineQueuedSubmission[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function enqueueOfflineSubmission(item: OfflineQueuedSubmission): void {
  if (typeof window === 'undefined') return;
  try {
    const existing = getOfflineSubmissionQueue().filter((q) => q.queueId !== item.queueId);
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify([...existing, item]));
  } catch {}
}

export async function flushOfflineSubmissionQueue(): Promise<{ flushed: number; remaining: number }> {
  const queue = getOfflineSubmissionQueue();
  if (queue.length === 0) return { flushed: 0, remaining: 0 };
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { flushed: 0, remaining: queue.length };
  }

  const stillPending: OfflineQueuedSubmission[] = [];
  let flushed = 0;

  for (const item of queue) {
    try {
      if (item.mode === 'penugasan') {
        const res = await fetch('/api/penugasan/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            submission: item.payload,
            scriptUrl: getStoredGasUrl()
          })
        });
        if (res.ok) {
          flushed++;
        } else {
          stillPending.push(item);
        }
      } else {
        const res = await submitCbtExamResult(item.payload as CbtSubmissionPayload);
        if (res.success) {
          flushed++;
        } else {
          stillPending.push(item);
        }
      }
    } catch {
      stillPending.push(item);
    }
  }

  try {
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(stillPending));
  } catch {}

  return { flushed, remaining: stillPending.length };
}

let offlineListenerRegistered = false;
export function registerOfflineReconnectSync(): void {
  if (typeof window === 'undefined' || offlineListenerRegistered) return;
  offlineListenerRegistered = true;
  window.addEventListener('online', () => {
    flushOfflineSubmissionQueue().catch(() => {});
  });
}

export function pruneCompletedDraftFromMemory(targetIds: string[], studentKeys: string[]): void {
  const targetVariants = new Set<string>();
  (targetIds || []).forEach((id) => {
    const s = String(id || '').trim().toLowerCase();
    if (!s || s === '-') return;
    targetVariants.add(s);
    if (s.startsWith('jdw-')) targetVariants.add(s.replace(/^jdw-/, 'ses-'));
    if (s.startsWith('ses-')) targetVariants.add(s.replace(/^ses-/, 'jdw-'));
  });
  const studentVariants = new Set<string>();
  (studentKeys || []).forEach((sk) => {
    const clean = String(sk || '').replace(/^'+/, '').replace(/^SIS_/, '').trim().toLowerCase();
    if (!clean || clean === '-') return;
    studentVariants.add(clean);
    const digits = clean.replace(/\D/g, '');
    if (digits) {
      studentVariants.add(digits);
      const noZero = digits.replace(/^0+/, '');
      if (noZero) studentVariants.add(noZero);
    }
  });
  if (targetVariants.size === 0 || studentVariants.size === 0) return;

  for (const draftKey of ['draft_jawaban', 'exam_drafts', 'cbt_draft_answers']) {
    const drafts = (db.get(draftKey) as any[]) || [];
    if (Array.isArray(drafts) && drafts.length > 0) {
      const cleanedDrafts = drafts.filter((d: any) => {
        const dEx = String(d?.TugasID || d?.tugasId || d?.UjianID || d?.ujianId || '').trim().toLowerCase();
        const dNisnRaw = String(d?.NISN || d?.nisn || '').replace(/^'+/, '').trim().toLowerCase();
        const dNisnNoZero = dNisnRaw.replace(/\D/g, '').replace(/^0+/, '');
        const dStu = String(d?.SiswaID || d?.siswaId || '').replace(/^SIS_/, '').trim().toLowerCase();
        const dStuNoZero = dStu.replace(/\D/g, '').replace(/^0+/, '');
        const sameStu =
          (dNisnRaw && studentVariants.has(dNisnRaw)) ||
          (dNisnNoZero && studentVariants.has(dNisnNoZero)) ||
          (dStu && studentVariants.has(dStu)) ||
          (dStuNoZero && studentVariants.has(dStuNoZero));
        return !(targetVariants.has(dEx) && sameStu);
      });
      if (cleanedDrafts.length !== drafts.length) {
        db.set(draftKey, cleanedDrafts, { skipPush: true });
      }
    }
  }
}

export function getRecentLocalPenugasanResults(): any[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(RECENT_PENUGASAN_RESULTS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function persistPenugasanResultLocally(record: any): void {
  if (typeof window === 'undefined' || !record) return;
  try {
    const tId = String(record.TugasID || record.tugasId || record.KodeSubTugas || record.kodeSubTugas || '').trim();
    const cleanNisn = String(record.NISN || record.nisn || record.SiswaID || record.siswaId || '').replace(/^'+/, '').trim();
    if (!tId) return;

    const existingRecent = getRecentLocalPenugasanResults();
    const nextRecent = [
      record,
      ...existingRecent.filter((r: any) => {
        const rT = String(r.TugasID || r.tugasId || r.KodeSubTugas || '').trim();
        const rN = String(r.NISN || r.nisn || r.SiswaID || r.siswaId || '').replace(/^'+/, '').trim();
        return !(rT === tId && rN === cleanNisn);
      })
    ].slice(0, 80);
    localStorage.setItem(RECENT_PENUGASAN_RESULTS_KEY, JSON.stringify(nextRecent));

    for (const dbKey of ['PENGUMPULAN_TUGAS', 'pengumpulan_tugas', 'hasil_tugas_kbm', 'assignment_submissions']) {
      const existing = db.get<any>(dbKey) || [];
      const filtered = (Array.isArray(existing) ? existing : []).filter((r: any) => {
        const rT = String(r.TugasID || r.tugasId || '').trim();
        const rN = String(r.NISN || r.nisn || r.SiswaID || r.siswaId || '').replace(/^'+/, '').trim();
        return !(rT === tId && rN === cleanNisn);
      });
      db.set(dbKey, [record, ...filtered], { skipPush: true });
    }
  } catch {}
}

export function mergeRemoteWithLocalPenugasanResults(remoteRows: any[]): any[] {
  const remoteList = Array.isArray(remoteRows) ? [...remoteRows] : [];
  const localSources = [
    ...getRecentLocalPenugasanResults(),
    ...getOfflineSubmissionQueue().filter((q) => q.mode === 'penugasan' && q.payload).map((q) => q.payload)
  ];
  if (localSources.length === 0) return remoteList;

  const seenKeys = new Set<string>();
  remoteList.forEach((r: any) => {
    const tId = String(r.TugasID || r.tugasId || '').trim().toLowerCase();
    const nKey = String(r.NISN || r.nisn || r.SiswaID || r.siswaId || '').replace(/^'+/, '').replace(/\D/g, '').replace(/^0+/, '').trim().toLowerCase();
    if (tId && nKey) seenKeys.add(`${tId}::${nKey}`);
  });

  const merged = [...remoteList];
  localSources.forEach((loc: any) => {
    const tId = String(loc.TugasID || loc.tugasId || '').trim().toLowerCase();
    const nKey = String(loc.NISN || loc.nisn || loc.SiswaID || loc.siswaId || '').replace(/^'+/, '').replace(/\D/g, '').replace(/^0+/, '').trim().toLowerCase();
    if (tId && nKey && !seenKeys.has(`${tId}::${nKey}`)) {
      seenKeys.add(`${tId}::${nKey}`);
      merged.unshift(loc);
    }
  });
  return merged;
}

export async function gradeAllEssaysAndSummarize(params: {
  questions: PenugasanSoalItem[];
  answers: Record<string, any>;
  mapel: string;
  kelas: string;
  timeoutMs?: number;
  parallel?: boolean;
}): Promise<{
  summary: ExamEvaluationSummary;
  essayGrades: Record<string, EssayScoreOverrideItem>;
  essayScoreTotal: number | null;
  essayStatus: EssayGradingStatus;
  combinedEssayFeedback: string;
}> {
  const { questions, answers, mapel, kelas, timeoutMs = 4500, parallel = true } = params;
  const essayQuestions = questions.filter((q) => q.TIPE === 'Esai');
  const essayGrades: Record<string, EssayScoreOverrideItem> = {};
  let anyPending = false;
  let totalEssayEarned = 0;
  const feedbacks: string[] = [];

  const gradeSingleEssay = async (q: PenugasanSoalItem, idx: number) => {
    const qId = q.SOAL_ID || `Q-${idx + 1}`;
    const studentAnswer = String(answers[qId] || '').trim();
    const maxW = Number(q.BOBOT) > 0 ? Number(q.BOBOT) : 15;

    if (!studentAnswer) {
      return {
        qId,
        gradeRes: {
          score: 0,
          statusPenilaianEsai: 'TERDINILAI_AI' as EssayGradingStatus,
          feedbackAi: 'Siswa tidak mengisi jawaban esai.'
        }
      };
    }

    const gradePromise = gradeEssayWithAI({
      question: q.PERTANYAAN,
      idealAnswer: q.contohJawabanIdeal || q.CorrectAnswer || '',
      rubric: q.rubrikPenilaian || '',
      studentAnswer,
      maxWeight: maxW,
      mapel,
      kelas
    });

    const timeoutPromise = new Promise<{
      score: null;
      statusPenilaianEsai: EssayGradingStatus;
      feedbackAi: string;
    }>((resolve) =>
      setTimeout(() => {
        resolve({
          score: null,
          statusPenilaianEsai: 'MENUNGGU_PENILAIAN',
          feedbackAi: 'Jawaban esai disimpan & menunggu penilaian guru/AI.'
        });
      }, timeoutMs)
    );

    const gradeRes = await Promise.race([gradePromise, timeoutPromise]);
    return { qId, gradeRes };
  };

  const results = parallel
    ? await Promise.all(essayQuestions.map((q, i) => gradeSingleEssay(q, i)))
    : await (async () => {
        const list = [];
        for (let i = 0; i < essayQuestions.length; i++) {
          list.push(await gradeSingleEssay(essayQuestions[i], i));
        }
        return list;
      })();

  results.forEach(({ qId, gradeRes }) => {
    essayGrades[qId] = {
      score: gradeRes.score,
      status: gradeRes.statusPenilaianEsai,
      feedbackAi: gradeRes.feedbackAi
    };

    if (gradeRes.statusPenilaianEsai === 'MENUNGGU_PENILAIAN' || gradeRes.score === null) {
      anyPending = true;
    } else {
      totalEssayEarned += Number(gradeRes.score);
    }
    if (gradeRes.feedbackAi) {
      feedbacks.push(gradeRes.feedbackAi);
    }
  });

  const summary = calculateExamScore(questions, answers, null, essayGrades);
  const essayStatus: EssayGradingStatus =
    essayQuestions.length === 0
      ? 'TERDINILAI_AI'
      : anyPending
        ? 'MENUNGGU_PENILAIAN'
        : 'TERDINILAI_AI';

  return {
    summary,
    essayGrades,
    essayScoreTotal: essayQuestions.length === 0 ? 0 : anyPending ? null : Number(totalEssayEarned.toFixed(2)),
    essayStatus,
    combinedEssayFeedback: feedbacks.join(' | ')
  };
}

export async function submitPenugasanComplete(params: {
  tugasId: string;
  kodeSubTugas?: string;
  judulTugas: string;
  mapel: string;
  kelas: string;
  studentId: string;
  nisn: string;
  namaSiswa: string;
  questions: PenugasanSoalItem[];
  answers: Record<string, any>;
  startedAt?: string;
}): Promise<{
  success: boolean;
  queuedOffline?: boolean;
  summary: ExamEvaluationSummary;
  essayStatus: EssayGradingStatus;
  message: string;
}> {
  const {
    tugasId,
    kodeSubTugas,
    judulTugas,
    mapel,
    kelas,
    studentId,
    nisn,
    namaSiswa,
    questions,
    answers,
    startedAt
  } = params;

  const {
    summary,
    essayScoreTotal,
    essayStatus,
    combinedEssayFeedback
  } = await gradeAllEssaysAndSummarize({ questions, answers, mapel, kelas });

  const nowIso = new Date().toISOString();
  const cleanNisn = String(nisn || studentId || '').trim().replace(/^'+/, '');

  const submissionPayload = {
    PengumpulanID: `KUMPUL-${tugasId}-${cleanNisn}`,
    TugasID: tugasId,
    KodeSubTugas: kodeSubTugas || tugasId,
    JudulTugas: judulTugas,
    Mapel: mapel,
    SiswaID: studentId || cleanNisn,
    NISN: cleanNisn,
    NamaSiswa: namaSiswa,
    Kelas: kelas,
    SkorObjektif: summary.objectivePoints,
    SkorEsai: essayScoreTotal,
    NilaiAkhir: summary.finalScore,
    StatusPenilaianEsai: essayStatus,
    AlasanNilaiAi: combinedEssayFeedback,
    Status: essayStatus === 'MENUNGGU_PENILAIAN' ? 'MENUNGGU_PENILAIAN' : 'SELESAI',
    answers,
    AnswersJSON: JSON.stringify(answers),
    WaktuMulai: startedAt || nowIso,
    WaktuKumpul: nowIso
  };

  // Update local db + backup recent penugasan store immediately for instant PortalSiswa lock
  persistPenugasanResultLocally(submissionPayload);
  pruneCompletedDraftFromMemory([tugasId, kodeSubTugas || ''].filter(Boolean), [cleanNisn, studentId]);

  const studentDraftKey = cleanNisn || studentId || namaSiswa;

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    enqueueOfflineSubmission({
      queueId: `penugasan-${tugasId}-${cleanNisn}`,
      mode: 'penugasan',
      queuedAt: nowIso,
      payload: submissionPayload
    });
    clearLocalDraft('penugasan', tugasId, studentDraftKey);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('erp-db-updated', { detail: { key: 'hasil_tugas_kbm' } }));
    }
    return {
      success: true,
      queuedOffline: true,
      summary,
      essayStatus,
      message: 'Koneksi sedang offline. Jawaban disimpan di antrean aman dan akan terkirim otomatis saat online.'
    };
  }

  try {
    const res = await fetch('/api/penugasan/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        submission: submissionPayload,
        scriptUrl: getStoredGasUrl()
      })
    });
    const data = await res.json();
    if (res.ok && data?.success) {
      if (data.record) {
        persistPenugasanResultLocally(data.record);
      }
      clearLocalDraft('penugasan', tugasId, studentDraftKey);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('erp-db-updated', { detail: { key: 'hasil_tugas_kbm' } }));
      }
      return {
        success: true,
        queuedOffline: false,
        summary,
        essayStatus,
        message: data.message || 'Tugas berhasil dikumpulkan dan dinilai!'
      };
    }
  } catch {}

  // Enqueue offline fallback if API unreachable
  enqueueOfflineSubmission({
    queueId: `penugasan-${tugasId}-${cleanNisn}`,
    mode: 'penugasan',
    queuedAt: nowIso,
    payload: submissionPayload
  });
  clearLocalDraft('penugasan', tugasId, studentDraftKey);

  return {
    success: true,
    queuedOffline: true,
    summary,
    essayStatus,
    message: 'Koneksi ke server terputus sesaat. Jawaban aman di antrean pengiriman otomatis.'
  };
}
