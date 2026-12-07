import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  Flag,
  LayoutGrid,
  Maximize2,
  ShieldAlert,
  ZoomIn,
} from 'lucide-react';
import type { AnswerMap, Exam, JodohPair, SafeUser, SanitizedQuestion } from '../../types/sistaku.ts';
import { ApiError, apiRequest } from './api.ts';
import { ConfirmModal, Modal, RichContent } from './SharedUI.tsx';

interface StartSessionResponse {
  success: boolean;
  exam: Exam;
  questions: SanitizedQuestion[];
  savedAnswers: AnswerMap;
  violationCount: number;
  remainingSeconds: number;
  responseId: string;
}

export const ExamRunnerView: React.FC<{
  user: SafeUser;
  initialExam: Exam;
  onFinish: (result: { responseId: string; showExamResult: boolean; lockedOut?: boolean; message?: string }) => void;
  onLogout: () => void;
}> = ({ user, initialExam, onFinish, onLogout }) => {
  const [phase, setPhase] = useState<'loading' | 'briefing' | 'running' | 'locked' | 'error'>('loading');
  const [errorText, setErrorText] = useState('');
  const [exam, setExam] = useState<Exam>(initialExam);
  const [questions, setQuestions] = useState<SanitizedQuestion[]>([]);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSec, setRemainingSec] = useState((initialExam.duration || 60) * 60);
  const [violations, setViolations] = useState(0);
  const [violationAlert, setViolationAlert] = useState<string | null>(null);
  const [syncState, setSyncState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [zoomImage, setZoomImage] = useState<string | null>(null);

  const draftStorageKey = `cbt_draft_${user.userID}_${initialExam.examID}`;

  const answersRef = useRef<AnswerMap>(answers);
  answersRef.current = answers;
  const flaggedRef = useRef<Record<string, boolean>>(flagged);
  flaggedRef.current = flagged;
  const violationsRef = useRef<number>(violations);
  violationsRef.current = violations;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const persistLocalDraft = useCallback(
    (nextAnswers: AnswerMap, nextFlagged: Record<string, boolean>) => {
      try {
        localStorage.setItem(
          draftStorageKey,
          JSON.stringify({
            answers: nextAnswers,
            flagged: nextFlagged,
            updatedAt: Date.now(),
          })
        );
      } catch {
        // Ignore storage quota or private-mode restrictions
      }
    },
    [draftStorageKey]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<StartSessionResponse>(
          `/api/exam-session/${encodeURIComponent(initialExam.examID)}/start`
        );
        if (!active) return;

        let localDraftAnswers: AnswerMap = {};
        let localDraftFlagged: Record<string, boolean> = {};
        try {
          const rawDraft = localStorage.getItem(draftStorageKey);
          if (rawDraft) {
            const parsed = JSON.parse(rawDraft) as {
              answers?: AnswerMap;
              flagged?: Record<string, boolean>;
            };
            if (parsed?.answers && typeof parsed.answers === 'object') {
              localDraftAnswers = parsed.answers;
            }
            if (parsed?.flagged && typeof parsed.flagged === 'object') {
              localDraftFlagged = parsed.flagged;
            }
          }
        } catch {
          // Ignore malformed local draft
        }

        const mergedAnswers: AnswerMap = {
          ...localDraftAnswers,
          ...(res.savedAnswers || {}),
        };

        setExam(res.exam);
        setQuestions(res.questions);
        setAnswers(mergedAnswers);
        setFlagged(localDraftFlagged);
        setViolations(res.violationCount || 0);
        setRemainingSec(res.remainingSeconds || (res.exam.duration || 60) * 60);
        setPhase('briefing');
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError) {
          const payload = (err.data || {}) as Record<string, unknown>;
          if ((err.status === 409 || payload.alreadyCompleted || payload.viewResultsOnly) && typeof payload.responseId === 'string') {
            try {
              localStorage.removeItem(draftStorageKey);
            } catch {}
            onFinish({
              responseId: payload.responseId,
              showExamResult: payload.showExamResult !== false,
              message: err.message,
            });
            return;
          }
          if (err.status === 403 && payload.locked) {
            setErrorText(err.message);
            setPhase('locked');
            return;
          }
        }
        setErrorText(err instanceof Error ? err.message : 'Gagal memuat soal ujian.');
        setPhase('error');
      }
    })();
    return () => {
      active = false;
    };
  }, [initialExam.examID, draftStorageKey]);

  const syncNow = useCallback(async () => {
    if (phaseRef.current !== 'running') return;
    setSyncState('saving');
    try {
      await apiRequest(`/api/exam-session/${encodeURIComponent(exam.examID)}/sync`, {
        method: 'POST',
        body: { answers: answersRef.current, violationCount: violationsRef.current },
      });
      setSyncState('saved');
    } catch {
      setSyncState('error');
    }
  }, [exam.examID]);

  const scheduleSync = useCallback(() => {
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(() => {
      void syncNow();
    }, 900);
  }, [syncNow]);

  const handleAnswerChange = (qId: string, value: unknown) => {
    setAnswers((prev) => {
      const next = { ...prev, [qId]: value };
      answersRef.current = next;
      persistLocalDraft(next, flaggedRef.current);
      return next;
    });
    scheduleSync();
  };

  const handleSubmitExam = useCallback(
    async (customStatus?: 'Completed' | 'Curang') => {
      if (submitting) return;
      setSubmitting(true);
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen().catch(() => {});
        }
        const res = await apiRequest<{
          success: boolean;
          responseId: string;
          showExamResult: boolean;
        }>(`/api/exam-session/${encodeURIComponent(exam.examID)}/submit`, {
          method: 'POST',
          body: { answers: answersRef.current, customStatus },
        });
        try {
          localStorage.removeItem(draftStorageKey);
        } catch {
          // Ignore storage cleanup error
        }
        onFinish({
          responseId: res.responseId,
          showExamResult: res.showExamResult,
          lockedOut: customStatus === 'Curang',
        });
      } catch (err) {
        if (err instanceof ApiError) {
          const payload = (err.data || {}) as Record<string, unknown>;
          if ((err.status === 409 || payload.alreadyCompleted) && typeof payload.responseId === 'string') {
            try {
              localStorage.removeItem(draftStorageKey);
            } catch {}
            onFinish({
              responseId: payload.responseId,
              showExamResult: payload.showExamResult !== false,
              message: err.message,
            });
            return;
          }
        }
        setSubmitting(false);
        setViolationAlert(err instanceof Error ? err.message : 'Gagal mengirim jawaban.');
      }
    },
    [draftStorageKey, exam.examID, onFinish, submitting]
  );

  // Countdown timer
  useEffect(() => {
    if (phase !== 'running') return;
    const interval = setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          void handleSubmitExam('Completed');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [phase, handleSubmitExam]);

  // Anti-cheat event listeners + WakeLock + mobile keyboard grace during active exam
  useEffect(() => {
    if (phase !== 'running') return;
    let lastViolationTs = 0;
    let visGraceTimer: ReturnType<typeof setTimeout> | null = null;
    let keyboardSafeUntil = 0;
    let wakeLockSentinel: { release?: () => Promise<void> } | null = null;

    const reqWakeLock = async () => {
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (type: 'screen') => Promise<{ release?: () => Promise<void> }> };
        };
        if (nav.wakeLock) {
          wakeLockSentinel = await nav.wakeLock.request('screen');
        }
      } catch {
        // Ignore on unsupported browsers/iFrames
      }
    };
    void reqWakeLock();

    const recordViolation = async (reason: string) => {
      const now = Date.now();
      if (now - lastViolationTs < 1500) return;
      lastViolationTs = now;

      const nextCount = violationsRef.current + 1;
      setViolations(nextCount);
      setViolationAlert(`Peringatan (${nextCount}/${exam.batasPelanggaran || 3}): ${reason}`);

      try {
        const res = await apiRequest<{
          violationCount: number;
          maxAllowed: number;
          forceSubmit: boolean;
        }>(`/api/exam-session/${encodeURIComponent(exam.examID)}/violation`, {
          method: 'POST',
          body: { details: reason, count: nextCount },
        });
        if (res.forceSubmit) {
          setPhase('locked');
          if (document.fullscreenElement) {
            await document.exitFullscreen().catch(() => {});
          }
        }
      } catch {
        // ignore network hiccup
      }
    };

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        keyboardSafeUntil = Date.now() + 60000;
      }
    };

    const onFocusOut = () => {
      keyboardSafeUntil = Date.now() + 2000;
    };

    const onVisibility = () => {
      if (document.hidden) {
        if (visGraceTimer) clearTimeout(visGraceTimer);
        visGraceTimer = setTimeout(() => {
          if (document.hidden) {
            void recordViolation('Berpindah tab atau meminimalkan jendela ujian');
          }
        }, 1200);
      } else if (visGraceTimer) {
        clearTimeout(visGraceTimer);
        visGraceTimer = null;
      }
    };

    const onBlur = () => {
      setTimeout(() => {
        if (Date.now() < keyboardSafeUntil) return;
        const activeTag = document.activeElement?.tagName || '';
        if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
        if (!document.hasFocus()) {
          void recordViolation('Jendela ujian kehilangan fokus / membuka aplikasi lain');
        }
      }, 150);
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();
    const onCopyPaste = (e: ClipboardEvent) => {
      e.preventDefault();
      void recordViolation('Percobaan menyalin/menempel teks');
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const k = String(e.key ?? '');
      if (
        k === 'F12' ||
        ((e.ctrlKey || e.metaKey) && ['c', 'v', 'x', 'u', 'p', 's'].includes(k.toLowerCase()))
      ) {
        e.preventDefault();
        void recordViolation(`Shortcut terlarang (${k.toUpperCase()})`);
      }
    };

    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    document.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('copy', onCopyPaste);
    document.addEventListener('cut', onCopyPaste);
    document.addEventListener('paste', onCopyPaste);
    document.addEventListener('keydown', onKeyDown);

    return () => {
      if (visGraceTimer) clearTimeout(visGraceTimer);
      void wakeLockSentinel?.release?.().catch(() => {});
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('copy', onCopyPaste);
      document.removeEventListener('cut', onCopyPaste);
      document.removeEventListener('paste', onCopyPaste);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [phase, exam.examID, exam.batasPelanggaran]);

  const startFullscreenExam = async () => {
    try {
      await document.documentElement.requestFullscreen?.();
    } catch {
      // Some embedded iFrames block fullscreen; proceed gracefully
    }
    setPhase('running');
  };

  const formatTimer = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
  };

  const isAnswered = (q: SanitizedQuestion): boolean => {
    const val = answers[q.questionID];
    if (val === undefined || val === null) return false;
    if (typeof val === 'string') return val.trim().length > 0;
    if (Array.isArray(val)) return val.length > 0;
    if (typeof val === 'object') return Object.keys(val).length > 0;
    return false;
  };

  if (phase === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-slate-200 border-t-blue-600 rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-semibold">Menyiapkan lembar soal ujian...</p>
        </div>
      </div>
    );
  }

  if (phase === 'error') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 text-center shadow-sm">
          <AlertTriangle className="w-10 h-10 text-rose-600 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-slate-900">Tidak Dapat Memulai Ujian</h2>
          <p className="text-sm text-slate-600 mt-2">{errorText}</p>
          <button
            type="button"
            onClick={onLogout}
            className="mt-5 px-5 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 transition"
          >
            Kembali ke Halaman Login
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'locked') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-rose-950 p-4 text-white">
        <div className="max-w-md w-full bg-white text-slate-900 rounded-xl p-6 text-center shadow-2xl">
          <ShieldAlert className="w-12 h-12 text-rose-600 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-rose-700">Sesi Ujian Terkunci</h2>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Sistem mendeteksi pelanggaran berulang ({violations}/{exam.batasPelanggaran || 3}).
            Jawaban Anda telah dikirim otomatis dengan status <strong>Curang</strong>. Silakan hubungi Proktor untuk membuka kunci.
          </p>
          <button
            type="button"
            onClick={onLogout}
            className="mt-5 w-full py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition"
          >
            Keluar dari Sesi
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'briefing') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
        <div className="max-w-lg w-full bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="bg-[#0f2442] border-b border-slate-800 text-white p-6">
            <p className="text-xs uppercase tracking-widest text-cyan-300 font-semibold">
              Konfirmasi Peserta Ujian
            </p>
            <h1 className="text-xl font-bold mt-1">{exam.subject}</h1>
            <p className="text-sm text-slate-300 mt-0.5">
              {user.nama} · {user.userID} · Kelas {user.class}
            </p>
          </div>
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <p className="text-[11px] font-semibold text-slate-500 uppercase">Jumlah Soal</p>
                <p className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">{questions.length}</p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <p className="text-[11px] font-semibold text-slate-500 uppercase">Durasi</p>
                <p className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">{exam.duration} Menit</p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <p className="text-[11px] font-semibold text-slate-500 uppercase">Batas Pelanggaran</p>
                <p className="text-lg font-bold text-rose-700 tabular-nums mt-0.5">{exam.batasPelanggaran || 3}x</p>
              </div>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3.5 text-xs text-amber-900 space-y-1.5 leading-relaxed">
              <p className="font-bold flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
                Tata Tertib Mode Ujian Aman:
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Dilarang berpindah tab, membuka aplikasi lain, atau keluar dari layar ujian.</li>
                <li>Aktivitas klik kanan, salin-tempel (copy/paste), dan shortcut terlarang dicatat otomatis.</li>
                <li>Jawaban tersimpan otomatis ke perangkat lokal &amp; server setiap kali Anda memilih atau mengetik jawaban.</li>
              </ul>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={onLogout}
                className="px-4 py-2.5 border border-slate-200 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={startFullscreenExam}
                className="flex-1 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition shadow-xs"
              >
                <Maximize2 className="w-4 h-4" />
                <span>Mulai Mengerjakan Soal</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const currentQ = questions[currentIdx];
  const answeredCount = questions.filter(isAnswered).length;
  const requiredUnanswered = questions.filter((q) => q.isRequired && !isAnswered(q)).length;

  return (
    <div className="h-screen flex flex-col bg-slate-50 select-none overflow-hidden">
      {/* Header */}
      <header className="h-14 md:h-16 bg-[#0f2442] border-b border-slate-800 text-white px-3 sm:px-4 md:px-6 flex items-center justify-between gap-2 sm:gap-3 shrink-0 shadow-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 md:w-9 md:h-9 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4 md:w-5 md:h-5 text-cyan-300" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xs sm:text-sm md:text-base font-bold truncate">{exam.subject}</h1>
            <p className="text-[10px] sm:text-[11px] text-slate-300 truncate">
              {user.userID} · {user.nama} · Kls {user.class}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 md:gap-3 shrink-0">
          <div
            className={`min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-lg border font-mono font-bold text-xs sm:text-sm md:text-base tabular-nums flex items-center gap-1.5 ${
              remainingSec <= 300
                ? 'bg-rose-600 border-rose-400 text-white'
                : 'bg-slate-900/40 border-white/20 text-amber-300'
            }`}
          >
            <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span>{formatTimer(remainingSec)}</span>
          </div>

          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            className="md:hidden min-h-[44px] min-w-[44px] px-2.5 py-2 rounded-lg bg-white/10 border border-white/20 text-white flex items-center justify-center cursor-pointer"
            aria-label="Navigasi Nomor Soal"
          >
            <LayoutGrid className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setConfirmSubmitOpen(true)}
            className="min-h-[44px] px-3 sm:px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs md:text-sm font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0"
          >
            <Check className="w-4 h-4" />
            <span className="hidden xs:inline sm:inline">Selesai</span>
          </button>
        </div>
      </header>

      {/* Anti-cheat warning strip */}
      {violationAlert && (
        <div className="bg-rose-600 text-white px-4 py-2 text-xs font-semibold flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{violationAlert}</span>
          </div>
          <button
            type="button"
            onClick={() => setViolationAlert(null)}
            className="text-white/80 hover:text-white underline text-[11px]"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Main Layout */}
      <div className="flex-1 flex overflow-hidden relative">
        <main className="flex-1 overflow-y-auto p-3 sm:p-4 md:p-6">
          <div className="max-w-4xl mx-auto pb-24 md:pb-12">
            {currentQ ? (
              <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-4 sm:p-5 md:p-7">
                {/* Question Meta Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-5 border-b border-slate-100">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                    <span className="px-2.5 py-1 rounded bg-[#0f2442] text-white font-bold tabular-nums">
                      Soal {currentIdx + 1} / {questions.length}
                    </span>
                    <span>·</span>
                    <span className="text-slate-700">{currentQ.type}</span>
                    <span>·</span>
                    <span className="tabular-nums">Bobot {currentQ.point} poin</span>
                    {currentQ.isRequired && (
                      <>
                        <span>·</span>
                        <span className="text-rose-600">Wajib</span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-[11px] text-slate-400">
                      {syncState === 'saving'
                        ? 'Menyimpan...'
                        : syncState === 'saved'
                          ? 'Tersimpan aman'
                          : syncState === 'error'
                            ? 'Tersimpan lokal (mode offline)'
                            : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setFlagged((prev) => {
                          const next = {
                            ...prev,
                            [currentQ.questionID]: !prev[currentQ.questionID],
                          };
                          flaggedRef.current = next;
                          persistLocalDraft(answersRef.current, next);
                          return next;
                        })
                      }
                      className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition cursor-pointer ${
                        flagged[currentQ.questionID]
                          ? 'bg-amber-50 border-amber-300 text-amber-800'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>Ragu-ragu</span>
                    </button>
                  </div>
                </div>

                {/* Question Body */}
                <div className="text-slate-900 text-base leading-relaxed mb-5 select-text">
                  <RichContent html={currentQ.content} />
                </div>

                {currentQ.imageURL && (
                  <div className="mb-5">
                    <div className="inline-block relative group border border-slate-200 rounded-lg overflow-hidden bg-slate-50">
                      <img
                        src={currentQ.imageURL}
                        alt="Lampiran Soal"
                        referrerPolicy="no-referrer"
                        onClick={() => setZoomImage(currentQ.imageURL)}
                        className="max-h-72 object-contain cursor-zoom-in"
                      />
                      <button
                        type="button"
                        onClick={() => setZoomImage(currentQ.imageURL)}
                        className="absolute bottom-2 right-2 px-2 py-1 rounded bg-slate-900/75 text-white text-[11px] font-medium flex items-center gap-1"
                      >
                        <ZoomIn className="w-3 h-3" /> Perbesar
                      </button>
                    </div>
                  </div>
                )}

                {/* Answer Input Area by Question Type */}
                {currentQ.type === 'PG' && (
                  <div className="space-y-2.5">
                    {(currentQ.options as string[]).map((opt, idx) => {
                      const letter = String.fromCharCode(65 + idx);
                      const checked = answers[currentQ.questionID] === opt;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleAnswerChange(currentQ.questionID, opt)}
                          className={`min-h-[48px] w-full text-left flex items-start gap-3.5 p-3.5 rounded-xl border transition cursor-pointer ${
                            checked
                              ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <span
                            className={`w-7 h-7 rounded-md font-bold text-xs flex items-center justify-center shrink-0 border ${
                              checked
                                ? 'bg-blue-600 text-white border-blue-600'
                                : 'bg-slate-50 text-slate-600 border-slate-300'
                            }`}
                          >
                            {letter}
                          </span>
                          <div className="flex-1 text-sm text-slate-800 pt-0.5">
                            <RichContent html={opt} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {currentQ.type === 'PG_KOMPLEKS' && (
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold text-slate-500 mb-2">
                      Pilih satu atau lebih jawaban yang benar:
                    </p>
                    {(currentQ.options as string[]).map((opt, idx) => {
                      const currentArr = Array.isArray(answers[currentQ.questionID])
                        ? (answers[currentQ.questionID] as string[])
                        : [];
                      const checked = currentArr.includes(opt);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            const next = checked
                              ? currentArr.filter((v) => v !== opt)
                              : [...currentArr, opt];
                            handleAnswerChange(currentQ.questionID, next);
                          }}
                          className={`min-h-[48px] w-full text-left flex items-start gap-3.5 p-3.5 rounded-xl border transition cursor-pointer ${
                            checked
                              ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <span
                            className={`w-5 h-5 rounded flex items-center justify-center shrink-0 border mt-0.5 ${
                              checked
                                ? 'bg-blue-600 text-white border-blue-600'
                                : 'bg-white border-slate-300'
                            }`}
                          >
                            {checked && <Check className="w-3.5 h-3.5" />}
                          </span>
                          <div className="flex-1 text-sm text-slate-800">
                            <RichContent html={opt} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {currentQ.type === 'BS' && (
                  <>
                    {/* Mobile Card Stack (HP 360-430px) */}
                    <div className="md:hidden space-y-2.5">
                      {(currentQ.options as string[]).map((stmt, idx) => {
                        const currentObj =
                          (answers[currentQ.questionID] as Record<string, string>) || {};
                        const val = currentObj[String(idx)] || '';
                        return (
                          <div key={idx} className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/50 space-y-3">
                            <div className="text-sm text-slate-800 leading-relaxed">
                              <RichContent html={stmt} />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleAnswerChange(currentQ.questionID, {
                                    ...currentObj,
                                    [String(idx)]: 'Benar',
                                  })
                                }
                                className={`min-h-[44px] px-3 py-2 rounded-lg text-xs font-bold border transition cursor-pointer ${
                                  val === 'Benar'
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : 'bg-white text-slate-700 border-slate-300'
                                }`}
                              >
                                Benar
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleAnswerChange(currentQ.questionID, {
                                    ...currentObj,
                                    [String(idx)]: 'Salah',
                                  })
                                }
                                className={`min-h-[44px] px-3 py-2 rounded-lg text-xs font-bold border transition cursor-pointer ${
                                  val === 'Salah'
                                    ? 'bg-rose-600 text-white border-rose-600'
                                    : 'bg-white text-slate-700 border-slate-300'
                                }`}
                              >
                                Salah
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden md:block border border-slate-200 rounded-xl overflow-hidden">
                      <table className="w-full text-sm">
                        <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                          <tr>
                            <th className="py-2.5 px-4 text-left">Pernyataan</th>
                            <th className="py-2.5 px-3 text-center w-24">Benar</th>
                            <th className="py-2.5 px-3 text-center w-24">Salah</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {(currentQ.options as string[]).map((stmt, idx) => {
                            const currentObj =
                              (answers[currentQ.questionID] as Record<string, string>) || {};
                            const val = currentObj[String(idx)] || '';
                            return (
                              <tr key={idx} className="hover:bg-slate-50/60">
                                <td className="py-3 px-4 text-slate-800">
                                  <RichContent html={stmt} />
                                </td>
                                <td className="py-3 px-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleAnswerChange(currentQ.questionID, {
                                        ...currentObj,
                                        [String(idx)]: 'Benar',
                                      })
                                    }
                                    className={`min-h-[36px] px-3 py-1 rounded text-xs font-semibold border transition cursor-pointer ${
                                      val === 'Benar'
                                        ? 'bg-emerald-600 text-white border-emerald-600'
                                        : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                                    }`}
                                  >
                                    Benar
                                  </button>
                                </td>
                                <td className="py-3 px-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleAnswerChange(currentQ.questionID, {
                                        ...currentObj,
                                        [String(idx)]: 'Salah',
                                      })
                                    }
                                    className={`min-h-[36px] px-3 py-1 rounded text-xs font-semibold border transition cursor-pointer ${
                                      val === 'Salah'
                                        ? 'bg-rose-600 text-white border-rose-600'
                                        : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                                    }`}
                                  >
                                    Salah
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}

                {currentQ.type === 'JODOH' && (
                  <div className="space-y-3">
                    <p className="text-xs font-semibold text-slate-500">
                      Pilih pasangan jawaban yang paling sesuai untuk setiap pernyataan di sebelah kiri:
                    </p>
                    {(currentQ.options as JodohPair[])
                      .filter((pair) => String(pair?.q || '').replace(/<[^>]*>/g, '').trim() !== '')
                      .map((pair, idx) => {
                      const currentMap =
                        (answers[currentQ.questionID] as Record<string, string>) || {};
                      const rightChoices =
                        currentQ.jodohChoices ||
                        (currentQ.options as JodohPair[]).map((p) => p.a).filter(Boolean);
                      return (
                        <div
                          key={idx}
                          className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center p-3 rounded-xl border border-slate-200 bg-slate-50/50"
                        >
                          <div className="md:col-span-6 text-sm font-medium text-slate-800">
                            <RichContent html={pair.q} />
                          </div>
                          <div className="md:col-span-6">
                            <select
                              value={currentMap[pair.q] || ''}
                              onChange={(e) =>
                                handleAnswerChange(currentQ.questionID, {
                                  ...currentMap,
                                  [pair.q]: e.target.value,
                                })
                              }
                              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
                            >
                              <option value="">-- Pilih Pasangan --</option>
                              {rightChoices.map((choice, cIdx) => (
                                <option key={cIdx} value={choice}>
                                  {choice.replace(/<[^>]*>/g, '')}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {currentQ.type === 'Isian' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Jawaban Singkat Anda:
                    </label>
                    <input
                      type="text"
                      value={String(answers[currentQ.questionID] || '')}
                      onChange={(e) => handleAnswerChange(currentQ.questionID, e.target.value)}
                      placeholder="Ketik jawaban singkat di sini..."
                      className="w-full px-4 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                )}

                {currentQ.type === 'Esai' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Uraian Jawaban Anda:
                    </label>
                    <textarea
                      rows={5}
                      value={String(answers[currentQ.questionID] || '')}
                      onChange={(e) => handleAnswerChange(currentQ.questionID, e.target.value)}
                      placeholder="Tuliskan jawaban lengkap Anda di sini..."
                      className="w-full px-4 py-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                )}

                {/* Desktop Prev / Next Controls */}
                <div className="hidden md:flex items-center justify-between mt-7 pt-5 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={currentIdx === 0}
                    onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                    className="min-h-[42px] px-4 py-2 rounded-lg border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Sebelumnya</span>
                  </button>

                  {currentIdx < questions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                      className="min-h-[42px] px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <span>Selanjutnya</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmSubmitOpen(true)}
                      className="min-h-[42px] px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>Kumpulkan Ujian</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500">
                Belum ada soal tersedia pada ujian ini.
              </div>
            )}
          </div>
        </main>

        {/* Mobile Bottom Navigation Bar */}
        {currentQ && (
          <div className="md:hidden fixed inset-x-0 bottom-0 z-20 bg-white/95 backdrop-blur border-t border-slate-200 px-3 py-2 flex items-center justify-between gap-2 shadow-lg">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="min-h-[44px] flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 disabled:opacity-40 flex items-center justify-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Sebelumnya</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 text-slate-800 text-xs font-mono font-bold tabular-nums shrink-0 cursor-pointer"
            >
              {currentIdx + 1}/{questions.length}
            </button>

            {currentIdx < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                className="min-h-[44px] flex-1 px-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <span>Selanjutnya</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmSubmitOpen(true)}
                className="min-h-[44px] flex-1 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Kumpulkan</span>
              </button>
            )}
          </div>
        )}

        {/* Mobile Drawer Backdrop */}
        {mobileNavOpen && (
          <div
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 top-14 bg-slate-950/50 z-20 md:hidden"
            aria-hidden="true"
          />
        )}

        {/* Question Palette Sidebar */}
        <aside
          className={`w-72 max-w-[85vw] bg-white border-l border-slate-200 flex flex-col shrink-0 z-30 ${
            mobileNavOpen ? 'fixed right-0 top-14 bottom-0 shadow-2xl' : 'hidden md:flex'
          }`}
        >
          <div className="p-4 border-b border-slate-200">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">Navigasi Nomor Soal</h3>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="md:hidden min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
              >
                Tutup
              </button>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              Terjawab {answeredCount} dari {questions.length} soal
            </p>
            <div className="mt-2.5 flex items-center justify-between text-[11px] font-semibold px-2.5 py-1.5 rounded bg-slate-50 border border-slate-200 text-slate-600">
              <span>Pelanggaran Tercatat</span>
              <span className="tabular-nums text-rose-700">
                {violations} / {exam.batasPelanggaran || 3}
              </span>
            </div>
          </div>

          <div className="p-4 overflow-y-auto flex-1">
            <div className="grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const active = idx === currentIdx;
                const done = isAnswered(q);
                const ragu = Boolean(flagged[q.questionID]);
                let cls = 'bg-white border-slate-300 text-slate-700 hover:border-slate-400';
                if (active) {
                  cls = 'bg-blue-50 border-blue-600 ring-2 ring-blue-600 text-blue-700';
                } else if (ragu) {
                  cls = 'bg-amber-100 border-amber-400 text-amber-900';
                } else if (done) {
                  cls = 'bg-blue-600 border-blue-600 text-white';
                }
                return (
                  <button
                    key={q.questionID}
                    type="button"
                    onClick={() => {
                      setCurrentIdx(idx);
                      setMobileNavOpen(false);
                    }}
                    className={`min-h-[44px] h-11 md:h-9 md:min-h-[36px] rounded-lg border text-xs font-bold tabular-nums transition cursor-pointer ${cls}`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <span className="w-4 h-4 rounded bg-blue-600 inline-block" />
                <span>Sudah Dijawab</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-4 h-4 rounded bg-amber-100 border border-amber-400 inline-block" />
                <span>Ditandai Ragu-ragu</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-4 h-4 rounded bg-white border border-slate-300 inline-block" />
                <span>Belum Dijawab</span>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Confirm Submit */}
      <ConfirmModal
        open={confirmSubmitOpen}
        title="Kumpulkan Jawaban Ujian?"
        message={
          requiredUnanswered > 0
            ? `Masih ada ${requiredUnanswered} soal wajib yang belum dijawab. Apakah Anda yakin ingin mengakhiri ujian sekarang?`
            : `Anda telah menjawab ${answeredCount} dari ${questions.length} soal. Setelah dikumpulkan, jawaban tidak dapat diubah kembali.`
        }
        confirmLabel="Ya, Kumpulkan Sekarang"
        loading={submitting}
        onConfirm={() => void handleSubmitExam('Completed')}
        onCancel={() => setConfirmSubmitOpen(false)}
      />

      {/* Image Zoom Modal */}
      <Modal
        open={Boolean(zoomImage)}
        onClose={() => setZoomImage(null)}
        title="Pratinjau Gambar Soal"
        maxWidth="max-w-3xl"
      >
        {zoomImage && (
          <img
            src={zoomImage}
            alt="Gambar Soal"
            referrerPolicy="no-referrer"
            className="w-full max-h-[75vh] object-contain mx-auto rounded"
          />
        )}
      </Modal>
    </div>
  );
};
