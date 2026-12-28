import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { parseEdition } from '@/lib/genrank-api';
import { GRADE_BANDS, gradeFor, gradeLadder, gradeExam } from '@/lib/grading';

const edition = parseEdition(JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public/data/latest-edition.json'), 'utf8')));

function answersWithCorrect(count: number): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  edition.questions.forEach((q, i) => {
    if (i < count) {
      out[q.id] = q.answerOptionId;
    } else {
      const wrong = q.options.find((o) => o.id !== q.answerOptionId)!;
      out[q.id] = wrong.id;
    }
  });
  return out;
}

describe('AI 눈치 등급 (1~5등급, 1등급이 가장 높음)', () => {
  it('정답 수 → 등급 매핑이 요강과 같다', () => {
    expect(gradeFor(5, 5)).toMatchObject({ rank: 1, title: 'AI 통역사' });
    expect(gradeFor(4, 5)).toMatchObject({ rank: 2, title: 'AI 눈치 상' });
    expect(gradeFor(3, 5)).toMatchObject({ rank: 3, title: '평균' });
    expect(gradeFor(2, 5)).toMatchObject({ rank: 4, title: '아직 사람' });
    expect(gradeFor(1, 5)).toMatchObject({ rank: 5, title: '알고 보면 김칫국' });
    expect(gradeFor(0, 5)).toMatchObject({ rank: 5, title: '알고 보면 김칫국' });
  });

  it('등급은 5단계이고 각 등급에 코멘트가 있다', () => {
    expect(GRADE_BANDS).toHaveLength(5);
    expect(GRADE_BANDS.map((b) => b.rank)).toEqual([1, 2, 3, 4, 5]);
    expect(GRADE_BANDS.every((b) => b.comment.length > 5)).toBe(true);
  });

  it('등급 사다리는 5문항 기준 정답 수 범위를 덮는다', () => {
    const ladder = gradeLadder(5);
    expect(ladder.map((l) => l.rangeLabel)).toEqual(['5문항', '4문항', '3문항', '2문항', '0~1문항']);
  });

  it('문항 수가 달라도 비율로 등급을 매긴다', () => {
    expect(gradeFor(10, 10).rank).toBe(1);
    expect(gradeFor(8, 10).rank).toBe(2);
    expect(gradeFor(0, 10).rank).toBe(5);
  });
});

describe('채점', () => {
  it('5문항 만점이면 100점·1등급이다', () => {
    const r = gradeExam(edition, answersWithCorrect(5));
    expect(r.correctCount).toBe(5);
    expect(r.score).toBe(100);
    expect(r.maxScore).toBe(100);
    expect(r.grade.rank).toBe(1);
    expect(r.wrongNumbers).toEqual([]);
    expect(r.unansweredNumbers).toEqual([]);
  });

  it('4문항 정답이면 80점·2등급, 틀린 문항 번호를 기록한다', () => {
    const r = gradeExam(edition, answersWithCorrect(4));
    expect(r.score).toBe(80);
    expect(r.grade.rank).toBe(2);
    expect(r.grade.title).toBe('AI 눈치 상');
    expect(r.wrongNumbers).toEqual([5]);
    expect(r.items[4].isCorrect).toBe(false);
    expect(r.items[4].selectedOption?.id).not.toBe(edition.questions[4].answerOptionId);
  });

  it('빈칸은 오답 처리되고 unansweredNumbers에 남는다', () => {
    const answers = answersWithCorrect(3);
    answers[edition.questions[3].id] = null;
    delete answers[edition.questions[4].id];
    const r = gradeExam(edition, answers);
    expect(r.correctCount).toBe(3);
    expect(r.answeredCount).toBe(3);
    expect(r.unansweredNumbers).toEqual([4, 5]);
    expect(r.wrongNumbers).toEqual([]);
    expect(r.score).toBe(60);
    expect(r.grade.rank).toBe(3);
  });

  it('보기에 없는 이상한 값은 빈칸으로 처리한다', () => {
    const r = gradeExam(edition, { [edition.questions[0].id]: '9' });
    expect(r.answeredCount).toBe(0);
    expect(r.unansweredNumbers).toEqual([1, 2, 3, 4, 5]);
    expect(r.score).toBe(0);
    expect(r.grade.rank).toBe(5);
  });

  it('해설용 정보: 정답 보기와 내가 고른 보기를 돌려준다', () => {
    const r = gradeExam(edition, answersWithCorrect(4));
    const item = r.items[0];
    const q0 = edition.questions[0];
    const correct0 = q0.options.find((o) => o.id === q0.answerOptionId)!;
    expect(item.correctOption.brand).toBe(correct0.brand);
    expect(item.correctOption.score).toBe(correct0.score);
    expect(item.selectedOption).not.toBeNull();
    expect(item.earned).toBe(20);
    expect(item.points).toBe(20);
  });
});
