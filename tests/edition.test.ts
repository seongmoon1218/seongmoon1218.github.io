import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  parseEdition,
  parseEditionIndex,
  buildIndexEntry,
  EditionParseError,
  weekStartForDate,
  weekNumberFor,
  editionIdFor,
  koreanWeekLabel,
  formatKoreanDate,
  weekRange,
  formatScore,
  buildCategoryUrl,
  stableShuffle,
  GENRANK_ATTRIBUTION,
} from '@/lib/genrank-api';

const root = process.cwd();
const latestJson = JSON.parse(fs.readFileSync(path.join(root, 'public/data/latest-edition.json'), 'utf8'));
const indexJson = JSON.parse(fs.readFileSync(path.join(root, 'public/data/editions/index.json'), 'utf8'));
// 초기 수동 검증 시드 에디션 (2026-53주) — 배포 에디션이 API live 로 갱신된 뒤에도 시드의 정직성 규칙을 계속 검증한다.
const seedJson = JSON.parse(fs.readFileSync(path.join(root, 'tests/fixtures/seed-edition-2026-53.json'), 'utf8'));

describe('주차 계산 (GenRank 주: 일요일 00:00 KST 시작)', () => {
  it('날짜의 주 시작 일요일(KST)을 구한다', () => {
    expect(weekStartForDate(new Date('2026-12-27T00:00:00+09:00'))).toBe('2026-12-27');
    expect(weekStartForDate(new Date('2026-12-30T12:00:00+09:00'))).toBe('2026-12-27');
    expect(weekStartForDate(new Date('2027-01-02T23:59:59+09:00'))).toBe('2026-12-27');
    expect(weekStartForDate(new Date('2027-01-03T00:00:01+09:00'))).toBe('2027-01-03');
    // KST 경계: UTC로는 12/26 15:00 → KST 12/27 00:00 (일요일)
    expect(weekStartForDate(new Date('2026-12-26T15:00:00Z'))).toBe('2026-12-27');
    expect(weekStartForDate(new Date('2026-12-26T14:59:59Z'))).toBe('2026-12-20');
  });

  it('일요일 시작 주 번호: 2026-12-27은 53주차다', () => {
    expect(weekNumberFor('2026-12-27')).toBe(53);
    expect(weekNumberFor('2026-01-04')).toBe(2);
    expect(weekNumberFor('2027-01-03')).toBe(2);
    expect(weekNumberFor('2027-12-26')).toBe(53);
    expect(weekNumberFor('2026-12-20')).toBe(52);
  });

  it('회차 id는 YYYY-WW 형식이다', () => {
    expect(editionIdFor('2026-12-27')).toBe('2026-53');
    expect(editionIdFor('2027-01-03')).toBe('2027-02');
  });

  it('주 라벨과 날짜 표기', () => {
    expect(koreanWeekLabel('2026-12-27')).toBe('2026년 12월 넷째 주');
    expect(koreanWeekLabel('2026-12-06')).toBe('2026년 12월 첫째 주');
    expect(formatKoreanDate('2026-12-27')).toBe('2026년 12월 27일 (일)');
    expect(weekRange('2026-12-27')).toEqual({ start: '2026-12-27', end: '2027-01-02' });
  });

  it('점수·링크·셔플 보조 함수', () => {
    expect(formatScore(91.5)).toBe('91.5');
    expect(formatScore(78)).toBe('78.0');
    expect(formatScore(null)).toBe('—');
    expect(buildCategoryUrl('products-food-condiments')).toBe('https://www.genrank.com/ko-kr/c/products-food-condiments');
    const a = stableShuffle([1, 2, 3, 4], 'seed-A');
    const b = stableShuffle([1, 2, 3, 4], 'seed-A');
    expect(a).toEqual(b);
    expect(a.slice().sort()).toEqual([1, 2, 3, 4]);
  });
});

