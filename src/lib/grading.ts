import type { EditionData, EditionOption } from './genrank-api';

/** AI 눈치 등급 — 수능처럼 1등급이 가장 높습니다. 5문항 기준. */
export interface GradeBand {
  rank: number;
  title: string;
  /** 5문항 기준 정답 수 하한 */
  minCorrect: number;
  maxCorrect: number;
  comment: string;
}

export const GRADE_BANDS: GradeBand[] = [
  { rank: 1, minCorrect: 5, maxCorrect: 5, title: 'AI 통역사', comment: 'AI 6곳이 무엇을 가장 많이 추천할지 그대로 읽어 냈습니다.' },
  { rank: 2, minCorrect: 4, maxCorrect: 4, title: 'AI 눈치 상', comment: '한 문제만 빼고 다 맞혔습니다. 이번 주 AI의 취향을 꿰고 있네요.' },
  { rank: 3, minCorrect: 3, maxCorrect: 3, title: '평균', comment: '딱 평균입니다. 해설을 읽으면 다음 주엔 더 맞힐 수 있습니다.' },
  { rank: 4, minCorrect: 2, maxCorrect: 2, title: '아직 사람', comment: 'AI는 광고보다 입소문을 더 많이 읽습니다. 해설에서 이유를 확인해 보세요.' },
  { rank: 5, minCorrect: 0, maxCorrect: 1, title: '알고 보면 김칫국', comment: '김칫국 드셨습니다. 오답노트로 이번 주 AI의 1위를 다시 확인해 보세요.' },
];

export function gradeFor(correctCount: number, total = 5): GradeBand {
  if (total <= 0) return GRADE_BANDS[GRADE_BANDS.length - 1];
  const ratio = correctCount / total;
  if (ratio >= 1) return GRADE_BANDS[0];
  if (ratio >= 0.8) return GRADE_BANDS[1];
  if (ratio >= 0.6) return GRADE_BANDS[2];
  if (ratio >= 0.4) return GRADE_BANDS[3];
  return GRADE_BANDS[4];
}

/** 등급 사다리 (성적표 아래 표시): 각 등급의 5문항 기준 정답 수 범위 */
export function gradeLadder(total = 5): { rank: number; title: string; rangeLabel: string }[] {
  const toCorrect = (minRatio: number, maxRatio: number) => {
    const lo = Math.ceil(minRatio * total - 1e-9);
    const hi = Math.floor(maxRatio * total + 1e-9);
    const clampedLo = Math.max(0, Math.min(total, lo));
    const clampedHi = Math.max(0, Math.min(total, hi));
    return { lo: clampedLo, hi: clampedHi };
  };
  const bounds: [number, number][] = [
    [1, 1],
    [0.8, 0.999999],
    [0.6, 0.799999],
    [0.4, 0.599999],
    [0, 0.399999],
  ];
  return GRADE_BANDS.map((b, i) => {
    const [minR, maxR] = bounds[i];
    const { lo, hi } = toCorrect(minR, maxR);
    const rangeLabel = lo === hi ? `${lo}문항` : `${lo}~${hi}문항`;
    return { rank: b.rank, title: b.title, rangeLabel };
  });
}

export interface GradedItem {
  questionId: string;
  number: number;
  points: number;
  selectedOptionId: string | null;
  selectedOption: EditionOption | null;
  correctOptionId: string;
  correctOption: EditionOption;
  isCorrect: boolean;
  earned: number;
}

export interface ExamResult {
  editionSlug: string;
  editionId: string;
  weekStart: string;
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  score: number;
  maxScore: number;
  grade: GradeBand;
  items: GradedItem[];
  wrongNumbers: number[];
  unansweredNumbers: number[];
}

export type AnswerMap = Record<string, string | null | undefined>;

export function gradeExam(edition: EditionData, answers: AnswerMap): ExamResult {
  const items: GradedItem[] = edition.questions.map((q) => {
    const raw = answers[q.id] ?? null;
    const selectedOptionId = raw !== null && q.options.some((o) => o.id === raw) ? raw : null;
    const selectedOption = selectedOptionId ? q.options.find((o) => o.id === selectedOptionId) ?? null : null;
    const correctOption = q.options.find((o) => o.id === q.answerOptionId);
    if (!correctOption) throw new Error(`문항 ${q.number}에 정답 보기(${q.answerOptionId})가 없습니다`);
    const isCorrect = selectedOptionId === q.answerOptionId;
    return {
      questionId: q.id,
      number: q.number,
      points: q.points,
      selectedOptionId,
      selectedOption,
      correctOptionId: q.answerOptionId,
      correctOption,
      isCorrect,
      earned: isCorrect ? q.points : 0,
    };
  });
  const correctCount = items.filter((i) => i.isCorrect).length;
  const score = items.reduce((sum, i) => sum + i.earned, 0);
  const maxScore = items.reduce((sum, i) => sum + i.points, 0);
  return {
    editionSlug: edition.slug,
    editionId: edition.editionId,
    weekStart: edition.weekStart,
    totalQuestions: items.length,
    answeredCount: items.filter((i) => i.selectedOptionId !== null).length,
    correctCount,
    score,
    maxScore,
    grade: gradeFor(correctCount, items.length),
    items,
    wrongNumbers: items.filter((i) => !i.isCorrect && i.selectedOptionId !== null).map((i) => i.number),
    unansweredNumbers: items.filter((i) => i.selectedOptionId === null).map((i) => i.number),
  };
}
