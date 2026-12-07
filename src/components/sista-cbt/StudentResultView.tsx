import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Clock, Lock, LogOut, XCircle } from 'lucide-react';
import { apiRequest, formatDateId } from './api.ts';
import { RichContent } from './SharedUI.tsx';

interface StudentResultDetail {
  questionID: string;
  type: string;
  content: string;
  studentAnswer: unknown;
  correctAnswer: unknown;
  isCorrect: boolean;
  earnedScore: number;
  maxScore: number;
}

interface MyResultPayload {
  success: boolean;
  hiddenByConfig?: boolean;
  responseID?: string;
  examID?: string;
  examSubject?: string;
  kkm?: number;
  studentID?: string;
  studentName?: string;
  studentClass?: string;
  score?: number;
  status?: string;
  submitTime?: string;
  hasEssay?: boolean;
  manualEssayScore?: number | null;
  details?: StudentResultDetail[];
}

export const StudentResultView: React.FC<{
  responseId: string;
  onLogout: () => void;
}> = ({ responseId, onLogout }) => {
  const [data, setData] = useState<MyResultPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg('');
    apiRequest<MyResultPayload>(`/api/exam-session/my-result/${encodeURIComponent(responseId)}`)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat hasil ujian.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [responseId]);

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto bg-white rounded-3xl border border-slate-200 p-10 text-center">
        <div className="w-9 h-9 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-xs font-bold text-slate-600">Memuat hasil ujian Anda...</p>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="max-w-xl mx-auto bg-white rounded-3xl border border-rose-200 p-8 text-center space-y-4">
        <XCircle className="w-10 h-10 text-rose-600 mx-auto" />
        <p className="text-sm font-bold text-slate-900">{errorMsg || 'Hasil ujian belum tersedia.'}</p>
        <button
          type="button"
          onClick={onLogout}
          className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Keluar</span>
        </button>
      </div>
    );
  }

  if (data.hiddenByConfig) {
    return (
      <div className="max-w-xl mx-auto bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-4 shadow-xs">
        <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-200">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-slate-900">Ujian Telah Dikumpulkan</h2>
          <p className="text-xs text-slate-600 mt-1">
            Terima kasih, <strong>{data.studentName}</strong> ({data.studentID}). Jawaban Anda untuk mata pelajaran{' '}
            <strong>{data.examSubject}</strong> telah tersimpan aman.
          </p>
        </div>
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center justify-center gap-2">
          <Lock className="w-4 h-4 shrink-0" />
          <span>Nilai akhir akan diumumkan oleh guru/proktor setelah proses verifikasi selesai.</span>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Keluar dari Sesi Ujian</span>
        </button>
      </div>
    );
  }

  const score = Number(data.score ?? 0);
  const kkm = Number(data.kkm ?? 75);
  const passed = score >= kkm;

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="bg-slate-900 text-white rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-sky-300">Ringkasan Hasil Ujian CBT</p>
          <h2 className="text-xl font-bold">{data.examSubject}</h2>
          <p className="text-xs text-slate-300">
            {data.studentName} ({data.studentID}) &bull; Kelas {data.studentClass || '-'}
          </p>
          <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>Dikumpulkan: {formatDateId(data.submitTime, true)}</span>
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">Nilai Akhir</p>
            <p className="text-3xl font-black tabular-nums">{score}</p>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold ${
                passed ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
              }`}
            >
              <Award className="w-3 h-3" />
              {passed ? `Tuntas (KKM ${kkm})` : `Belum Tuntas (KKM ${kkm})`}
            </span>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar</span>
          </button>
        </div>
      </div>

      {data.hasEssay && data.manualEssayScore == null && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
          Catatan: Ujian ini memuat soal esai. Nilai esai sedang menunggu pemeriksaan guru dan akan memperbarui total nilai secara otomatis.
        </div>
      )}

      {Array.isArray(data.details) && data.details.length > 0 && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Rincian Evaluasi Jawaban ({data.details.length} Soal)</h3>
          <div className="space-y-2.5">
            {data.details.map((d, idx) => (
              <div
                key={d.questionID || idx}
                className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700">
                    Soal #{idx + 1} ({d.type})
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums ${
                      d.isCorrect
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border border-rose-200'
                    }`}
                  >
                    {d.earnedScore}/{d.maxScore} Poin
                  </span>
                </div>
                <div className="text-xs text-slate-800">
                  <RichContent html={d.content} />
                </div>
                <div className="text-[11px] text-slate-600 grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-slate-200/70">
                  <div>
                    <span className="font-bold">Jawaban Anda: </span>
                    <span>{typeof d.studentAnswer === 'object' ? JSON.stringify(d.studentAnswer) : String(d.studentAnswer ?? '-')}</span>
                  </div>
                  <div>
                    <span className="font-bold">Kunci: </span>
                    <span>{typeof d.correctAnswer === 'object' ? JSON.stringify(d.correctAnswer) : String(d.correctAnswer ?? '-')}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