describe('시드 에디션 (2026-53주) 검증 — 초기 수동 검증본(fixture)', () => {
  const edition = parseEdition(seedJson);

  it('스키마를 통과하고 5문항·90초 기준의 메타를 갖는다', () => {
    expect(edition.editionId).toBe('2026-53');
    expect(edition.weekStart).toBe('2026-12-27');
    expect(edition.weekEnd).toBe('2027-01-02');
    expect(edition.editionDate).toBe('2026-12-27');
    expect(edition.methodologyVersion).toBe('v7.3');
    expect(edition.koreanWeekLabel).toBe('2026년 12월 넷째 주');
    expect(edition.questions).toHaveLength(5);
    expect(edition.questions.reduce((s, q) => s + q.points, 0)).toBe(100);
    expect(edition.questions.every((q, i) => q.number === i + 1 && q.points === 20)).toBe(true);
  });

  it('출처 표기와 데모(시드) 표시가 있다', () => {
    expect(edition.source.attribution).toBe(GENRANK_ATTRIBUTION);
    expect(edition.source.attribution).toBe('출처: GenRank.com');
    expect(edition.dataSource).toBe('seed');
    expect(edition.isDemo).toBe(true);
  });

  it('문서로 확인된 2026-53주 통계를 담고 있다', () => {
    expect(edition.stats.aiServices).toHaveLength(6);
    expect(edition.stats.categoryCount).toBe(635);
    expect(edition.stats.questionCount).toBe(6551);
    expect(edition.stats.answerCount).toBe(39167);
    expect(edition.stats.verified).toBe(true);
  });

  it('모든 문항은 4지선다이고 정답 보기가 존재한다', () => {
    for (const q of edition.questions) {
      expect(q.options).toHaveLength(4);
      expect(q.options.map((o) => o.id)).toEqual(['1', '2', '3', '4']);
      expect(q.options.some((o) => o.id === q.answerOptionId)).toBe(true);
      expect(q.weekStart).toBe(edition.weekStart);
      expect(q.methodologyVersion).toBe(edition.methodologyVersion);
    }
  });

  it('정답은 모두 문서로 확인된 1위 브랜드다', () => {
    const answers = edition.questions.map((q) => q.options.find((o) => o.id === q.answerOptionId)!);
    expect(answers.map((o) => o.brand)).toEqual(['청정원', '농심 신라면', '스타벅스', 'CU', '청정원']);
    for (const a of answers) {
      expect(a.rank).toBe(1);
      expect(a.verified).toBe(true);
      expect(a.isSample).toBe(false);
    }
  });

  it('확인된 수치는 문서 값과 일치한다', () => {
    const q1 = edition.questions[0];
    expect(q1.categoryName).toBe('소스 및 조미료');
    expect(q1.categoryUrl).toBe('https://www.genrank.com/ko-kr/c/products-food-condiments');
    expect(q1.categoryBrands).toBe(401);
    expect(q1.categoryQuestions).toBe(8);
    expect(q1.options.find((o) => o.brand === '청정원')?.score).toBe(91.5);
    expect(q1.options.find((o) => o.brand === '샘표')?.score).toBe(78.0);
    expect(q1.options.find((o) => o.brand === '참소스')?.score).toBe(74.1);
    const q2 = edition.questions[1];
    expect(q2.options.find((o) => o.brand === '농심 신라면')?.score).toBe(120.2);
    expect(q2.options.find((o) => o.brand === '불닭볶음면')?.score).toBe(116.5);
    const q3 = edition.questions[2];
    expect(q3.options.find((o) => o.brand === '스타벅스')?.score).toBe(79.2);
    expect(q3.options.find((o) => o.brand === '모모스커피')?.score).toBe(79.1);
    expect(q3.options.find((o) => o.brand === '스타벅스')!.score! - q3.options.find((o) => o.brand === '모모스커피')!.score!).toBeCloseTo(0.1, 5);
  });

  it('샘플 보기에는 가짜 실측 수치가 없다 (score=null, isSample=true)', () => {
    const samples = edition.questions.flatMap((q) => q.options.filter((o) => o.isSample));
    expect(samples.length).toBeGreaterThan(0);
    for (const s of samples) {
      expect(s.verified).toBe(false);
      expect(s.score).toBeNull();
      expect(s.rank).toBeNull();
      expect(s.note).toBeTruthy();
    }
    // 모든 문항에 샘플 보기 표시가 있고, 인용 출처는 샘플로 명시된다
    expect(edition.questions.every((q) => q.hasSampleOptions)).toBe(true);
    expect(edition.questions.every((q) => q.citation?.isSample === true)).toBe(true);
  });

  it('질문형 문항(5번)은 실제 질문 문장을 가진다', () => {
    const q5 = edition.questions[4];
    expect(q5.kind).toBe('question');
    expect(q5.questionText).toBe('된장이나 고추장 맛있는 브랜드 추천해 줘');
    expect(q5.options.find((o) => o.id === q5.answerOptionId)?.brand).toBe('청정원');
    expect(q5.options.find((o) => o.brand === '해찬들')?.rank).toBe(2);
    expect(q5.options.find((o) => o.brand === '샘표')?.rank).toBe(3);
  });

  it('정답 위치가 매번 ①이 아니다 (4지선다 회전)', () => {
    const answerIds = edition.questions.map((q) => q.answerOptionId);
    expect(new Set(answerIds).size).toBeGreaterThan(1);
  });
});

