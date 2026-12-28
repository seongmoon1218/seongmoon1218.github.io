/** 성적표 공유 링크: /result/?w=2026-12-27&a=32413 (문항별 마킹, 0=빈칸) */

export interface SharedResultParams {
  week: string | null;
  code: string | null;
}

export function encodeAnswers(questionIds: string[], answers: Record<string, string | null | undefined>): string {
  return questionIds
    .map((id) => {
      const v = answers[id];
      if (v === null || v === undefined) return '0';
      const n = Number(v);
      return Number.isInteger(n) && n >= 1 && n <= 4 ? String(n) : '0';
    })
    .join('');
}

export function decodeAnswers(questionIds: string[], code: string): Record<string, string | null> | null {
  if (!/^[0-4]+$/.test(code)) return null;
  if (code.length !== questionIds.length) return null;
  const out: Record<string, string | null> = {};
  questionIds.forEach((id, i) => {
    const ch = code[i];
    out[id] = ch === '0' ? null : ch;
  });
  return out;
}

export function buildResultShareUrl(baseUrl: string, weekSlug: string, code: string): string {
  const base = baseUrl.replace(/\/+$/, '');
  return `${base}/result/?w=${encodeURIComponent(weekSlug)}&a=${encodeURIComponent(code)}`;
}

export function buildExamUrl(baseUrl: string, weekSlug?: string | null, hashQuestionId?: string | null): string {
  const base = baseUrl.replace(/\/+$/, '');
  const path = weekSlug ? `${base}/exam/${encodeURIComponent(weekSlug)}/` : `${base}/exam/`;
  return hashQuestionId ? `${path}#${hashQuestionId}` : path;
}

export function parseResultShareParams(search: string): SharedResultParams {
  const qs = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const week = qs.get('w');
  const code = qs.get('a');
  return {
    week: week && /^\d{4}-\d{2}-\d{2}$/.test(week) ? week : null,
    code: code && /^[0-4]{1,20}$/.test(code) ? code : null,
  };
}
