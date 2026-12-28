#!/usr/bin/env node
/**
 * Builds the verified seed edition for 제 2026-53회 (weekStart 2026-12-27) and writes:
 *   public/data/editions/2026-12-27.json
 *   public/data/editions/index.json
 *   public/data/latest-edition.json
 *
 * WHERE THE NUMBERS COME FROM
 *   documents/kr-high-prize-batch1-2027.md §2-3 / §2-9 (official GenRank.com pages read on
 *   2026-12-27 23:35–23:58 KST): 2026-53주, edition 2026-12-27, methodology v7.3, AI 서비스 6곳,
 *   질문 6,551 · 카테고리 635 · 이번 주 답변 39,167,
 *   소스 및 조미료: 질문 8 · 브랜드 401 · 1위 청정원 91.5 / 2위 샘표 78.0 / 3위 참소스 74.1,
 *   질문 "된장이나 고추장 맛있는 브랜드 추천해 줘" 상위 3 = 청정원 · 해찬들 · 샘표,
 *   라면 및 간편식 1위 농심 신라면 120.2 / 2위 불닭볶음면 116.5,
 *   커피 1위 스타벅스 79.2 / 2위 모모스커피 79.1, 편의점 1위 CU.
 *
 * HONESTY RULE: any option / citation that is NOT backed by those verified values is flagged
 *   isSample: true and has no score (score: null) — never a made-up measured number.
 * Run: npm run seed   (node --experimental-strip-types scripts/make-seed-edition.mjs)
 */
import {
  EDITION_SCHEMA_VERSION,
  GENRANK_ATTRIBUTION,
  GENRANK_SITE_URL,
  GENRANK_CONTEST_URL,
  GENRANK_API_DOCS_URL,
  GENRANK_TERMS_URL,
  weekRange,
  weekNumberFor,
  editionIdFor,
  koreanWeekLabel,
  dateStrToUtcMs,
} from '../src/lib/genrank-api.ts';
import { writeEdition } from './edition-files.mjs';

export const SEED_WEEK_START = '2026-12-27';

const SAMPLE_CITATION = {
  domain: 'blog.naver.com',
  responses: 13,
  questions: null,
  type: 'portal',
  isSample: true,
};

function opt(id, brand, brandSlug, extra = {}) {
  return {
    id,
    brand,
    brandSlug,
    rank: extra.rank ?? null,
    score: extra.score ?? null,
    previousRank: null,
    verified: extra.verified ?? true,
    isSample: extra.isSample ?? false,
    note: extra.note ?? null,
  };
}

function sample(id, brand, brandSlug, note = '이번 주 순위는 확인되지 않아 샘플 보기로 넣었습니다.') {
  return opt(id, brand, brandSlug, { verified: false, isSample: true, note });
}

