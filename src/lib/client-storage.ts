/** 브라우저에만 남는 응시 기록 (서버 전송 없음). localStorage 실패는 조용히 무시. */

export interface StoredResult {
  v: 1;
  editionSlug: string;
  editionId: string;
  weekStart: string;
  answers: Record<string, string | null>;
  submittedAt: string;
  elapsedSec: number;
  timedOut: boolean;
  nickname: string;
  examNo: string;
  /** 채점 요약 (홈의 '지난 응시' 표시용, 선택 필드) */
  correctCount?: number;
  totalQuestions?: number;
  score?: number;
  gradeRank?: number;
  gradeTitle?: string;
}

const RESULT_KEY = 'genrank-mock-exam:result:v1';
const HISTORY_KEY = 'genrank-mock-exam:history:v1';
const NICKNAME_KEY = 'genrank-mock-exam:nickname:v1';

function safeGet(storage: 'session' | 'local', key: string): string | null {
  try {
    const s = storage === 'session' ? window.sessionStorage : window.localStorage;
    return s.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(storage: 'session' | 'local', key: string, value: string): void {
  try {
    const s = storage === 'session' ? window.sessionStorage : window.localStorage;
    s.setItem(key, value);
  } catch {
    /* 저장 공간이 막혀 있어도 시험은 계속 진행된다 */
  }
}

export function newExamNo(): string {
  try {
    const buf = new Uint32Array(1);
    window.crypto.getRandomValues(buf);
    return String(1000 + (buf[0] % 9000));
  } catch {
    return String(1000 + Math.floor(Math.random() * 9000));
  }
}

export function loadNickname(): string {
  return safeGet('local', NICKNAME_KEY) ?? '';
}

export function saveNickname(name: string): void {
  safeSet('local', NICKNAME_KEY, name.trim().slice(0, 12));
}

export function saveResult(result: StoredResult): void {
  safeSet('session', RESULT_KEY, JSON.stringify(result));
  const history = loadHistory().filter(
    (h) => !(h.editionSlug === result.editionSlug && h.submittedAt === result.submittedAt),
  );
  history.unshift(result);
  safeSet('local', HISTORY_KEY, JSON.stringify(history.slice(0, 20)));
  saveNickname(result.nickname);
}

export function loadResult(): StoredResult | null {
  const raw = safeGet('session', RESULT_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredResult;
    if (!parsed || parsed.v !== 1 || typeof parsed.editionSlug !== 'string' || typeof parsed.answers !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function loadHistory(): StoredResult[] {
  const raw = safeGet('local', HISTORY_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as StoredResult[];
    return Array.isArray(parsed) ? parsed.filter((p) => p && p.v === 1) : [];
  } catch {
    return [];
  }
}