describe('배포 최신 에디션 (public/data/latest-edition.json) 검증', () => {
  const edition = parseEdition(latestJson);

  it('아카이브 인덱스와 latest-edition이 같은 에디션을 가리킨다', () => {
    const index = parseEditionIndex(indexJson);
    expect(index.editions.length).toBeGreaterThanOrEqual(1);
    expect(index.editions[0].slug).toBe(edition.slug);
    expect(index.editions[0].editionId).toBe(edition.editionId);
    expect(index.editions[0].questionCount).toBe(edition.questions.length);
    expect(buildIndexEntry(edition)).toEqual(index.editions[0]);
  });

  it('GenRank API v2 live 에디션이면 모든 보기·인용·카테고리 링크가 실측값이다', () => {
    if (edition.dataSource !== 'live') return; // 초기 시드 상태에서도 통과
    expect(edition.isDemo).toBe(false);
    expect(edition.source.attribution).toBe(GENRANK_ATTRIBUTION);
    expect(edition.stats.verified).toBe(true);
    expect(edition.stats.aiServices).toHaveLength(6);
    if (edition.editionId === '2026-53') {
      // 2026-12-28 API 생성 시점의 서버 값 (응답 JSON 그대로)
      expect(edition.stats.categoryCount).toBe(657);
      expect(edition.stats.questionCount).toBe(3313);
      expect(edition.stats.answerCount).toBe(20609);
    }
    for (const q of edition.questions) {
      expect(q.options).toHaveLength(4);
      expect(q.hasSampleOptions).toBe(false);
      const answer = q.options.find((o) => o.id === q.answerOptionId)!;
      expect(answer.rank).toBe(1);
      expect(answer.verified).toBe(true);
      expect(answer.isSample).toBe(false);
      expect(answer.score).not.toBeNull();
      expect(q.options.every((o) => o.verified && !o.isSample && o.rank !== null && o.score !== null)).toBe(true);
      expect(q.citation?.isSample).toBe(false);
      expect(q.citation?.domain).toBeTruthy();
      expect(q.categoryUrl).toMatch(/^https:\/\/www\.genrank\.com\/ko-kr\/c\//);
    }
  });
});

describe('parseEdition 오류 처리', () => {
  const clone = () => JSON.parse(JSON.stringify(latestJson));

  it('객체가 아니면 거부한다', () => {
    expect(() => parseEdition(null)).toThrow(EditionParseError);
    expect(() => parseEdition('nope')).toThrow(EditionParseError);
  });

  it('스키마 버전이 다르면 거부한다', () => {
    const j = clone();
    j.schemaVersion = 99;
    expect(() => parseEdition(j)).toThrow(/스키마 버전/);
  });

  it('출처 표기가 없으면 거부한다', () => {
    const j = clone();
    j.source.attribution = 'GenRank';
    expect(() => parseEdition(j)).toThrow(/출처: GenRank.com/);
  });

  it('보기가 4개가 아니면 거부한다', () => {
    const j = clone();
    j.questions[0].options.pop();
    expect(() => parseEdition(j)).toThrow(/4지선다/);
  });

  it('정답 id가 보기에 없으면 거부한다', () => {
    const j = clone();
    j.questions[0].answerOptionId = '9';
    expect(() => parseEdition(j)).toThrow(/정답 id/);
  });

  it('문항 번호가 순서와 다르면 거부한다', () => {
    const j = clone();
    j.questions[1].number = 7;
    expect(() => parseEdition(j)).toThrow(/문항 번호/);
  });

  it('weekEnd가 토요일이 아니면 거부한다', () => {
    const j = clone();
    j.weekEnd = '2027-01-03';
    expect(() => parseEdition(j)).toThrow(/토요일/);
  });

  it('문항이 없으면 거부한다', () => {
    const j = clone();
    j.questions = [];
    expect(() => parseEdition(j)).toThrow(/문항이 하나도 없습니다/);
  });
});
