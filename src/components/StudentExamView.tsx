import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileDown,
  Flag,
  LogOut,
  Send
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { JodohPair, Question } from '../types/index';
import { exportStudentLjkPdf } from '../utils/exportUtils';
import { gradeExamResponse, stripHtml } from '../utils/scoring';
import { ConfirmModal } from './ConfirmModal';
import { StudentAvatar } from './StudentAvatar';

export const StudentExamView: React.FC = () => {
  const {
    currentUser,
    config,
    activeStudentExam,
    activeStudentResponse,
    questions,
    getStudentPhoto,
    saveProgressAnswers,
    submitStudentExam,
    logout
  } = useAppStore();

  const exam = activeStudentExam;
  const student = currentUser;

  const examQuestions = useMemo(() => {
    if (!exam) return [];
    return questions.filter(q => q.examId === exam.id);
  }, [questions, exam]);

  const [answers, setAnswers] = useState<Record<string, unknown>>(
    () => activeStudentResponse?.answers || {}
  );
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(() => (exam?.duration || 60) * 60);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [startTime] = useState(
    () => activeStudentResponse?.startTime || new Date().toISOString().slice(0, 19).replace('T', ' ')
  );
  const [selectedLeftJodoh, setSelectedLeftJodoh] = useState<string | null>(null);

  const isCompleted = activeStudentResponse?.status === 'Completed';

  useEffect(() => {
    if (!exam || isCompleted) return;
    const timer = setInterval(() => {
      setSecondsLeft(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          if (student) {
            submitStudentExam(exam.id, student.id, answers, startTime, 'Completed', 0);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [exam, isCompleted, student, answers, startTime, submitStudentExam]);

  if (!exam || !student) return null;

  const photo = getStudentPhoto(student.id, student.nisn, student.username);

  // Completed Result View
  if (isCompleted && activeStudentResponse) {
    const graded = gradeExamResponse(activeStudentResponse.answers, examQuestions);
    return (
      <div className="min-h-screen bg-slate-50 py-8 px-4">
        <div className="max-w-3xl mx-auto space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <StudentAvatar name={student.username} photoUrl={photo} size="lg" />
              <div>
                <span className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Ujian Selesai Dikerjakan
                </span>
                <h1 className="text-lg font-bold text-slate-900 mt-0.5">{student.username}</h1>
                <p className="text-xs text-slate-500">
                  {student.id} · {student.class} · {exam.subject}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {config.showExamResult && (
                <div className="px-5 py-3 rounded-2xl bg-blue-950 text-white text-center">
                  <span className="block text-[10px] uppercase tracking-wider text-blue-200">
                    Nilai Akhir
                  </span>
                  <span className="text-2xl font-extrabold font-mono tabular-nums">
                    {graded.finalScore}
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={logout}
                className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Keluar
              </button>
            </div>
          </div>

          {config.showExamResult ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Rincian Lembar Jawaban Anda</h2>
                <button
                  type="button"
                  onClick={() =>
                    exportStudentLjkPdf(
                      student.username,
                      student.id,
                      student.class,
                      exam.subject,
                      graded.finalScore,
                      activeStudentResponse.submitTime,
                      graded.details,
                      config.appName
                    )
                  }
                  className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 flex items-center gap-1.5 cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  Download LJK PDF
                </button>
              </div>
              <div className="space-y-2.5">
                {graded.details.map(d => (
                  <div
                    key={d.id}
                    className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">
                        Soal #{d.no} ({d.type})
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md font-semibold ${
                          d.isCorrect
                            ? 'bg-emerald-50 text-emerald-700'
                            : d.isPartial
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {d.statusText} · {d.point}/{d.maxPoint}
                      </span>
                    </div>
                    <p className="text-slate-800">{stripHtml(d.question)}</p>
                    <p className="text-slate-600">
                      <strong>Jawaban Anda:</strong> {d.studentAnsDisplay}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-600">
              Jawaban Anda telah tersimpan aman di sistem. Pengumuman nilai akan disampaikan oleh guru
              atau admin sekolah.
            </div>
          )}
        </div>
      </div>
    );
  }

  const currentQ: Question | undefined = examQuestions[currentIdx];

  const updateAnswer = (qId: string, val: unknown) => {
    const next = { ...answers, [qId]: val };
    setAnswers(next);
    saveProgressAnswers(exam.id, student.id, next, startTime, 0);
  };

  const formatTimer = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return [h, m, s].map(n => String(n).padStart(2, '0')).join(':');
  };

  const isAnswered = (q: Question) => {
    const val = answers[q.id];
    if (val === undefined || val === null || val === '') return false;
    if (Array.isArray(val)) return val.length > 0;
    if (typeof val === 'object') return Object.keys(val as Record<string, unknown>).length > 0;
    return true;
  };

  const answeredCount = examQuestions.filter(isAnswered).length;

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Exam Top Bar */}
      <header className="bg-white border-b border-slate-200 px-4 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-20">
        <div className="flex items-center gap-3">
          <StudentAvatar name={student.username} photoUrl={photo} size="md" />
          <div>
            <h1 className="text-sm font-bold text-slate-900">
              {exam.subject} · {student.class}
            </h1>
            <p className="text-xs text-slate-500">
              {student.username} ({student.id})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3.5 py-2 rounded-xl bg-slate-900 text-white font-mono text-sm font-bold tabular-nums flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-400" />
            {formatTimer(secondsLeft)}
          </div>
          <button
            type="button"
            onClick={() => setSubmitModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            Selesai & Kumpulkan
          </button>
          <button
            type="button"
            onClick={logout}
            className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
            title="Keluar"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main CBT Workspace */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-4 lg:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Question Card */}
        <section className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          {currentQ ? (
            <>
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 text-xs font-bold font-mono">
                    Soal #{currentIdx + 1} / {examQuestions.length}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">{currentQ.type}</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setFlagged(prev => ({ ...prev, [currentQ.id]: !prev[currentQ.id] }))
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                    flagged[currentQ.id]
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  <Flag className="w-3.5 h-3.5" />
                  Ragu-ragu
                </button>
              </div>

              {currentQ.image && (
                <img
                  src={currentQ.image}
                  alt="Ilustrasi Soal"
                  referrerPolicy="no-referrer"
                  className="max-h-60 rounded-xl border border-slate-200 object-contain"
                />
              )}

              <p className="text-base font-medium text-slate-900 leading-relaxed">
                {stripHtml(currentQ.content)}
              </p>

              {/* PG */}
              {currentQ.type === 'PG' && (
                <div className="space-y-2.5">
                  {(currentQ.options as string[]).map((opt, idx) => {
                    const letter = ['A', 'B', 'C', 'D', 'E'][idx] || String(idx + 1);
                    const selected = answers[currentQ.id] === opt;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => updateAnswer(currentQ.id, opt)}
                        className={`w-full text-left p-3.5 rounded-xl border text-sm flex items-center gap-3 transition-colors cursor-pointer ${
                          selected
                            ? 'bg-blue-50 border-blue-600 text-blue-950 font-semibold'
                            : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
                        }`}
                      >
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                            selected ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {letter}
                        </span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* PG_KOMPLEKS */}
              {currentQ.type === 'PG_KOMPLEKS' && (
                <div className="space-y-2.5">
                  <p className="text-xs text-slate-500">Pilih lebih dari satu jawaban yang benar:</p>
                  {(currentQ.options as string[]).map((opt, idx) => {
                    const currentArr = Array.isArray(answers[currentQ.id])
                      ? (answers[currentQ.id] as string[])
                      : [];
                    const checked = currentArr.includes(opt);
                    return (
                      <label
                        key={idx}
                        className={`flex items-center gap-3 p-3.5 rounded-xl border text-sm cursor-pointer ${
                          checked
                            ? 'bg-blue-50 border-blue-600 font-semibold text-blue-950'
                            : 'bg-white border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={e => {
                            const next = e.target.checked
                              ? [...currentArr, opt]
                              : currentArr.filter(x => x !== opt);
                            updateAnswer(currentQ.id, next);
                          }}
                          className="w-4 h-4 rounded"
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
              )}

              {/* BS AKM Table */}
              {currentQ.type === 'BS' && (
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold">Pernyataan</th>
                        <th className="py-2.5 px-3 font-semibold text-center w-24">Benar</th>
                        <th className="py-2.5 px-3 font-semibold text-center w-24">Salah</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(currentQ.options as string[]).map((stmt, idx) => {
                        const ansObj =
                          (answers[currentQ.id] as Record<string, string> | undefined) || {};
                        const val = ansObj[String(idx)] || '';
                        return (
                          <tr key={idx}>
                            <td className="py-3 px-3 text-slate-800">{stmt}</td>
                            <td className="py-3 px-3 text-center">
                              <input
                                type="radio"
                                name={`bs-${currentQ.id}-${idx}`}
                                checked={val === 'Benar'}
                                onChange={() =>
                                  updateAnswer(currentQ.id, { ...ansObj, [String(idx)]: 'Benar' })
                                }
                              />
                            </td>
                            <td className="py-3 px-3 text-center">
                              <input
                                type="radio"
                                name={`bs-${currentQ.id}-${idx}`}
                                checked={val === 'Salah'}
                                onChange={() =>
                                  updateAnswer(currentQ.id, { ...ansObj, [String(idx)]: 'Salah' })
                                }
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* JODOH Click-to-Pair */}
              {currentQ.type === 'JODOH' && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-500">
                    Klik item sebelah kiri lalu klik pasangannya di sebelah kanan:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="space-y-2">
                      {(currentQ.options as JodohPair[]).map((p, idx) => {
                        const ansObj =
                          (answers[currentQ.id] as Record<string, string> | undefined) || {};
                        const paired = ansObj[p.q];
                        const isSelected = selectedLeftJodoh === p.q;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setSelectedLeftJodoh(p.q)}
                            className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-blue-700 text-white border-blue-700'
                                : paired
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                                : 'bg-white border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            <span className="font-semibold block">{p.q}</span>
                            {paired && (
                              <span className="text-[11px] opacity-85">→ {paired}</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    <div className="space-y-2">
                      {(currentQ.options as JodohPair[]).map((p, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            if (!selectedLeftJodoh) return;
                            const ansObj =
                              (answers[currentQ.id] as Record<string, string> | undefined) || {};
                            updateAnswer(currentQ.id, {
                              ...ansObj,
                              [selectedLeftJodoh]: p.a
                            });
                            setSelectedLeftJodoh(null);
                          }}
                          className="w-full text-left p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 font-medium cursor-pointer"
                        >
                          {p.a}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Esai */}
              {currentQ.type === 'Esai' && (
                <div>
                  <textarea
                    rows={5}
                    value={String(answers[currentQ.id] || '')}
                    onChange={e => updateAnswer(currentQ.id, e.target.value)}
                    placeholder="Tuliskan jawaban uraian Anda secara lengkap dan jelas..."
                    className="w-full p-3.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              )}

              {/* Prev / Next Navigation */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx(i => Math.max(0, i - 1))}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={currentIdx >= examQuestions.length - 1}
                  onClick={() =>
                    setCurrentIdx(i => Math.min(examQuestions.length - 1, i + 1))
                  }
                  className="px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                >
                  Selanjutnya
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500 py-10 text-center">
              Belum ada butir soal pada jadwal ujian ini.
            </p>
          )}
        </section>

        {/* Navigation Grid Sidebar */}
        <aside className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Navigasi Nomor Soal
            </h2>
            <span className="text-xs font-mono font-bold text-blue-700">
              {answeredCount}/{examQuestions.length} Terjawab
            </span>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {examQuestions.map((q, idx) => {
              const active = idx === currentIdx;
              const done = isAnswered(q);
              const isFlag = flagged[q.id];
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  className={`h-10 rounded-xl font-mono text-xs font-bold border transition-all cursor-pointer ${
                    active
                      ? 'bg-blue-700 text-white border-blue-700 ring-2 ring-blue-300'
                      : isFlag
                      ? 'bg-amber-100 text-amber-900 border-amber-300'
                      : done
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </aside>
      </main>

      <ConfirmModal
        open={submitModalOpen}
        title="Kumpulkan Jawaban Ujian?"
        message={`Anda telah menjawab ${answeredCount} dari ${examQuestions.length} soal. Setelah dikumpulkan, jawaban tidak dapat diubah lagi.`}
        variant="primary"
        confirmLabel="Ya, Kumpulkan Sekarang"
        onConfirm={() => {
          submitStudentExam(exam.id, student.id, answers, startTime, 'Completed', 0);
          setSubmitModalOpen(false);
        }}
        onCancel={() => setSubmitModalOpen(false)}
      />
    </div>
  );
};
