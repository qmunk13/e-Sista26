import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { DATA_MASTER_SCHEMAS, SIDEBAR_MODULE_SCHEMAS } from '../data/schemas';
import { INITIAL_CONFIG } from '../data/seedData';
import { auth, googleAuthProvider } from '../lib/firebase';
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
} from '../types/index';
import { gradeExamResponse } from '../utils/scoring';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export interface SyncStatusState {
  gasWebAppUrl: string;
  autoSyncOnWrite: boolean;
  lastSyncAt: string;
  lastSyncDirection: string;
  lastSyncSummary: string;
  hasEnvToken: boolean;
}

interface WorkspaceState {
  config: AppConfig;
  users: UserAccount[];
  exams: Exam[];
  questions: Question[];
  responses: ExamResponse[];
  images: ImageAsset[];
  logs: ActivityLog[];
  masterData: Record<DataMasterKey, GenericRecord[]>;
  sidebarModules: Record<SidebarModuleKey, GenericRecord[]>;
}

const EMPTY_STATE: WorkspaceState = {
  config: INITIAL_CONFIG,
  users: [],
  exams: [],
  questions: [],
  responses: [],
  images: [],
  logs: [],
  masterData: Object.fromEntries(
    (Object.keys(DATA_MASTER_SCHEMAS) as DataMasterKey[]).map(k => [k, []])
  ) as unknown as Record<DataMasterKey, GenericRecord[]>,
  sidebarModules: Object.fromEntries(
    (Object.keys(SIDEBAR_MODULE_SCHEMAS) as SidebarModuleKey[]).map(k => [k, []])
  ) as unknown as Record<SidebarModuleKey, GenericRecord[]>
};

export interface LoginPayload {
  userId: string;
  password: string;
  pin?: string;
}

export interface LoginResult {
  success: boolean;
  message?: string;
}

