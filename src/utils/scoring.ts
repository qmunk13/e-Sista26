import { ExamResponse, JodohPair, Question } from '../types/index';

export function stripHtml(str: unknown): string {
  return String(str ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export interface GradedQuestionDetail {
  no: number;
  id: string;
  type: Question['type'];
  question: string;
  image?: string;
  studentAnsDisplay: string;
  rawStudentAns: unknown;
  keyDisplay: string;
  pairs?: JodohPair[];
  point: number;
  maxPoint: number;
  isCorrect: boolean;
  isPartial: boolean;
  statusText: string;
}

export function getEssayScoresMap(response: ExamResponse, examQuestions: Question[]): Record<string, number> {
  const essayQuestions = examQuestions.filter(q => q.type === 'Esai');
  const existingMap = (response.answers._essay_scores as Record<string, number> | undefined) || {};
  const manualTotal =
    response.answers._manual_essay_score !== undefined && response.answers._manual_essay_score !== null
      ? Number(response.answers._manual_essay_score)
      : null;

  const result: Record<string, number> = {};
  if (Object.keys(existingMap).length > 0) {
    essayQuestions.forEach(q => {
      result[q.id] = Number(existingMap[q.id] || 0);
    });
    return result;
  }

  if (manualTotal !== null) {
    const totalW = essayQuestions.reduce((acc, q) => acc + (q.point || 10), 0);
    essayQuestions.forEach(q => {
      result[q.id] = totalW > 0 ? Number((((q.point || 10) / totalW) * manualTotal).toFixed(2)) : 0;
    });
  }
  return result;
}

export function hasPendingEssayGrading(response: ExamResponse, examQuestions: Question[]): boolean {
  if (response.status !== 'Completed') return false;
  const essayQuestions = examQuestions.filter(q => q.type === 'Esai');
  if (essayQuestions.length === 0) return false;
  const hasManualTotal =
    response.answers._manual_essay_score !== undefined && response.answers._manual_essay_score !== null;
  const hasPerQuestion =
    response.answers._essay_scores &&
    Object.keys(response.answers._essay_scores as Record<string, unknown>).length > 0;
  return !hasManualTotal && !hasPerQuestion;
}

export function gradeExamResponse(
  answers: Record<string, unknown>,
  examQuestions: Question[]
): {
  totalPoints: number;
  maxPoints: number;
  finalScore: number;
  objectivePoints: number;
  essayPoints: number;
  details: GradedQuestionDetail[];
} {
  let totalPoints = 0;
  let maxPoints = 0;
  let objectivePoints = 0;
  let essayPoints = 0;

  const essayQuestions = examQuestions.filter(q => q.type === 'Esai');
  const totalEssayWeight = essayQuestions.reduce((s, q) => s + (q.point || 10), 0);
  const perEssayMap = (answers._essay_scores as Record<string, number> | undefined) || null;
  const manualEssayTotal =
    answers._manual_essay_score !== undefined && answers._manual_essay_score !== null
      ? Number(answers._manual_essay_score)
      : null;

  const details: GradedQuestionDetail[] = examQuestions.map((q, idx) => {
    const weight = q.point > 0 ? Number(q.point) : 10;
    maxPoints += weight;
    const rawAns = answers[q.id];
    let point = 0;
    let isCorrect = false;
    let isPartial = false;
    let statusText = 'SALAH';
    let studentAnsDisplay = '-';
    let keyDisplay = q.key || '-';

    if (q.type === 'PG') {
      const opts = Array.isArray(q.options) ? (q.options as string[]) : [];
      const cleanUser = stripHtml(rawAns);
      const cleanKey = String(q.key || '').trim();
      const mapHuruf = ['A', 'B', 'C', 'D', 'E'];
      const keyIndex = mapHuruf.indexOf(cleanKey.toUpperCase());

      if (keyIndex !== -1 && opts[keyIndex]) {
        const correctText = stripHtml(opts[keyIndex]);
        keyDisplay = `${cleanKey.toUpperCase()}. ${stripHtml(opts[keyIndex])}`;
        if (cleanUser === correctText && correctText !== '') isCorrect = true;
      } else if (cleanUser !== '' && cleanUser === stripHtml(cleanKey)) {
        isCorrect = true;
        keyDisplay = cleanKey;
      }
      studentAnsDisplay = rawAns ? String(rawAns) : '(Tidak Dijawab)';
      if (isCorrect) {
        point = weight;
        statusText = 'BENAR';
      }
    } else if (q.type === 'PG_KOMPLEKS') {
      const opts = Array.isArray(q.options) ? (q.options as string[]) : [];
      let keyArr: string[] = [];
      try {
        const parsed = JSON.parse(q.key);
        keyArr = Array.isArray(parsed) ? parsed : [];
      } catch {
        keyArr = String(q.key || '')
          .split(',')
          .map(s => s.trim())
          .filter(Boolean);
      }

      const userArr = Array.isArray(rawAns)
        ? (rawAns as string[])
        : String(rawAns || '')
            .split(',')
            .map(s => s.trim())
            .filter(Boolean);

      const mapHuruf = ['A', 'B', 'C', 'D', 'E'];
      const realKeys = keyArr
        .map(k => {
          const i = mapHuruf.indexOf(k.trim().toUpperCase());
          return i !== -1 && opts[i] ? stripHtml(opts[i]) : stripHtml(k);
        })
        .filter(Boolean);

      const realUser = userArr.map(u => stripHtml(u)).filter(Boolean);
      let match = 0;
      let wrong = 0;
      realUser.forEach(u => {
        if (realKeys.includes(u)) match++;
        else wrong++;
      });

      if (wrong === 0 && match > 0 && realKeys.length > 0) {
        point = Number(((match / realKeys.length) * weight).toFixed(2));
        isCorrect = match === realKeys.length;
        isPartial = !isCorrect && point > 0;
        statusText = isCorrect ? 'BENAR' : 'BENAR SEBAGIAN';
      }
      studentAnsDisplay = userArr.length > 0 ? userArr.join(', ') : '(Tidak Dijawab)';
      keyDisplay = realKeys.join(', ');
    } else if (q.type === 'BS') {
      let keyObj: Record<string, string> = {};
      try {
        keyObj = JSON.parse(q.key || '{}');
      } catch {
        keyObj = {};
      }
      const userObj =
        rawAns && typeof rawAns === 'object' && !Array.isArray(rawAns)
          ? (rawAns as Record<string, string>)
          : {};
      const totalRows = Object.keys(keyObj).length;
      if (totalRows > 0) {
        let match = 0;
        for (const k of Object.keys(keyObj)) {
          const kv = String(keyObj[k]).trim().toLowerCase();
          const uv = String(userObj[k] || '').trim().toLowerCase();
          if (kv === uv || (kv === 'benar' && uv === 'sesuai') || (kv === 'salah' && uv === 'tidak sesuai')) {
            match++;
          }
        }
        point = Number(((match / totalRows) * weight).toFixed(2));
        isCorrect = match === totalRows;
        isPartial = !isCorrect && point > 0;
        statusText = isCorrect ? 'BENAR' : isPartial ? 'BENAR SEBAGIAN' : 'SALAH';
      }
      const stmts = Array.isArray(q.options) ? (q.options as string[]) : [];
      studentAnsDisplay =
        Object.keys(userObj).length > 0
          ? stmts.map((s, i) => `${i + 1}. ${userObj[String(i)] || '-'}`).join(' | ')
          : '(Tidak Dijawab)';
      keyDisplay = stmts.map((s, i) => `${i + 1}. ${keyObj[String(i)] || '-'}`).join(' | ');
    } else if (q.type === 'JODOH') {
      const pairs = Array.isArray(q.options) ? (q.options as JodohPair[]).filter(p => p.q) : [];
      const userObj =
        rawAns && typeof rawAns === 'object' && !Array.isArray(rawAns)
          ? (rawAns as Record<string, string>)
          : {};
      if (pairs.length > 0) {
        let match = 0;
        pairs.forEach(p => {
          if (stripHtml(userObj[p.q]) === stripHtml(p.a)) match++;
        });
        point = Number(((match / pairs.length) * weight).toFixed(2));
        isCorrect = match === pairs.length;
        isPartial = !isCorrect && point > 0;
        statusText = isCorrect ? 'BENAR' : isPartial ? 'BENAR SEBAGIAN' : 'SALAH';
      }
      studentAnsDisplay =
        Object.keys(userObj).length > 0
          ? Object.entries(userObj)
              .map(([k, v]) => `${k} → ${v}`)
              .join(' | ')
          : '(Tidak Dijawab)';
      keyDisplay = pairs.map(p => `${p.q} → ${p.a}`).join(' | ');
    } else if (q.type === 'Esai') {
      studentAnsDisplay = rawAns ? String(rawAns) : '(Tidak Dijawab)';
      keyDisplay = q.key || 'Penilaian Guru';
      if (perEssayMap && perEssayMap[q.id] !== undefined) {
        point = Number(perEssayMap[q.id]);
        isCorrect = point > 0;
        statusText = `DINILAI (${point})`;
      } else if (manualEssayTotal !== null && totalEssayWeight > 0) {
        point = Number(((weight / totalEssayWeight) * manualEssayTotal).toFixed(2));
        isCorrect = point > 0;
        statusText = `DINILAI (${point})`;
      } else {
        point = 0;
        statusText = 'MENUNGGU KOREKSI';
      }
    }

    if (q.type === 'Esai') essayPoints += point;
    else objectivePoints += point;
    totalPoints += point;

    return {
      no: idx + 1,
      id: q.id,
      type: q.type,
      question: q.content,
      image: q.image,
      studentAnsDisplay,
      rawStudentAns: rawAns,
      keyDisplay,
      pairs: q.type === 'JODOH' ? (q.options as JodohPair[]) : undefined,
      point,
      maxPoint: weight,
      isCorrect,
      isPartial,
      statusText
    };
  });

  const finalScore = maxPoints > 0 ? Math.round((totalPoints / maxPoints) * 100) : 0;
  return {
    totalPoints: Number(totalPoints.toFixed(2)),
    maxPoints,
    finalScore,
    objectivePoints: Number(objectivePoints.toFixed(2)),
    essayPoints: Number(essayPoints.toFixed(2)),
    details
  };
}