export function buildSeedEdition() {
  const weekStart = SEED_WEEK_START;
  const range = weekRange(weekStart);
  const methodologyVersion = 'v7.3';

  const questions = [
    {
      id: 'q1',
      number: 1,
      points: 20,
      kind: 'category',
      categoryKey: 'products-food-condiments',
      categoryName: '소스 및 조미료',
      categoryUrl: 'https://www.genrank.com/ko-kr/c/products-food-condiments',
      categoryBrands: 401,
      categoryQuestions: 8,
      questionText: null,
      prompt: '이번 주 AI 6곳이 ‘소스 및 조미료’에서 가장 많이 이름을 올린 브랜드는?',
      answerOptionId: '3',
      options: [
        opt('1', '샘표', 'sempio', { rank: 2, score: 78.0 }),
        sample(
          '2',
          '해찬들',
          'haechandle',
          '‘된장·고추장’ 질문 상위 3에는 오른 브랜드지만, 이 카테고리 종합 순위는 확인되지 않아 샘플 보기로 넣었습니다.',
        ),
        opt('3', '청정원', 'cheongjeongwon', { rank: 1, score: 91.5 }),
        opt('4', '참소스', 'cham-sauce', { rank: 3, score: 74.1 }),
      ],
      citation: SAMPLE_CITATION,
      weekStart,
      methodologyVersion,
      hasSampleOptions: true,
    },
    {
      id: 'q2',
      number: 2,
      points: 20,
      kind: 'category',
      categoryKey: 'seed-ramen-convenience',
      categoryName: '라면 및 간편식',
      categoryUrl: null,
      categoryBrands: null,
      categoryQuestions: null,
      questionText: null,
      prompt: '이번 주 AI 6곳이 ‘라면 및 간편식’에서 가장 많이 이름을 올린 브랜드는?',
      answerOptionId: '2',
      options: [
        opt('1', '불닭볶음면', 'buldak-bokkeum-myeon', { rank: 2, score: 116.5 }),
        opt('2', '농심 신라면', 'nongshim-shin-ramen', { rank: 1, score: 120.2 }),
        sample('3', '오뚜기 진라면', 'ottogi-jin-ramen'),
        sample('4', '안성탕면', 'ansung-tangmyeon'),
      ],
      citation: SAMPLE_CITATION,
      weekStart,
      methodologyVersion,
      hasSampleOptions: true,
    },
    {
      id: 'q3',
      number: 3,
      points: 20,
      kind: 'category',
      categoryKey: 'seed-coffee',
      categoryName: '커피',
      categoryUrl: null,
      categoryBrands: null,
      categoryQuestions: null,
      questionText: null,
      prompt: '이번 주 AI 6곳이 ‘커피’에서 가장 많이 이름을 올린 브랜드는?',
      answerOptionId: '1',
      options: [
        opt('1', '스타벅스', 'starbucks', { rank: 1, score: 79.2 }),
        sample('2', '투썸플레이스', 'twosome-place'),
        opt('3', '모모스커피', 'momos-coffee', { rank: 2, score: 79.1 }),
        sample('4', '이디야커피', 'ediya-coffee'),
      ],
      citation: SAMPLE_CITATION,
      weekStart,
      methodologyVersion,
      hasSampleOptions: true,
    },
    {
      id: 'q4',
      number: 4,
      points: 20,
      kind: 'category',
      categoryKey: 'seed-convenience-store',
      categoryName: '편의점',
      categoryUrl: null,
      categoryBrands: null,
      categoryQuestions: null,
      questionText: null,
      prompt: '이번 주 AI 6곳이 ‘편의점’에서 가장 많이 이름을 올린 브랜드는?',
      answerOptionId: '3',
      options: [
        sample('1', 'GS25', 'gs25'),
        sample('2', '세븐일레븐', 'seven-eleven'),
        opt('3', 'CU', 'cu', { rank: 1, note: '문서로 확인된 1위 (점수는 확인되지 않음)' }),
        sample('4', '이마트24', 'emart24'),
      ],
      citation: SAMPLE_CITATION,
      weekStart,
      methodologyVersion,
      hasSampleOptions: true,
    },
    {
      id: 'q5',
      number: 5,
      points: 20,
      kind: 'question',
      categoryKey: 'products-food-condiments',
      categoryName: '소스 및 조미료',
      categoryUrl: 'https://www.genrank.com/ko-kr/c/products-food-condiments',
      categoryBrands: 401,
      categoryQuestions: 8,
      questionText: '된장이나 고추장 맛있는 브랜드 추천해 줘',
      prompt: '이 질문에 AI 6곳이 가장 많이 추천한 브랜드는? — “된장이나 고추장 맛있는 브랜드 추천해 줘”',
      answerOptionId: '4',
      options: [
        opt('1', '해찬들', 'haechandle', { rank: 2, note: '이 질문의 상위 3 중 2위 (점수는 확인되지 않음)' }),
        opt('2', '샘표', 'sempio', { rank: 3, note: '이 질문의 상위 3 중 3위 (점수는 확인되지 않음)' }),
        sample('3', '참소스', 'cham-sauce', '같은 카테고리의 상위 브랜드지만, 이 질문의 순위는 확인되지 않아 샘플 보기로 넣었습니다.'),
        opt('4', '청정원', 'cheongjeongwon', { rank: 1, note: '이 질문의 상위 3 중 1위 (점수는 확인되지 않음)' }),
      ],
      citation: SAMPLE_CITATION,
      weekStart,
      methodologyVersion,
      hasSampleOptions: true,
    },
  ];

  return {
    schemaVersion: EDITION_SCHEMA_VERSION,
    slug: weekStart,
    dataSource: 'seed',
    isDemo: true,
    editionId: editionIdFor(weekStart),
    year: new Date(dateStrToUtcMs(weekStart)).getUTCFullYear(),
    weekNumber: weekNumberFor(weekStart),
    weekStart,
    weekEnd: range.end,
    editionDate: weekStart,
    koreanWeekLabel: koreanWeekLabel(weekStart),
    methodologyVersion,
    language: 'ko',
    generatedAt: '2026-12-27T14:58:00.000Z',
    source: {
      name: 'GenRank.com',
      attribution: GENRANK_ATTRIBUTION,
      siteUrl: GENRANK_SITE_URL,
      contestUrl: GENRANK_CONTEST_URL,
      apiDocsUrl: GENRANK_API_DOCS_URL,
      termsUrl: GENRANK_TERMS_URL,
    },
    stats: {
      aiServices: ['ChatGPT', '네이버 AI 브리핑', '네이버 AI탭', 'Claude', 'Gemini', '구글 AI 개요'],
      categoryCount: 635,
      questionCount: 6551,
      answerCount: 39167,
      verified: true,
    },
    findings: [
      {
        id: 'closest-race',
        kind: 'closest',
        text: '가장 치열했던 커피 — 1위 스타벅스(79.2)와 2위 모모스커피(79.1), 점수 차 0.1점',
        verified: true,
      },
      {
        id: 'category-depth',
        kind: 'depth',
        text: '소스 및 조미료 — 브랜드 401개가 질문 8개에서 겨룬 결과 1위는 청정원(91.5)',
        verified: true,
      },
      {
        id: 'scale',
        kind: 'scale',
        text: '2026-53주 GenRank 한국 지수 — AI 6곳 · 카테고리 635개 · 질문 6,551개 · 답변 39,167건',
        verified: true,
      },
    ],
    questions,
  };
}

const isMain = process.argv[1] && process.argv[1].endsWith('make-seed-edition.mjs');
if (isMain) {
  const edition = buildSeedEdition();
  const written = writeEdition(edition);
  console.log(`seed edition written: ${written.editionPath}`);
  console.log(`editions index: ${written.indexPath}`);
  console.log(`latest edition: ${written.latestPath} (slug ${written.latestSlug})`);
  console.log(`제 ${edition.editionId}회 · ${edition.koreanWeekLabel} · ${edition.questions.length}문항 · isDemo=${edition.isDemo}`);
}
