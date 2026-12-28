/** 90초 타이머의 순수 계산 (테스트 가능) */

export const EXAM_DURATION_MS = 90 * 1000;

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** 남은 시간 (ms). 시작 전(now < startedAt)이어도 duration을 넘지 않습니다. */
export function remainingMs(startedAtMs: number, nowMs: number, durationMs = EXAM_DURATION_MS): number {
  return clamp(durationMs - (nowMs - startedAtMs), 0, durationMs);
}

/** "01:30" — 올림 초 단위로 1초가 남아 있으면 00:01로 표시 */
export function formatClock(ms: number): string {
  const totalSec = Math.ceil(Math.max(0, ms) / 1000);
  const mm = Math.floor(totalSec / 60);
  const ss = totalSec % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

/** 남은 시간 비율 (0~1) — 진행 막대용 */
export function remainingRatio(startedAtMs: number, nowMs: number, durationMs = EXAM_DURATION_MS): number {
  if (durationMs <= 0) return 0;
  return remainingMs(startedAtMs, nowMs, durationMs) / durationMs;
}

export function isTimeUp(startedAtMs: number, nowMs: number, durationMs = EXAM_DURATION_MS): boolean {
  return nowMs - startedAtMs >= durationMs;
}

/** 남은 시간이 10초 이하인지 (빨간 펜 경고 상태) */
export function isHurry(ms: number): boolean {
  return ms <= 10000 && ms > 0;
}

/** 경과 시간(초) — 성적표에 기록 */
export function elapsedSeconds(startedAtMs: number, submittedAtMs: number, durationMs = EXAM_DURATION_MS): number {
  return Math.round(clamp(submittedAtMs - startedAtMs, 0, durationMs) / 1000);
}
