import { describe, expect, it } from 'vitest';
import { encodeAnswers, decodeAnswers, buildResultShareUrl, buildExamUrl, parseResultShareParams } from '@/lib/share';

const IDS = ['q1', 'q2', 'q3', 'q4', 'q5'];

describe('성적표 공유 코드', () => {
  it('마킹을 문항 순서대로 숫자 5자리로 만든다 (0=빈칸)', () => {
    const code = encodeAnswers(IDS, { q1: '3', q2: '2', q3: null, q4: '3', q5: '4' });
    expect(code).toBe('32034');
  });

  it('빈칸·이상한 값은 0으로 인코딩한다', () => {
    expect(encodeAnswers(IDS, { q1: null, q2: undefined, q3: '9', q4: 'x', q5: '1' })).toBe('00001');
  });

  it('디코딩은 길이와 문자 범위를 검사한다', () => {
    expect(decodeAnswers(IDS, '32034')).toEqual({ q1: '3', q2: '2', q3: null, q4: '3', q5: '4' });
    expect(decodeAnswers(IDS, '3203')).toBeNull();
    expect(decodeAnswers(IDS, '320349')).toBeNull();
    expect(decodeAnswers(IDS, '32a34')).toBeNull();
    expect(decodeAnswers(IDS, '32099')).toBeNull();
  });

  it('인코딩 → 디코딩 왕복이 같다', () => {
    const answers = { q1: '1', q2: null, q3: '4', q4: '2', q5: '2' };
    expect(decodeAnswers(IDS, encodeAnswers(IDS, answers))).toEqual(answers);
  });

  it('공유 링크 형식: /result/?w=주차&a=답안코드', () => {
    expect(buildResultShareUrl('https://exam.example/', '2026-12-27', '32034')).toBe('https://exam.example/result/?w=2026-12-27&a=32034');
    expect(buildResultShareUrl('http://localhost:4173', '2027-01-03', '12345')).toBe('http://localhost:4173/result/?w=2027-01-03&a=12345');
  });

  it('시험지 링크 형식: 최신 /exam/, 주차별 /exam/{week}/, 문항 앵커', () => {
    expect(buildExamUrl('https://exam.example')).toBe('https://exam.example/exam/');
    expect(buildExamUrl('https://exam.example', '2026-12-27')).toBe('https://exam.example/exam/2026-12-27/');
    expect(buildExamUrl('https://exam.example', null, 'q3')).toBe('https://exam.example/exam/#q3');
  });

  it('공유 파라미터 파싱은 형식이 틀린 값을 버린다', () => {
    expect(parseResultShareParams('?w=2026-12-27&a=32034')).toEqual({ week: '2026-12-27', code: '32034' });
    expect(parseResultShareParams('w=bad&a=99')).toEqual({ week: null, code: null });
    expect(parseResultShareParams('')).toEqual({ week: null, code: null });
    expect(parseResultShareParams('?w=2026-12-27&a=3203499999999999999999')).toEqual({ week: '2026-12-27', code: null });
  });
});
