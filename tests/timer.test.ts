import { describe, expect, it } from 'vitest';
import {
  EXAM_DURATION_MS,
  remainingMs,
  formatClock,
  remainingRatio,
  isTimeUp,
  isHurry,
  elapsedSeconds,
} from '@/lib/timer';

describe('90초 타이머 계산', () => {
  const D = EXAM_DURATION_MS; // 90000
  const start = 1_000_000;

  it('시험 시간은 90초(90,000ms)다', () => {
    expect(D).toBe(90_000);
  });

  it('남은 시간은 경과에 따라 줄고 0~90초로 제한된다', () => {
    expect(remainingMs(start, start, D)).toBe(90_000);
    expect(remainingMs(start, start + 30_000, D)).toBe(60_000);
    expect(remainingMs(start, start + 89_999, D)).toBe(1);
    expect(remainingMs(start, start + 90_000, D)).toBe(0);
    expect(remainingMs(start, start + 200_000, D)).toBe(0);
    expect(remainingMs(start, start - 5_000, D)).toBe(90_000); // 시계가 조금 어긋나도 초과하지 않음
  });

  it('시계 표시는 올림 초 단위로 mm:ss', () => {
    expect(formatClock(90_000)).toBe('01:30');
    expect(formatClock(89_001)).toBe('01:30');
    expect(formatClock(89_000)).toBe('01:29');
    expect(formatClock(60_000)).toBe('01:00');
    expect(formatClock(9_500)).toBe('00:10');
    expect(formatClock(1)).toBe('00:01');
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(-5)).toBe('00:00');
  });

  it('진행 막대 비율은 1 → 0으로 줄어든다', () => {
    expect(remainingRatio(start, start, D)).toBe(1);
    expect(remainingRatio(start, start + 45_000, D)).toBeCloseTo(0.5, 5);
    expect(remainingRatio(start, start + 90_000, D)).toBe(0);
    expect(remainingRatio(start, start + 999_999, D)).toBe(0);
  });

  it('90초가 지나면 시간 종료다', () => {
    expect(isTimeUp(start, start + 89_999, D)).toBe(false);
    expect(isTimeUp(start, start + 90_000, D)).toBe(true);
    expect(isTimeUp(start, start + 90_001, D)).toBe(true);
  });

  it('남은 시간 10초 이하는 빨간 경고 상태다', () => {
    expect(isHurry(10_001)).toBe(false);
    expect(isHurry(10_000)).toBe(true);
    expect(isHurry(1)).toBe(true);
    expect(isHurry(0)).toBe(false);
  });

  it('경과 시간(초)은 0~90초로 제한된다', () => {
    expect(elapsedSeconds(start, start + 43_400, D)).toBe(43);
    expect(elapsedSeconds(start, start + 120_000, D)).toBe(90);
    expect(elapsedSeconds(start, start - 100, D)).toBe(0);
  });
});