interface AppContextValue extends WorkspaceState {
  authReady: boolean;
  isLoadingData: boolean;
  currentUser: UserAccount | null;
  activeStudentExam: Exam | null;
  activeStudentResponse: ExamResponse | null;
  syncStatus: SyncStatusState | null;
  toasts: ToastMessage[];
  notify: (message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  loginWithGoogle: () => Promise<LoginResult>;
  loginStudentCbt: (payload: LoginPayload) => Promise<LoginResult>;
  logout: () => Promise<void>;
  resetDemoDatabase: () => Promise<void>;
  updateConfig: (cfg: AppConfig) => Promise<void>;
  // Helpers
  getStudentPhoto: (studentId?: string, nisn?: string, studentName?: string) => string;
  getAllClasses: () => string[];
  getAllSubjects: () => string[];
  getTeacherAssignments: (user: UserAccount | null) => { subjects: string[]; classes: string[] } | null;
  // Users
  saveUser: (user: UserAccount) => void;
  deleteUser: (userId: string) => void;
  toggleUserStatus: (userId: string) => void;
  importUsers: (rows: UserAccount[]) => number;
  // Exams
  saveExam: (exam: Exam) => void;
  deleteExam: (examId: string) => void;
  toggleExamStatus: (examId: string) => void;
  // Questions
  saveQuestion: (q: Question) => void;
  deleteQuestion: (qId: string) => void;
  deleteBulkQuestions: (qIds: string[]) => void;
  importQuestions: (questions: Question[]) => number;
  copyQuestionsToExam: (sourceExamId: string, targetExamId: string, qIds: string[]) => number;
  // Responses & Grading & Monitor
  submitStudentExam: (
    examId: string,
    studentId: string,
    answers: Record<string, unknown>,
    startTime: string,
    status?: ExamResponse['status'],
    violationCount?: number
  ) => ExamResponse;
  saveProgressAnswers: (
    examId: string,
    studentId: string,
    answers: Record<string, unknown>,
    startTime: string,
    violationCount: number
  ) => void;
  saveEssayGrades: (responseId: string, perQuestionScores: Record<string, number>, totalEssayScore: number) => void;
  unlockResponse: (responseId: string) => void;
  resetResponse: (responseId: string) => void;
  bulkUnlockResponses: (responseIds: string[]) => void;
  bulkResetResponses: (responseIds: string[]) => void;
  // Images
  addImageAsset: (asset: Omit<ImageAsset, 'id' | 'date'>) => void;
  deleteImageAsset: (id: string) => void;
  // Generic Data Master & Sidebar Modules CRUD
  saveModuleRecord: (key: DataMasterKey | SidebarModuleKey, record: GenericRecord, originalId?: string) => void;
  deleteModuleRecord: (key: DataMasterKey | SidebarModuleKey, idVal: string) => void;
  importModuleRecords: (key: DataMasterKey | SidebarModuleKey, rows: GenericRecord[]) => number;
  importMultiSheetBundle: (
    sheets: Array<{ key: string; rows: GenericRecord[] }>,
    syncSiswaToUsers: boolean
  ) => { totalRows: number; sheetsCount: number; syncedUsers: number };
  // 2-Way GAS Sync
  loadSyncSettings: () => Promise<void>;
  saveSyncSettings: (gasWebAppUrl: string, autoSyncOnWrite: boolean) => Promise<void>;
  pushSyncToGas: () => Promise<void>;
  pullSyncFromGas: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<WorkspaceState>(EMPTY_STATE);
  const [authReady, setAuthReady] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [activeStudentExam, setActiveStudentExam] = useState<Exam | null>(null);
  const [activeStudentResponse, setActiveStudentResponse] = useState<ExamResponse | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatusState | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Store Bearer tokens strictly in React memory (never localStorage)
  const firebaseTokenRef = useRef<string | null>(null);
  const studentTokenRef = useRef<string | null>(null);

  const notify = useCallback((message: string, type: ToastMessage['type'] = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts(prev => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const getStaffToken = useCallback(async (): Promise<string | null> => {
    if (auth.currentUser) {
      const fresh = await auth.currentUser.getIdToken();
      firebaseTokenRef.current = fresh;
      return fresh;
    }
    return firebaseTokenRef.current;
  }, []);

  const apiStaffFetch = useCallback(
    async <T = unknown>(url: string, options: RequestInit = {}): Promise<T> => {
      const token = await getStaffToken();
      if (!token) {
        throw new Error('Sesi login telah berakhir. Silakan masuk kembali.');
      }
      const res = await fetch(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          ...(options.headers || {})
        }
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error((json as { error?: string; message?: string }).error || 'Permintaan gagal diproses.');
      }
      return json as T;
    },
    [getStaffToken]
  );

  // Load public portal branding before auth
  useEffect(() => {
    fetch('/api/public/config')
      .then(r => r.json())
      .then(data => {
        if (data?.config) {
          setState(prev => ({ ...prev, config: data.config }));
        }
      })
      .catch(() => {
        // Fallback to initial branding
      });
  }, []);

  // Listen to Firebase Auth state for Admin & Guru
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async fbUser => {
      if (!fbUser) {
        firebaseTokenRef.current = null;
        if (!studentTokenRef.current) {
          setCurrentUser(null);
        }
        setAuthReady(true);
        return;
      }

      setIsLoadingData(true);
      try {
        const idToken = await fbUser.getIdToken();
        firebaseTokenRef.current = idToken;
        studentTokenRef.current = null;

        const data = await fetch('/api/state', {
          headers: { Authorization: `Bearer ${idToken}` }
        }).then(async r => {
          const j = await r.json();
          if (!r.ok) throw new Error(j.error || 'Gagal memuat data.');
          return j as {
            authUser: { uid: string; email: string; displayName: string; role: 'Admin' | 'Guru' };
            state: WorkspaceState;
          };
        });

        setState(data.state);
        setCurrentUser({
          id: data.authUser.uid,
          username: data.authUser.displayName || data.authUser.email,
          password: '',
          role: data.authUser.role,
          class: data.authUser.role === 'Admin' ? '-' : '',
          isActive: true,
          photoUrl: fbUser.photoURL || undefined
        });
        setActiveStudentExam(null);
        setActiveStudentResponse(null);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Gagal terhubung ke server.', 'error');
      } finally {
        setIsLoadingData(false);
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, [notify]);

  const loginWithGoogle = async (): Promise<LoginResult> => {
    try {
      await signInWithPopup(auth, googleAuthProvider);
      return { success: true };
    } catch (err) {
      return {
        success: false,
        message: err instanceof Error ? err.message : 'Gagal masuk dengan akun Google.'
      };
    }
  };

  const loginStudentCbt = async ({ userId, password, pin }: LoginPayload): Promise<LoginResult> => {
    try {
      const res = await fetch('/api/cbt/student-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, password, pin })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        return { success: false, message: json.message || 'Gagal masuk ke sesi ujian.' };
      }

      studentTokenRef.current = json.studentToken;
      setState(prev => ({
        ...prev,
        config: json.config || prev.config,
        exams: json.exam ? [json.exam] : prev.exams,
        questions: json.questions || prev.questions
      }));
      setCurrentUser(json.user);
      setActiveStudentExam(json.exam);
      setActiveStudentResponse(json.existingResponse || null);
      return { success: true };
    } catch {
      return { success: false, message: 'Tidak dapat terhubung ke server ujian.' };
    }
  };

  const logout = async () => {
    studentTokenRef.current = null;
    firebaseTokenRef.current = null;
    setActiveStudentExam(null);
    setActiveStudentResponse(null);
    setCurrentUser(null);
    setSyncStatus(null);
    setState(prev => ({ ...EMPTY_STATE, config: prev.config }));
    if (auth.currentUser) {
      await signOut(auth);
    }
  };

  const resetDemoDatabase = async () => {
    try {
      const res = await apiStaffFetch<{ success: boolean; state: WorkspaceState }>('/api/reset-demo', {
        method: 'POST'
      });
      setState(res.state);
      notify('Database berhasil direset ke data demo awal.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal reset database.', 'error');
    }
  };

  const updateConfig = async (cfg: AppConfig) => {
    setState(prev => ({ ...prev, config: cfg }));
    try {
      await apiStaffFetch('/api/config', { method: 'PUT', body: JSON.stringify(cfg) });
      notify('Konfigurasi aplikasi berhasil disimpan ke database.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi.', 'error');
    }
  };

  const getStudentPhoto = (studentId?: string, nisn?: string, studentName?: string): string => {
    const users = state.users;
    const siswaMaster = state.masterData.SISWA || [];

    if (studentId) {
      const u = users.find(x => x.id.toLowerCase() === studentId.toLowerCase());
      if (u?.photoUrl) return u.photoUrl;
    }
    if (nisn) {
      const u = users.find(x => x.nisn && x.nisn === nisn);
      if (u?.photoUrl) return u.photoUrl;
      const m = siswaMaster.find(s => String(s.NISN || '') === nisn || String(s.NoPDKT || '') === nisn);
      if (m?.PasFoto) return String(m.PasFoto);
    }
    if (studentName) {
      const norm = studentName.trim().toLowerCase();
      const u = users.find(x => x.username.trim().toLowerCase() === norm);
      if (u?.photoUrl) return u.photoUrl;
      const m = siswaMaster.find(s => String(s.NamaLengkap || '').trim().toLowerCase() === norm);
      if (m?.PasFoto) return String(m.PasFoto);
    }
    return '';
  };

  const getAllClasses = (): string[] => {
    const set = new Set<string>();
    (state.masterData.KELAS || []).forEach(k => {
      const name = String(k.NamaKelas || '').trim();
      if (name) set.add(name);
    });
    state.users.forEach(u => {
      if (u.role === 'Siswa' && u.class && u.class !== '-') {
        set.add(u.class.trim());
      }
    });
    state.exams.forEach(e => {
      e.class.split(',').forEach(c => {
        const clean = c.trim();
        if (clean) set.add(clean);
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  };

  const getAllSubjects = (): string[] => {
    const set = new Set<string>();
    (state.masterData['MATA PELAJARAN'] || []).forEach(m => {
      const name = String(m.NamaMapel || '').trim();
      if (name) set.add(name);
    });
    state.exams.forEach(e => {
      if (e.subject.trim()) set.add(e.subject.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  };

  const getTeacherAssignments = (user: UserAccount | null) => {
    if (!user || user.role !== 'Guru' || !user.class || user.class === '-') return null;
    const subjects = new Set<string>();
    const classes = new Set<string>();
    user.class
      .split(',')
      .map(s => s.trim())
      .filter(Boolean)
      .forEach(item => {
        const parts = item.split(':');
        if (parts[0]) subjects.add(parts[0].trim());
        if (parts[1]) classes.add(parts[1].trim());
      });
    if (subjects.size === 0 && classes.size === 0) return null;
    return { subjects: Array.from(subjects), classes: Array.from(classes) };
  };

  const saveUser = (user: UserAccount) => {
    setState(prev => {
      const exists = prev.users.some(u => u.id === user.id);
      return {
        ...prev,
        users: exists ? prev.users.map(u => (u.id === user.id ? user : u)) : [user, ...prev.users]
      };
    });
    void apiStaffFetch('/api/users', { method: 'POST', body: JSON.stringify(user) })
      .then(() => notify(`Data pengguna ${user.username} tersimpan.`))
      .catch(err => notify(err.message, 'error'));
  };

  const deleteUser = (userId: string) => {
    setState(prev => ({ ...prev, users: prev.users.filter(u => u.id !== userId) }));
    void apiStaffFetch(`/api/users/${encodeURIComponent(userId)}`, { method: 'DELETE' })
      .then(() => notify('Pengguna berhasil dihapus.', 'info'))
      .catch(err => notify(err.message, 'error'));
  };

  const toggleUserStatus = (userId: string) => {
    setState(prev => ({
      ...prev,
      users: prev.users.map(u => (u.id === userId ? { ...u, isActive: !u.isActive } : u))
    }));
    void apiStaffFetch(`/api/users/${encodeURIComponent(userId)}/toggle`, { method: 'PATCH' }).catch(
      err => notify(err.message, 'error')
    );
  };

  const importUsers = (rows: UserAccount[]): number => {
    let added = 0;
    setState(prev => {
      const next = [...prev.users];
      rows.forEach(r => {
        if (!r.id) return;
        const idx = next.findIndex(u => u.id === r.id);
        if (idx >= 0) next[idx] = { ...next[idx], ...r };
        else {
          next.unshift(r);
          added++;
        }
      });
      return { ...prev, users: next };
    });
    void apiStaffFetch('/api/users/import', { method: 'POST', body: JSON.stringify({ rows }) })
      .then(() => notify(`Import berhasil: ${rows.length} akun disimpan ke database.`))
      .catch(err => notify(err.message, 'error'));
    return added;
  };

  const saveExam = (exam: Exam) => {
    setState(prev => {
      const exists = prev.exams.some(e => e.id === exam.id);
      return {
        ...prev,
        exams: exists ? prev.exams.map(e => (e.id === exam.id ? exam : e)) : [exam, ...prev.exams]
      };
    });
    void apiStaffFetch('/api/exams', { method: 'POST', body: JSON.stringify(exam) })
      .then(() => notify(`Jadwal ujian ${exam.subject} berhasil disimpan.`))
      .catch(err => notify(err.message, 'error'));
  };

  const deleteExam = (examId: string) => {
    setState(prev => ({
      ...prev,
      exams: prev.exams.filter(e => e.id !== examId),
      questions: prev.questions.filter(q => q.examId !== examId)
    }));
    void apiStaffFetch(`/api/exams/${encodeURIComponent(examId)}`, { method: 'DELETE' })
      .then(() => notify('Jadwal ujian dan soal terkait telah dihapus.', 'info'))
      .catch(err => notify(err.message, 'error'));
  };

  const toggleExamStatus = (examId: string) => {
    setState(prev => ({
      ...prev,
      exams: prev.exams.map(e =>
        e.id === examId ? { ...e, status: e.status === 'Aktif' ? 'Non-Aktif' : 'Aktif' } : e
      )
    }));
    void apiStaffFetch(`/api/exams/${encodeURIComponent(examId)}/toggle`, { method: 'PATCH' }).catch(
      err => notify(err.message, 'error')
    );
  };

  const saveQuestion = (q: Question) => {
    setState(prev => {
      const exists = prev.questions.some(item => item.id === q.id);
      return {
        ...prev,
        questions: exists
          ? prev.questions.map(item => (item.id === q.id ? q : item))
          : [...prev.questions, q]
      };
    });
    void apiStaffFetch('/api/questions', { method: 'POST', body: JSON.stringify(q) })
      .then(() => notify('Soal berhasil disimpan ke Bank Soal.'))
      .catch(err => notify(err.message, 'error'));
  };

  const deleteQuestion = (qId: string) => {
    setState(prev => ({ ...prev, questions: prev.questions.filter(q => q.id !== qId) }));
    void apiStaffFetch(`/api/questions/${encodeURIComponent(qId)}`, { method: 'DELETE' })
      .then(() => notify('Soal berhasil dihapus.', 'info'))
      .catch(err => notify(err.message, 'error'));
  };

  const deleteBulkQuestions = (qIds: string[]) => {
    const idSet = new Set(qIds);
    setState(prev => ({ ...prev, questions: prev.questions.filter(q => !idSet.has(q.id)) }));
    void apiStaffFetch('/api/questions/bulk-delete', {
      method: 'POST',
      body: JSON.stringify({ ids: qIds })
    })
      .then(() => notify(`${qIds.length} soal terpilih berhasil dihapus.`, 'info'))
      .catch(err => notify(err.message, 'error'));
  };

  const importQuestions = (questions: Question[]): number => {
    setState(prev => ({ ...prev, questions: [...prev.questions, ...questions] }));
    void apiStaffFetch('/api/questions/import', {
      method: 'POST',
      body: JSON.stringify({ questions })
    })
      .then(() => notify(`${questions.length} soal berhasil diimport ke database.`))
      .catch(err => notify(err.message, 'error'));
    return questions.length;
  };

  const copyQuestionsToExam = (sourceExamId: string, targetExamId: string, qIds: string[]): number => {
    const idSet = new Set(qIds);
    const cloned: Question[] = state.questions
      .filter(q => q.examId === sourceExamId && (idSet.size === 0 || idSet.has(q.id)))
      .map((q, idx) => ({
        ...q,
        id: `Q-CPY-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        examId: targetExamId
      }));
    setState(prev => ({ ...prev, questions: [...prev.questions, ...cloned] }));
    void apiStaffFetch('/api/questions/copy', {
      method: 'POST',
      body: JSON.stringify({ sourceExamId, targetExamId, qIds })
    })
      .then(() => notify(`${cloned.length} soal berhasil disalin ke ujian tujuan.`))
      .catch(err => notify(err.message, 'error'));
    return cloned.length;
  };

  const saveProgressAnswers = (
    examId: string,
    studentId: string,
    answers: Record<string, unknown>,
    startTime: string,
    violationCount: number
  ) => {
    setState(prev => {
      const idx = prev.responses.findIndex(r => r.examId === examId && r.studentId === studentId);
      const updated: ExamResponse =
        idx >= 0
          ? { ...prev.responses[idx], answers, violationCount }
          : {
              responseId: `RES-${Date.now()}`,
              studentId,
              examId,
              answers,
              score: 0,
              startTime,
              submitTime: '',
              status: 'In Progress',
              violationCount
            };
      const next = [...prev.responses];
      if (idx >= 0) next[idx] = updated;
      else next.push(updated);
      return { ...prev, responses: next };
    });

    const tok = studentTokenRef.current;
    if (tok) {
      void fetch('/api/cbt/progress', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tok}`
        },
        body: JSON.stringify({ answers, startTime, violationCount })
      });
    }
  };

  const submitStudentExam = (
    examId: string,
    studentId: string,
    answers: Record<string, unknown>,
    startTime: string,
    status: ExamResponse['status'] = 'Completed',
    violationCount = 0
  ): ExamResponse => {
    const examQuestions = state.questions.filter(q => q.examId === examId);
    const graded = gradeExamResponse(answers, examQuestions);
    const nowStr = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const existing = state.responses.find(r => r.examId === examId && r.studentId === studentId);
    const finalResp: ExamResponse = {
      responseId: existing?.responseId || `RES-${Date.now()}`,
      studentId,
      examId,
      answers,
      score: graded.finalScore,
      startTime: existing?.startTime || startTime,
      submitTime: status === 'Completed' ? nowStr : '',
      status,
      violationCount,
      violDetail: status === 'Curang' ? 'Pelanggaran fokus jendela ujian' : existing?.violDetail
    };

    setState(prev => {
      const idx = prev.responses.findIndex(r => r.responseId === finalResp.responseId);
      const next = [...prev.responses];
      if (idx >= 0) next[idx] = finalResp;
      else next.push(finalResp);
      return { ...prev, responses: next };
    });
    setActiveStudentResponse(finalResp);

    const tok = studentTokenRef.current;
    if (tok) {
      void fetch('/api/cbt/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tok}`
        },
        body: JSON.stringify({ answers, startTime, status, violationCount })
      })
        .then(r => r.json())
        .then(d => {
          if (d?.response) {
            setActiveStudentResponse(d.response);
          }
        });
    }

    return finalResp;
  };

  const saveEssayGrades = (
    responseId: string,
    perQuestionScores: Record<string, number>,
    totalEssayScore: number
  ) => {
    setState(prev => {
      const target = prev.responses.find(r => r.responseId === responseId);
      if (!target) return prev;
      const examQuestions = prev.questions.filter(q => q.examId === target.examId);
      const nextAnswers: Record<string, unknown> = {
        ...target.answers,
        _essay_scores: perQuestionScores,
        _manual_essay_score: totalEssayScore
      };
      const graded = gradeExamResponse(nextAnswers, examQuestions);
      return {
        ...prev,
        responses: prev.responses.map(r =>
          r.responseId === responseId
            ? { ...r, answers: nextAnswers, score: graded.finalScore }
            : r
        )
      };
    });
    void apiStaffFetch(`/api/responses/${encodeURIComponent(responseId)}/essay-grades`, {
      method: 'POST',
      body: JSON.stringify({ perQuestionScores, totalEssayScore })
    })
      .then(() => notify('Nilai koreksi esai disimpan dan nilai total otomatis dihitung ulang.'))
      .catch(err => notify(err.message, 'error'));
  };

  const unlockResponse = (responseId: string) => {
    setState(prev => ({
      ...prev,
      responses: prev.responses.map(r =>
        r.responseId === responseId
          ? { ...r, status: 'In Progress', violationCount: 0, violDetail: '' }
          : r
      )
    }));
    void apiStaffFetch('/api/responses/unlock', {
      method: 'POST',
      body: JSON.stringify({ ids: [responseId] })
    })
      .then(() => notify('Sesi siswa berhasil dibuka kunci (Unlock).'))
      .catch(err => notify(err.message, 'error'));
  };

  const resetResponse = (responseId: string) => {
    setState(prev => ({
      ...prev,
      responses: prev.responses.filter(r => r.responseId !== responseId)
    }));
    void apiStaffFetch('/api/responses/reset', {
      method: 'POST',
      body: JSON.stringify({ ids: [responseId] })
    })
      .then(() => notify('Data ujian siswa berhasil di-reset.', 'info'))
      .catch(err => notify(err.message, 'error'));
  };

  const bulkUnlockResponses = (responseIds: string[]) => {
    const idSet = new Set(responseIds);
    setState(prev => ({
      ...prev,
      responses: prev.responses.map(r =>
        idSet.has(r.responseId) ? { ...r, status: 'In Progress', violationCount: 0, violDetail: '' } : r
      )
    }));
    void apiStaffFetch('/api/responses/unlock', {
      method: 'POST',
      body: JSON.stringify({ ids: responseIds })
    })
      .then(() => notify(`${responseIds.length} peserta berhasil di-unlock.`))
      .catch(err => notify(err.message, 'error'));
  };

  const bulkResetResponses = (responseIds: string[]) => {
    const idSet = new Set(responseIds);
    setState(prev => ({
      ...prev,
      responses: prev.responses.filter(r => !idSet.has(r.responseId))
    }));
    void apiStaffFetch('/api/responses/reset', {
      method: 'POST',
      body: JSON.stringify({ ids: responseIds })
    })
      .then(() => notify(`${responseIds.length} data pengerjaan siswa berhasil di-reset.`, 'info'))
      .catch(err => notify(err.message, 'error'));
  };

  const addImageAsset = (asset: Omit<ImageAsset, 'id' | 'date'>) => {
    const newImg: ImageAsset = {
      ...asset,
      id: `IMG-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10)
    };
    setState(prev => ({ ...prev, images: [newImg, ...prev.images] }));
    void apiStaffFetch('/api/images', { method: 'POST', body: JSON.stringify(newImg) })
      .then(() => notify(`Gambar ${asset.name} ditambahkan ke folder aset.`))
      .catch(err => notify(err.message, 'error'));
  };

  const deleteImageAsset = (id: string) => {
    setState(prev => ({ ...prev, images: prev.images.filter(i => i.id !== id) }));
    void apiStaffFetch(`/api/images/${encodeURIComponent(id)}`, { method: 'DELETE' })
      .then(() => notify('Aset gambar dihapus.', 'info'))
      .catch(err => notify(err.message, 'error'));
  };

  const saveModuleRecord = (
    key: DataMasterKey | SidebarModuleKey,
    record: GenericRecord,
    originalId?: string
  ) => {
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

    setState(prev => {
      if (isMaster) {
        const mKey = key as DataMasterKey;
        const list = prev.masterData[mKey] || [];
        const matchKey = originalId || recordId;
        const exists = list.some(item => String(item[idCol]) === matchKey);
        const nextList = exists
          ? list.map(item => (String(item[idCol]) === matchKey ? enriched : item))
          : [enriched, ...list];
        return { ...prev, masterData: { ...prev.masterData, [mKey]: nextList } };
      } else {
        const sKey = key as SidebarModuleKey;
        const list = prev.sidebarModules[sKey] || [];
        const matchKey = originalId || recordId;
        const exists = list.some(item => String(item[idCol]) === matchKey);
        const nextList = exists
          ? list.map(item => (String(item[idCol]) === matchKey ? enriched : item))
          : [enriched, ...list];
        return { ...prev, sidebarModules: { ...prev.sidebarModules, [sKey]: nextList } };
      }
    });

    void apiStaffFetch(`/api/modules/${encodeURIComponent(key)}`, {
      method: 'POST',
      body: JSON.stringify({ record: enriched, originalId })
    })
      .then(() => notify(`Data ${schema.title} berhasil disimpan.`))
      .catch(err => notify(err.message, 'error'));
  };

  const deleteModuleRecord = (key: DataMasterKey | SidebarModuleKey, idVal: string) => {
    const isMaster = key in DATA_MASTER_SCHEMAS;
    const schema = isMaster
      ? DATA_MASTER_SCHEMAS[key as DataMasterKey]
      : SIDEBAR_MODULE_SCHEMAS[key as SidebarModuleKey];
    const idCol = schema.idColumn;

    setState(prev => {
      if (isMaster) {
        const mKey = key as DataMasterKey;
        return {
          ...prev,
          masterData: {
            ...prev.masterData,
            [mKey]: (prev.masterData[mKey] || []).filter(item => String(item[idCol]) !== idVal)
          }
        };
      }
      const sKey = key as SidebarModuleKey;
      return {
        ...prev,
        sidebarModules: {
          ...prev.sidebarModules,
          [sKey]: (prev.sidebarModules[sKey] || []).filter(item => String(item[idCol]) !== idVal)
        }
      };
    });

    void apiStaffFetch(`/api/modules/${encodeURIComponent(key)}/${encodeURIComponent(idVal)}`, {
      method: 'DELETE'
    })
      .then(() => notify('Data berhasil dihapus.', 'info'))
      .catch(err => notify(err.message, 'error'));
  };

  const importModuleRecords = (key: DataMasterKey | SidebarModuleKey, rows: GenericRecord[]): number => {
    const isMaster = key in DATA_MASTER_SCHEMAS;
    const schema = isMaster
      ? DATA_MASTER_SCHEMAS[key as DataMasterKey]
      : SIDEBAR_MODULE_SCHEMAS[key as SidebarModuleKey];
    const idCol = schema.idColumn;
    const today = new Date().toISOString().slice(0, 10);
    let count = 0;

    setState(prev => {
      const currentList = isMaster
        ? [...(prev.masterData[key as DataMasterKey] || [])]
        : [...(prev.sidebarModules[key as SidebarModuleKey] || [])];

      rows.forEach((raw, idx) => {
        const idVal = String(raw[idCol] || '').trim() || `${key.slice(0, 3)}-IMP-${Date.now()}-${idx}`;
        const rec: GenericRecord = {
          ...raw,
          [idCol]: idVal,
          ...(schema.columns.includes('CreatedAt') && !raw.CreatedAt ? { CreatedAt: today } : {}),
          ...(schema.columns.includes('UpdatedAt') ? { UpdatedAt: today } : {})
        };
        const existIdx = currentList.findIndex(x => String(x[idCol]) === idVal);
        if (existIdx >= 0) currentList[existIdx] = { ...currentList[existIdx], ...rec };
        else currentList.unshift(rec);
        count++;
      });

      if (isMaster) {
        return { ...prev, masterData: { ...prev.masterData, [key as DataMasterKey]: currentList } };
      }
      return {
        ...prev,
        sidebarModules: { ...prev.sidebarModules, [key as SidebarModuleKey]: currentList }
      };
    });

    void apiStaffFetch(`/api/modules/${encodeURIComponent(key)}/import`, {
      method: 'POST',
      body: JSON.stringify({ rows })
    })
      .then(() => notify(`${rows.length} baris berhasil diimport ke ${schema.title}.`))
      .catch(err => notify(err.message, 'error'));

    return count;
  };

  const importMultiSheetBundle = (
    sheets: Array<{ key: string; rows: GenericRecord[] }>,
    syncSiswaToUsers: boolean
  ) => {
    const today = new Date().toISOString().slice(0, 10);
    let totalRows = 0;
    let syncedUsers = 0;

    setState(prev => {
      const nextMaster = { ...prev.masterData };
      const nextSidebar = { ...prev.sidebarModules };
      const nextUsers = [...prev.users];

      sheets.forEach(({ key, rows }) => {
        if (key === 'Users') {
          rows.forEach(r => {
            const uid = String(r.UserID || r.id || '').trim();
            const uname = String(r.Nama || r.username || '').trim();
            if (!uid || !uname) return;
            const uObj: UserAccount = {
              id: uid,
              username: uname,
              password: String(r.Password || '123'),
              role: (['Admin', 'Guru', 'Siswa'].includes(String(r.Role))
                ? String(r.Role)
                : 'Siswa') as UserAccount['role'],
              class: String(r.Kelas || r.Class || 'Kelas 4'),
              nisn: String(r.NISN || ''),
              photoUrl: String(r.PhotoUrl || ''),
              isActive: String(r.Status || '').toLowerCase() !== 'non-aktif'
            };
            const idx = nextUsers.findIndex(u => u.id === uid);
            if (idx >= 0) nextUsers[idx] = { ...nextUsers[idx], ...uObj };
            else nextUsers.unshift(uObj);
            totalRows++;
          });
          return;
        }

        const isMaster = key in DATA_MASTER_SCHEMAS;
        const isSidebar = key in SIDEBAR_MODULE_SCHEMAS;
        if (!isMaster && !isSidebar) return;

        const schema = isMaster
          ? DATA_MASTER_SCHEMAS[key as DataMasterKey]
          : SIDEBAR_MODULE_SCHEMAS[key as SidebarModuleKey];
        const idCol = schema.idColumn;
        const currentList = isMaster
          ? [...(nextMaster[key as DataMasterKey] || [])]
          : [...(nextSidebar[key as SidebarModuleKey] || [])];

        rows.forEach((raw, idx) => {
          const idVal =
            String(raw[idCol] || '').trim() || `${key.slice(0, 3)}-BLK-${Date.now()}-${idx}`;
          const rec: GenericRecord = {
            ...raw,
            [idCol]: idVal,
            ...(schema.columns.includes('CreatedAt') && !raw.CreatedAt ? { CreatedAt: today } : {}),
            ...(schema.columns.includes('UpdatedAt') ? { UpdatedAt: today } : {})
          };
          const existIdx = currentList.findIndex(x => String(x[idCol]) === idVal);
          if (existIdx >= 0) currentList[existIdx] = { ...currentList[existIdx], ...rec };
          else currentList.unshift(rec);
          totalRows++;
        });

        if (isMaster) nextMaster[key as DataMasterKey] = currentList;
        else nextSidebar[key as SidebarModuleKey] = currentList;

        if (key === 'SISWA' && syncSiswaToUsers) {
          rows.forEach((s, idx) => {
            const nama = String(s.NamaLengkap || '').trim();
            const nisn = String(s.NISN || '').trim();
            const noPdkt = String(s.NoPDKT || '').trim();
            const uid = nisn || noPdkt || `SIS-IMP-${idx + 1}`;
            if (!nama) return;
            const cls = String(s.KelasSaatIni || 'Kelas 4').trim();
            const foto = String(s.PasFoto || '').trim();
            const existIdx = nextUsers.findIndex(u => u.id === uid || (nisn && u.nisn === nisn));
            if (existIdx >= 0) {
              nextUsers[existIdx] = {
                ...nextUsers[existIdx],
                username: nama,
                class: cls,
                nisn: nisn || nextUsers[existIdx].nisn,
                photoUrl: foto || nextUsers[existIdx].photoUrl
              };
            } else {
              nextUsers.push({
                id: uid,
                username: nama,
                password: '123',
                role: 'Siswa',
                class: cls,
                nisn,
                photoUrl: foto,
                isActive: String(s.Status || '').toLowerCase() !== 'non-aktif'
              });
            }
            syncedUsers++;
          });
        }
      });

      return { ...prev, masterData: nextMaster, sidebarModules: nextSidebar, users: nextUsers };
    });

    void apiStaffFetch<{ state?: WorkspaceState }>('/api/modules/bulk-import', {
      method: 'POST',
      body: JSON.stringify({ sheets, syncSiswaToUsers })
    })
      .then(res => {
        if (res.state) setState(res.state);
        notify(
          `Import massal tersimpan: ${totalRows} baris dari ${sheets.length} sheet${
            syncedUsers > 0 ? ` (+${syncedUsers} akun siswa disinkronkan)` : ''
          }.`
        );
      })
      .catch(err => notify(err.message, 'error'));

    return { totalRows, sheetsCount: sheets.length, syncedUsers };
  };

  const loadSyncSettings = useCallback(async () => {
    try {
      const res = await apiStaffFetch<{ settings: SyncStatusState }>('/api/sync/settings');
      setSyncStatus(res.settings);
    } catch {
      // ignore if non-admin
    }
  }, [apiStaffFetch]);

  const saveSyncSettings = async (gasWebAppUrl: string, autoSyncOnWrite: boolean) => {
    try {
      const res = await apiStaffFetch<{ settings: SyncStatusState }>('/api/sync/settings', {
        method: 'PUT',
        body: JSON.stringify({ gasWebAppUrl, autoSyncOnWrite })
      });
      setSyncStatus(res.settings);
      notify('Pengaturan sinkronisasi Google Apps Script disimpan.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan sync.', 'error');
    }
  };

  const pushSyncToGas = async () => {
    try {
      const res = await apiStaffFetch<{ summary: string; settings: SyncStatusState }>('/api/sync/push', {
        method: 'POST'
      });
      setSyncStatus(res.settings);
      notify(`Sinkronisasi ke GAS berhasil: ${res.summary}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal sinkronisasi ke GAS.', 'error');
    }
  };

  const pullSyncFromGas = async () => {
    try {
      const res = await apiStaffFetch<{
        summary: string;
        settings: SyncStatusState;
        state: WorkspaceState;
      }>('/api/sync/pull', {
        method: 'POST'
      });
      if (res.state) setState(res.state);
      setSyncStatus(res.settings);
      notify(`Tarik data dari GAS berhasil: ${res.summary}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal tarik data dari GAS.', 'error');
    }
  };

  const value = useMemo<AppContextValue>(
    () => ({
      ...state,
      authReady,
      isLoadingData,
      currentUser,
      activeStudentExam,
      activeStudentResponse,
      syncStatus,
      toasts,
      notify,
      dismissToast,
      loginWithGoogle,
      loginStudentCbt,
      logout,
      resetDemoDatabase,
      updateConfig,
      getStudentPhoto,
      getAllClasses,
      getAllSubjects,
      getTeacherAssignments,
      saveUser,
      deleteUser,
      toggleUserStatus,
      importUsers,
      saveExam,
      deleteExam,
      toggleExamStatus,
      saveQuestion,
      deleteQuestion,
      deleteBulkQuestions,
      importQuestions,
      copyQuestionsToExam,
      submitStudentExam,
      saveProgressAnswers,
      saveEssayGrades,
      unlockResponse,
      resetResponse,
      bulkUnlockResponses,
      bulkResetResponses,
      addImageAsset,
      deleteImageAsset,
      saveModuleRecord,
      deleteModuleRecord,
      importModuleRecords,
      importMultiSheetBundle,
      loadSyncSettings,
      saveSyncSettings,
      pushSyncToGas,
      pullSyncFromGas
    }),
    [
      state,
      authReady,
      isLoadingData,
      currentUser,
      activeStudentExam,
      activeStudentResponse,
      syncStatus,
      toasts,
      notify,
      dismissToast,
      loadSyncSettings
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useAppStore(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppStore must be used inside AppProvider');
  return ctx;
}
