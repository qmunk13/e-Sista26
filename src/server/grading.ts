import type { AnswerDetailItem, AnswerMap, JodohPair, Question } from '../types/sistaku.ts';

export function stripHtml(str: unknown): string {
  return String(str ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeText(str: unknown): string {
  return stripHtml(str).toLowerCase();
}

/**
 * Unwraps quirky PG_KOMPLEKS keys from Excel, e.g.:
 * '["[\"Dialek Betawi\"","\"Arsitektur Rumah Kebaya\"]"]'
 * or '["A", "C"]' or 'A, C' or array of strings.
 */
export function parsePgKompleksKey(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    const joined = raw.map(String).join(',');
    if (raw.length > 0 && typeof raw[0] === 'string' && raw[0].trim().startsWith('[')) {
      try {
        const reparsed = JSON.parse(joined);
        if (Array.isArray(reparsed)) return reparsed.map((v) => String(v));
      } catch {
        // fallback below
      }
    }
    return raw
      .map((item) =>
        String(item)
          .replace(/^\[?"?|"?\]?$/g, '')
          .replace(/\\"/g, '"')
          .replace(/^"|"$/g, '')
          .trim()
      )
      .filter(Boolean);
  }

  const str = String(raw ?? '').trim();
  if (!str) return [];

  try {
    const parsed = JSON.parse(str);
    if (Array.isArray(parsed)) {
      return parsePgKompleksKey(parsed);
    }
    if (typeof parsed === 'string') {
      return parsePgKompleksKey(parsed);
    }
  } catch {
    // try comma split
  }

  return str
    .split(',')
    .map((s) => s.replace(/^["'\[\s]+|["'\]\s]+$/g, '').trim())
    .filter(Boolean);
}

export function extractAnswer(rawAns: unknown): unknown {
  if (rawAns && typeof rawAns === 'object' && !Array.isArray(rawAns) && 'answer' in rawAns) {
    return (rawAns as { answer: unknown }).answer;
  }
  return rawAns;
}

function normalizePairMap(raw: unknown): Record<string, string> {
  const map: Record<string, string> = {};
  if (!raw) return map;
  let parsed = raw;
  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return map;
    }
  }
  if (Array.isArray(parsed)) {
    for (const item of parsed) {
      if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        const q = stripHtml(obj.q ?? obj.question ?? obj.key ?? '').toLowerCase();
        const a = stripHtml(obj.a ?? obj.answer ?? obj.value ?? '').toLowerCase();
        if (q) map[q] = a;
      }
    }
  } else if (typeof parsed === 'object') {
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      const ck = stripHtml(k).toLowerCase();
      const cv = stripHtml(v).toLowerCase();
      if (ck) map[ck] = cv;
    }
  }
  return map;
}

export function evaluateExamSubmission(
  questions: Question[],
  answers: AnswerMap
): {
  score: number;
  totalPoints: number;
  maxPoints: number;
  details: AnswerDetailItem[];
} {
  let objectivePoints = 0;
  let maxPoints = 0;
  let maxEssayPoints = 0;
  const details: AnswerDetailItem[] = [];

  const letters = ['A', 'B', 'C', 'D', 'E', 'F'];

  questions.forEach((q, idx) => {
    const weight = Number.isFinite(q.point) && q.point > 0 ? q.point : 10;
    maxPoints += weight;
    const rawUserAns = extractAnswer(answers[q.questionID]);

    let earned = 0;
    let isCorrect = false;
    let isPartial = false;
    let studentDisplay = '—';
    let correctDisplay = '—';

    if (q.type === 'PG') {
      const opts = Array.isArray(q.options) ? (q.options as string[]) : [];
      const cleanKey = String(q.correctAnswer ?? '').trim();
      const keyIdx = letters.indexOf(cleanKey.toUpperCase());
      const expectedText =
        keyIdx !== -1 && opts[keyIdx] !== undefined ? stripHtml(opts[keyIdx]) : stripHtml(cleanKey);

      correctDisplay = expectedText || cleanKey || '—';
      studentDisplay = rawUserAns ? stripHtml(rawUserAns) : '—';

      if (studentDisplay !== '—' && normalizeText(studentDisplay) === normalizeText(expectedText) && expectedText !== '') {
        earned = weight;
        isCorrect = true;
      }
    } else if (q.type === 'PG_KOMPLEKS') {
      const opts = Array.isArray(q.options) ? (q.options as string[]) : [];
      const keyArr = parsePgKompleksKey(q.correctAnswer);

      const resolvedKeys = keyArr
        .map((k) => {
          const upper = k.trim().toUpperCase();
          const kIdx = letters.indexOf(upper);
          if (kIdx !== -1 && opts[kIdx] !== undefined) {
            return stripHtml(opts[kIdx]);
          }
          return stripHtml(k);
        })
        .filter(Boolean);

      const userArr: string[] = Array.isArray(rawUserAns)
        ? rawUserAns.map((u) => stripHtml(u)).filter(Boolean)
        : typeof rawUserAns === 'string' && rawUserAns.trim()
          ? parsePgKompleksKey(rawUserAns).map((u) => stripHtml(u)).filter(Boolean)
          : [];

      correctDisplay = resolvedKeys.join(', ') || '—';
      studentDisplay = userArr.join(', ') || '—';

      const normKeys = resolvedKeys.map((k) => k.toLowerCase());
      const normUser = Array.from(new Set(userArr.map((u) => u.toLowerCase())));

      let matchCount = 0;
      let wrongCount = 0;
      for (const u of normUser) {
        if (normKeys.includes(u)) matchCount++;
        else wrongCount++;
      }

      if (wrongCount === 0 && matchCount > 0 && normKeys.length > 0) {
        earned = (matchCount / normKeys.length) * weight;
        isCorrect = matchCount === normKeys.length;
        isPartial = matchCount < normKeys.length;
      }
    } else if (q.type === 'BS') {
      const statements = Array.isArray(q.options) ? (q.options as string[]) : [];
      let keyObj: Record<string, string> = {};
      if (typeof q.correctAnswer === 'string') {
        try {
          keyObj = JSON.parse(q.correctAnswer);
        } catch {
          keyObj = { '0': q.correctAnswer };
        }
      } else if (q.correctAnswer && typeof q.correctAnswer === 'object') {
        keyObj = q.correctAnswer as Record<string, string>;
      }

      let userObj: Record<string, string> = {};
      if (rawUserAns && typeof rawUserAns === 'object' && !Array.isArray(rawUserAns)) {
        userObj = rawUserAns as Record<string, string>;
      } else if (typeof rawUserAns === 'string' && rawUserAns.trim()) {
        try {
          userObj = JSON.parse(rawUserAns);
        } catch {
          userObj = { '0': rawUserAns };
        }
      }

      const keyEntries = Object.entries(keyObj);
      const totalRows = keyEntries.length;
      let matches = 0;

      const sParts: string[] = [];
      const kParts: string[] = [];

      keyEntries.forEach(([kIdx, kVal]) => {
        const label = statements[Number(kIdx)] ? `${stripHtml(statements[Number(kIdx)]).slice(0, 32)}…` : `#${Number(kIdx) + 1}`;
        const uVal = String(userObj[kIdx] ?? '—').trim();
        sParts.push(`${label}: ${uVal}`);
        kParts.push(`${label}: ${kVal}`);

        const kn = String(kVal).trim().toLowerCase();
        const un = uVal.toLowerCase();
        if (
          kn === un ||
          (kn === 'benar' && un === 'sesuai') ||
          (kn === 'salah' && un === 'tidak sesuai')
        ) {
          matches++;
        }
      });

      studentDisplay = sParts.join(' | ') || '—';
      correctDisplay = kParts.join(' | ') || '—';

      if (totalRows > 0) {
        earned = (matches / totalRows) * weight;
        isCorrect = matches === totalRows;
        isPartial = matches > 0 && matches < totalRows;
      }
    } else if (q.type === 'JODOH') {
      const rawPairs = Array.isArray(q.options) ? (q.options as JodohPair[]) : [];
      const activePairs = rawPairs.filter((p) => stripHtml(p?.q).trim() !== '');
      const keyMap = normalizePairMap(activePairs.length > 0 ? activePairs : q.correctAnswer);
      const stuMap = normalizePairMap(rawUserAns);

      const keyEntries = Object.entries(keyMap);
      let matches = 0;
      keyEntries.forEach(([k, v]) => {
        if (stuMap[k] && stuMap[k] === v) matches++;
      });

      correctDisplay = activePairs.map((p) => `${stripHtml(p.q)} → ${stripHtml(p.a)}`).join(' | ') || '—';
      if (rawUserAns && typeof rawUserAns === 'object') {
        studentDisplay =
          Object.entries(rawUserAns as Record<string, string>)
            .filter(([k]) => stripHtml(k).trim() !== '')
            .map(([k, v]) => `${stripHtml(k)} → ${stripHtml(v)}`)
            .join(' | ') || '—';
      }

      if (keyEntries.length > 0) {
        earned = (matches / keyEntries.length) * weight;
        isCorrect = matches === keyEntries.length;
        isPartial = matches > 0 && matches < keyEntries.length;
      }
    } else if (q.type === 'Isian') {
      const cleanStudent = normalizeText(rawUserAns);
      const cleanKey = normalizeText(q.correctAnswer);
      studentDisplay = rawUserAns ? stripHtml(rawUserAns) : '—';
      correctDisplay = q.correctAnswer ? stripHtml(q.correctAnswer) : '—';

      if (cleanStudent && cleanKey) {
        // Exact match or keyword subset if long rubric answer
        if (cleanStudent === cleanKey) {
          earned = weight;
          isCorrect = true;
        }
      }
    } else if (q.type === 'Esai') {
      maxEssayPoints += weight;
      studentDisplay = rawUserAns ? stripHtml(rawUserAns) : '—';
      correctDisplay = q.correctAnswer ? stripHtml(q.correctAnswer) : '(Penilaian Manual Guru)';
      // Manual essay score is stored globally on answers._manual_essay_score
    }

    if (q.type !== 'Esai') {
      objectivePoints += earned;
    }

    details.push({
      no: idx + 1,
      questionID: q.questionID,
      type: q.type,
      content: q.content,
      imageURL: q.imageURL,
      studentAnswerDisplay: studentDisplay,
      correctAnswerDisplay: correctDisplay,
      isCorrect,
      isPartial,
      earnedPoint: Math.round(earned * 100) / 100,
      maxPoint: weight,
    });
  });

  const manualEssayScore =
    typeof answers._manual_essay_score === 'number' && Number.isFinite(answers._manual_essay_score)
      ? Math.max(0, Math.min(maxEssayPoints || answers._manual_essay_score, answers._manual_essay_score))
      : 0;

  const totalPoints = objectivePoints + manualEssayScore;
  const score = maxPoints > 0 ? Math.round((totalPoints / maxPoints) * 100) : 0;

  return {
    score,
    totalPoints: Math.round(totalPoints * 100) / 100,
    maxPoints,
    details,
  };
}
