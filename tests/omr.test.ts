import { describe, expect, it } from 'vitest';
import {
  createOmrState,
  omrReducer,
  answeredCount,
  isComplete,
  nextUnansweredIndex,
  currentQuestionId,
  toAnswerMap,
  markedIds,
} from '@/lib/omr';

const IDS = ['q1', 'q2', 'q3', 'q4', 'q5'];

describe('OMR 답안지 상태', () => {
  it('초기 상태: 5문항, 모두 빈칸, 1번 문항부터', () => {
    const s = createOmrState(IDS);
    expect(s.questionIds).toEqual(IDS);
    expect(s.currentIndex).toBe(0);
    expect(answeredCount(s)).toBe(0);
    expect(isComplete(s)).toBe(false);
    expect(currentQuestionId(s)).toBe('q1');
  });

  it('마킹하면 그 문항만 채워진다', () => {
    let s = createOmrState(IDS);
    s = omrReducer(s, { type: 'select', questionId: 'q1', optionId: '3' });
    expect(s.answers.q1).toBe('3');
    expect(answeredCount(s)).toBe(1);
    expect(markedIds(s, '3')).toEqual(['q1']);
  });

  it('같은 문항을 다시 마킹하면 덮어쓴다 (수정 가능)', () => {
    let s = createOmrState(IDS);
    s = omrReducer(s, { type: 'select', questionId: 'q2', optionId: '1' });
    s = omrReducer(s, { type: 'select', questionId: 'q2', optionId: '4' });
    expect(s.answers.q2).toBe('4');
    expect(answeredCount(s)).toBe(1);
  });

  it('지우개(clear)로 비운다', () => {
    let s = createOmrState(IDS);
    s = omrReducer(s, { type: 'select', questionId: 'q1', optionId: '2' });
    s = omrReducer(s, { type: 'clear', questionId: 'q1' });
    expect(s.answers.q1).toBeNull();
    expect(answeredCount(s)).toBe(0);
  });

  it('없는 문항/없는 동작은 상태를 바꾸지 않는다', () => {
    const s = createOmrState(IDS);
    expect(omrReducer(s, { type: 'select', questionId: 'q9', optionId: '1' })).toBe(s);
    expect(omrReducer(s, { type: 'clear', questionId: 'q1' })).toBe(s);
    expect(omrReducer(s, { type: 'goTo', index: 0 })).toBe(s);
  });

  it('문항 이동: goTo / next / prev 는 0~4 범위로 제한된다', () => {
    let s = createOmrState(IDS);
    s = omrReducer(s, { type: 'goTo', index: 3 });
    expect(currentQuestionId(s)).toBe('q4');
    s = omrReducer(s, { type: 'next' });
    expect(currentQuestionId(s)).toBe('q5');
    s = omrReducer(s, { type: 'next' });
    expect(s.currentIndex).toBe(4);
    s = omrReducer(s, { type: 'prev' });
    s = omrReducer(s, { type: 'prev' });
    expect(s.currentIndex).toBe(2);
    s = omrReducer(s, { type: 'goTo', index: -5 });
    expect(s.currentIndex).toBe(0);
    s = omrReducer(s, { type: 'goTo', index: 99 });
    expect(s.currentIndex).toBe(4);
  });

  it('다음 빈칸 찾기: 중간의 빈칸 → 없으면 처음 쪽 빈칸 → 다 채웠으면 -1', () => {
    let s = createOmrState(IDS);
    s = omrReducer(s, { type: 'select', questionId: 'q1', optionId: '1' });
    s = omrReducer(s, { type: 'select', questionId: 'q2', optionId: '1' });
    s = omrReducer(s, { type: 'select', questionId: 'q4', optionId: '1' });
    expect(nextUnansweredIndex(s, 2)).toBe(2);
    s = omrReducer(s, { type: 'select', questionId: 'q3', optionId: '1' });
    expect(nextUnansweredIndex(s, 2)).toBe(4);
    s = omrReducer(s, { type: 'select', questionId: 'q5', optionId: '1' });
    expect(nextUnansweredIndex(s, 0)).toBe(-1);
    expect(isComplete(s)).toBe(true);
  });

  it('초기 답안을 주면 그대로 채워진다', () => {
    const s = createOmrState(IDS, { q1: '3', q3: '2', q5: null });
    expect(s.answers).toEqual({ q1: '3', q2: null, q3: '2', q4: null, q5: null });
    expect(answeredCount(s)).toBe(2);
  });

  it('toAnswerMap은 순수 객체 복사본을 돌려준다', () => {
    let s = createOmrState(IDS);
    s = omrReducer(s, { type: 'select', questionId: 'q1', optionId: '4' });
    const map = toAnswerMap(s);
    expect(map).toEqual({ q1: '4', q2: null, q3: null, q4: null, q5: null });
    map.q1 = null;
    expect(s.answers.q1).toBe('4');
  });
});
