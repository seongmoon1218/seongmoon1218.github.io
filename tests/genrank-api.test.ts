import { describe, expect, it } from 'vitest';
import {
  GenRankClient,
  GenRankApiError,
  parseRunsResponse,
  parseCategoriesResponse,
  parseRankingsResponse,
  parseCitationsResponse,
  parseModelsResponse,
  parseSourcesResponse,
  buildEditionFromApi,
  selectCandidateCategories,
  parseEdition,
  type GenRankDataSource,
  type RunsResponse,
  type CategoriesResponse,
  type RankingsResponse,
  type CitationsResponse,
  type ModelsResponse,
  type SourcesResponse,
} from '@/lib/genrank-api';

/* ------------------------------------------------------------------ */
/* Realistic API v2 payloads (shapes from /api/v2/docs.md)             */
/* ------------------------------------------------------------------ */

const runsPayload = {
  meta: { generated_at: '2026-12-27T15:00:00Z', methodology_version: 'v7.3' },
  runs: [
    { id: 'run-53', week_start: '2026-12-27', scope: 'national', language: 'ko', status: 'completed', questions_total: 6551, questions_completed: 6551 },
    { id: 'run-54', week_start: '2027-01-03', scope: 'national', language: 'ko', status: 'running', questions_total: 6551, questions_completed: 200 },
    { id: 'run-52', week_start: '2026-12-20', scope: 'national', language: 'ko', status: 'completed', questions_total: 6400, questions_completed: 6400 },
  ],
};

function cat(key: string, nameKo: string, parentKey: string | null, level: number, questions: number, brands: number, leaders: [string, number][]) {
  return {
    key,
    name_ko: nameKo,
    name_en: nameKo,
    name_ja: null,
    level,
    geo_mode: 'country',
    parent_key: parentKey,
    questions,
    regional_questions: 0,
    brands,
    leaders: leaders.map(([name, score], i) => ({ id: `${key}-${i}`, slug: `${key}-${i}`, name, score })),
  };
}

const categoriesPayload = {
  meta: { generated_at: '2026-12-27T15:00:00Z' },
  total: 635,
  categories: [
    cat('food', '식품', null, 1, 300, 2000, [['청정원', 91.5], ['샘표', 78.0], ['참소스', 74.1]]),
    cat('products-food-condiments', '소스 및 조미료', 'food', 2, 8, 401, [['청정원', 91.5], ['샘표', 78.0], ['참소스', 74.1]]),
    cat('food-ramen', '라면 및 간편식', 'food', 2, 12, 120, [['농심 신라면', 120.2], ['불닭볶음면', 116.5], ['진라면', 90.0]]),
    cat('dining', '외식', null, 1, 400, 3000, [['A', 50], ['B', 40], ['C', 30]]),
    cat('food-coffee', '커피', 'dining', 2, 20, 300, [['스타벅스', 79.2], ['모모스커피', 79.1], ['투썸플레이스', 70.0]]),
    cat('food-convenience', '편의점', 'dining', 2, 6, 40, [['CU', 88.0], ['GS25', 80.0], ['세븐일레븐', 70.0]]),
    cat('living', '생활', null, 1, 500, 2500, [['X', 60], ['Y', 50], ['Z', 40]]),
    cat('pet-food', '반려견 사료', 'living', 2, 9, 85, [['로얄캐닌', 66.0], ['오리젠', 65.5], ['하림펫푸드', 60.0]]),
    cat('k-drama', 'K-드라마', 'living', 2, 15, 70, [['선재 업고 튀어', 44.0], ['정년이', 43.0], ['눈물의 여왕', 41.0]]),
    cat('tiny', '너무 작은 분류', 'living', 2, 1, 2, [['하나', 10], ['둘', 9], ['셋', 8]]),
    cat('huge-name-with-parentheses', '아주 긴 이름 (테스트)', 'living', 2, 5, 30, [['가', 10], ['나', 9], ['다', 8]]),
  ],
};

const scoreByKey: Record<string, [string, number, number | null][]> = {
  'products-food-condiments': [['청정원', 91.5, 2], ['샘표', 78.0, 2], ['참소스', 74.1, 3], ['해찬들', 70.0, 5]],
  'food-ramen': [['농심 신라면', 120.2, 1], ['불닭볶음면', 116.5, 2], ['진라면', 90.0, 3], ['안성탕면', 80.0, 4]],
  'food-coffee': [['스타벅스', 79.2, 1], ['모모스커피', 79.1, 2], ['투썸플레이스', 70.0, 3], ['이디야커피', 65.0, 6]],
  'food-convenience': [['CU', 88.0, 1], ['GS25', 80.0, 2], ['세븐일레븐', 70.0, 3], ['이마트24', 60.0, 5]],
  'pet-food': [['로얄캐닌', 66.0, 1], ['오리젠', 65.5, 2], ['하림펫푸드', 60.0, 3], ['자연식품', 50.0, null]],
  'k-drama': [['선재 업고 튀어', 44.0, 1], ['정년이', 43.0, 2], ['눈물의 여왕', 41.0, 3], ['선의의 경쟁', 39.0, 4]],
};

const modelsPayload = {
  models: [
    { model_id: 'openai/gpt', name: 'ChatGPT', provider: 'OpenAI', weight: 0.3, effective_from: '2026-12-06', web_search: true, collection: 'api' },
    { model_id: 'naver/brief', name: '네이버 AI 브리핑', provider: 'NAVER', weight: 0.1, effective_from: '2026-12-06', web_search: true, collection: 'serp' },
    { model_id: 'naver/tab', name: '네이버 AI탭', provider: 'NAVER', weight: 0.1, effective_from: '2026-12-06', web_search: true, collection: 'serp' },
    { model_id: 'anthropic/claude', name: 'Claude', provider: 'Anthropic', weight: 0.2, effective_from: '2026-12-06', web_search: true, collection: 'api' },
    { model_id: 'google/gemini', name: 'Gemini', provider: 'Google', weight: 0.2, effective_from: '2026-12-06', web_search: true, collection: 'api' },
    { model_id: 'google/aio', name: '구글 AI 개요', provider: 'Google', weight: 0.1, effective_from: '2026-12-06', web_search: true, collection: 'serp' },
  ],
};

const sourcesPayload = {
  scope: 'national',
  week_start: '2026-12-27',
  surfaces: [
    { model_id: 'openai/gpt', asked: 6551, answers: 6400, cited_answers: 5000 },
    { model_id: 'google/gemini', asked: 6551, answers: 6500, cited_answers: 5100 },
    { model_id: 'anthropic/claude', asked: 6551, answers: 6500, cited_answers: 4900 },
    { model_id: 'naver/brief', asked: 6551, answers: 6551, cited_answers: 6000 },
    { model_id: 'naver/tab', asked: 6551, answers: 6551, cited_answers: 6000 },
    { model_id: 'google/aio', asked: 6551, answers: 6665, cited_answers: 6000 },
  ],
  domains: [
    { domain: 'blog.naver.com', type: 'portal', responses: 12000 },
    { domain: 'namu.wiki', type: 'reference', responses: 3000 },
  ],
};

function fakeSource(): GenRankDataSource & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    async listRuns(): Promise<RunsResponse> {
      calls.push('runs');
      return parseRunsResponse(runsPayload);
    },
    async listCategories(): Promise<CategoriesResponse> {
      calls.push('categories');
      return parseCategoriesResponse(categoriesPayload);
    },
    async listModels(): Promise<ModelsResponse> {
      calls.push('models');
      return parseModelsResponse(modelsPayload);
    },
    async getSources(): Promise<SourcesResponse> {
      calls.push('sources');
      return parseSourcesResponse(sourcesPayload);
    },
    async getCategoryRankings(key: string, week?: string, limit?: number): Promise<RankingsResponse> {
      calls.push(`rankings:${key}${week ? `:${week}` : ''}`);
      const rows = scoreByKey[key] ?? [];
      return parseRankingsResponse({
        meta: { methodology_version: 'v7.3' },
        category: { key, name_ko: key },
        week_start: week ?? '2026-12-27',
        previous_week: '2026-12-20',
        methodology_version: 'v7.3',
        total: rows.length,
        offset: 0,
        rankings: rows.slice(0, limit ?? 50).map(([name, score, prev], i) => ({
          id: `${key}-${i}`,
          slug: `${key}-${i}`,
          name,
          rank: i + 1,
          score,
          previous_rank: prev,
        })),
      });
    },
    async getCategoryCitations(key: string, week?: string): Promise<CitationsResponse> {
      calls.push(`citations:${key}${week ? `:${week}` : ''}`);
      return parseCitationsResponse({
        category: { key },
        week_start: week ?? '2026-12-27',
        weeks: ['2026-12-27'],
        answers: [{ model_id: 'openai/gpt', asked: 8, answers: 8, cited_answers: 6 }],
        types: [],
        domains: [
          { domain: 'blog.naver.com', type: 'portal', responses: 13, questions: 5, models: 4, by_model: [], urls: [] },
          { domain: 'namu.wiki', type: 'reference', responses: 3, questions: 2, models: 2, by_model: [], urls: [] },
        ],
      });
    },
  };
}

/* ------------------------------------------------------------------ */

describe('API v2 응답 파서', () => {
  it('/runs 파서: runs 배열과 필수 필드를 읽는다', () => {
    const r = parseRunsResponse(runsPayload);
    expect(r.runs).toHaveLength(3);
    expect(r.runs[0]).toMatchObject({ weekStart: '2026-12-27', status: 'completed', scope: 'national', language: 'ko' });
    expect(r.runs[0].questionsCompleted).toBe(6551);
  });

  it('/runs 파서: 형식이 틀리면 INVALID_RESPONSE 오류', () => {
    expect(() => parseRunsResponse({ nope: true })).toThrow(GenRankApiError);
    expect(() => parseRunsResponse({ runs: [{ id: 'x' }] })).toThrow(/week_start\/status/);
  });

  it('/categories 파서: leaders와 카운트를 읽는다', () => {
    const r = parseCategoriesResponse(categoriesPayload);
    expect(r.total).toBe(635);
    expect(r.categories).toHaveLength(categoriesPayload.categories.length);
    const cond = r.categories.find((c) => c.key === 'products-food-condiments')!;
    expect(cond.nameKo).toBe('소스 및 조미료');
    expect(cond.questions).toBe(8);
    expect(cond.brands).toBe(401);
    expect(cond.parentKey).toBe('food');
    expect(cond.leaders.map((l) => l.name)).toEqual(['청정원', '샘표', '참소스']);
    expect(cond.leaders[0].score).toBe(91.5);
  });

  it('/categories/{key}/rankings 파서: 순위·점수·이전 순위', () => {
    const r = parseRankingsResponse({
      category: { key: 'food-coffee' },
      week_start: '2026-12-27',
      previous_week: '2026-12-20',
      methodology_version: 'v7.3',
      total: 2,
      rankings: [
        { id: 'a', slug: 'starbucks', name: '스타벅스', rank: 1, score: 79.2, previous_rank: 1 },
        { id: 'b', slug: 'momos', name: '모모스커피', rank: 2, score: 79.1, previous_rank: 3 },
        { id: 'c', slug: 'new', name: '신규', rank: 3, score: 50.0, previous_rank: null },
      ],
    });
    expect(r.categoryKey).toBe('food-coffee');
    expect(r.weekStart).toBe('2026-12-27');
    expect(r.methodologyVersion).toBe('v7.3');
    expect(r.rankings[1]).toMatchObject({ name: '모모스커피', rank: 2, score: 79.1, previousRank: 3 });
    expect(r.rankings[2].previousRank).toBeNull();
  });

  it('/citations 파서: 도메인·응답 수·유형', () => {
    const r = parseCitationsResponse({
      category: { key: 'products-food-condiments' },
      week_start: '2026-12-27',
      domains: [{ domain: 'blog.naver.com', type: 'portal', responses: 13, questions: 5, models: 4 }],
      answers: [{ model_id: 'openai/gpt', asked: 8, answers: 8, cited_answers: 6 }],
    });
    expect(r.domains[0]).toMatchObject({ domain: 'blog.naver.com', responses: 13, type: 'portal' });
    expect(r.answers[0]).toMatchObject({ modelId: 'openai/gpt', citedAnswers: 6 });
  });

  it('/models 파서: AI 서비스 이름 목록', () => {
    const r = parseModelsResponse(modelsPayload);
    expect(r.models.map((m) => m.name)).toEqual(['ChatGPT', '네이버 AI 브리핑', '네이버 AI탭', 'Claude', 'Gemini', '구글 AI 개요']);
  });

  it('/sources 파서: 표면별 답변 수와 상위 인용 도메인', () => {
    const r = parseSourcesResponse(sourcesPayload);
    expect(r.surfaces.reduce((s, x) => s + x.answers, 0)).toBe(39167);
    expect(r.domains[0].domain).toBe('blog.naver.com');
  });
});

describe('GenRankClient (fetch 주입 테스트)', () => {
  it('키가 없거나 형식이 틀리면 생성 시 MISSING_KEY', () => {
    expect(() => new GenRankClient('')).toThrow(/GRK_API_KEY/);
    expect(() => new GenRankClient('abc')).toThrow(GenRankApiError);
  });

  it('Authorization: Bearer 헤더와 language=ko 쿼리를 보낸다', async () => {
    const seen: { url: string; auth: string | null }[] = [];
    const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      seen.push({ url: String(url), auth: headers.get('Authorization') });
      return new Response(JSON.stringify(runsPayload), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }) as typeof fetch;
    const client = new GenRankClient('grk_test_key', { fetchImpl });
    const runs = await client.listRuns(2);
    expect(runs.runs).toHaveLength(3);
    expect(seen[0].url).toContain('https://www.genrank.com/api/v2/runs?');
    expect(seen[0].url).toContain('language=ko');
    expect(seen[0].url).toContain('weeks=2');
    expect(seen[0].auth).toBe('Bearer grk_test_key');
  });

  it('429는 Retry-After(초)만큼 기다렸다가 다시 시도한다', async () => {
    let calls = 0;
    const sleeps: number[] = [];
    const fetchImpl = (async () => {
      calls += 1;
      if (calls === 1) {
        return new Response(
          JSON.stringify({ error: 'Too many requests this minute', code: 'RATE_LIMITED', retry_after_seconds: 3, limits: { per_minute: 30 } }),
          { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': '3' } },
        );
      }
      return new Response(JSON.stringify(modelsPayload), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }) as typeof fetch;
    const client = new GenRankClient('grk_test_key', { fetchImpl, sleep: async (ms) => { sleeps.push(ms); } });
    const models = await client.listModels();
    expect(models.models).toHaveLength(6);
    expect(calls).toBe(2);
    expect(sleeps).toEqual([3000]);
  });

  it('401 UNAUTHORIZED는 재시도하지 않고 즉시 오류를 낸다', async () => {
    let calls = 0;
    const fetchImpl = (async () => {
      calls += 1;
      return new Response(JSON.stringify({ error: 'No key', code: 'UNAUTHORIZED' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
    }) as typeof fetch;
    const client = new GenRankClient('grk_test_key', { fetchImpl, sleep: async () => {} });
    await expect(client.listModels()).rejects.toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
    expect(calls).toBe(1);
  });

  it('네트워크 오류는 재시도 후 NETWORK_ERROR로 실패한다', async () => {
    let calls = 0;
    const fetchImpl = (async () => {
      calls += 1;
      throw new Error('connect ECONNREFUSED');
    }) as unknown as typeof fetch;
    const client = new GenRankClient('grk_test_key', { fetchImpl, sleep: async () => {}, maxRetries: 2 });
    await expect(client.listModels()).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
    expect(calls).toBe(3);
  });

  it('응답 형식이 깨져 있으면 INVALID_RESPONSE', async () => {
    const fetchImpl = (async () => new Response(JSON.stringify({ surprise: true }), { status: 200 })) as typeof fetch;
    const client = new GenRankClient('grk_test_key', { fetchImpl });
    await expect(client.listModels()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });
});

describe('주간 에디션 빌더 (live 파이프라인 · 가짜 데이터 소스)', () => {
  it('후보 카테고리는 잎·서로 다른 최상위 분기를 먼저 고른다', () => {
    const cats = parseCategoriesResponse(categoriesPayload).categories;
    const picked = selectCandidateCategories(cats, '2026-12-27', 5);
    expect(picked).toHaveLength(5);
    // 부적격: tiny(질문 1·브랜드 2), 괄호 이름, 루트(food/dining/living는 잎이 아님)
    expect(picked.map((c) => c.key)).not.toContain('tiny');
    expect(picked.map((c) => c.key)).not.toContain('huge-name-with-parentheses');
    expect(picked.map((c) => c.key)).not.toContain('food');
    // 서로 다른 최상위 분기(food/dining/living)에서 먼저 채워진다
    const roots = new Set(picked.map((c) => (c.parentKey ?? c.key)));
    expect(roots.size).toBe(3);
  });

  it('완료된 최신 주(2026-12-27)로 5문항 live 에디션을 만든다', async () => {
    const src = fakeSource();
    const result = await buildEditionFromApi(src, { now: () => new Date('2026-12-27T16:00:00Z') });
    expect(result.status).toBe('created');
    expect(result.weekStart).toBe('2026-12-27');
    const edition = result.edition!;
    expect(edition.dataSource).toBe('live');
    expect(edition.isDemo).toBe(false);
    expect(edition.editionId).toBe('2026-53');
    expect(edition.weekEnd).toBe('2027-01-02');
    expect(edition.methodologyVersion).toBe('v7.3');
    expect(edition.questions).toHaveLength(5);
    expect(edition.source.attribution).toBe('출처: GenRank.com');
    expect(parseEdition(edition)).toEqual(edition); // 스키마 왕복 통과

    for (const q of edition.questions) {
      expect(q.options).toHaveLength(4);
      expect(q.options.every((o) => o.verified && !o.isSample && o.rank !== null && o.score !== null)).toBe(true);
      expect(q.answerOptionId).toBe(q.options.find((o) => o.rank === 1)!.id);
      expect(q.kind).toBe('category');
      expect(q.prompt).toContain(q.categoryName);
      expect(q.prompt).toContain('AI 6곳');
      expect(q.categoryUrl).toBe(`https://www.genrank.com/ko-kr/c/${q.categoryKey}`);
      expect(q.citation).toMatchObject({ domain: 'blog.naver.com', responses: 13, isSample: false });
      expect(q.weekStart).toBe('2026-12-27');
    }
    // 같은 주차의 다른 카테고리 중복 없음
    expect(new Set(edition.questions.map((q) => q.categoryKey)).size).toBe(5);
    // 정답 위치가 모두 같지는 않다
    expect(new Set(edition.questions.map((q) => q.answerOptionId)).size).toBeGreaterThan(1);

    expect(edition.stats).toEqual({
      aiServices: ['ChatGPT', '네이버 AI 브리핑', '네이버 AI탭', 'Claude', 'Gemini', '구글 AI 개요'],
      categoryCount: 635,
      questionCount: 8 + 12 + 20 + 6 + 9 + 15 + 1 + 5, // 잎 카테고리(자식이 없는 분류) 질문 합 = 76
      answerCount: 39167,
      verified: true,
    });

    const kinds = edition.findings.map((f) => f.id);
    expect(kinds).toContain('leaders-changed');
    expect(kinds).toContain('closest-race');
    expect(kinds).toContain('top-cited');
    expect(kinds).toContain('scale');
    expect(edition.findings.every((f) => f.verified)).toBe(true);
    const closest = edition.findings.find((f) => f.id === 'closest-race')!;
    expect(closest.text).toContain('0.1점');
    const changed = edition.findings.find((f) => f.id === 'leaders-changed')!;
    expect(changed.text).toContain('1곳');

    // 호출: runs 1 + models 1 + categories 1 + sources 1 + 후보 5×(rankings+citations)
    expect(src.calls.filter((c) => c.startsWith('rankings:'))).toHaveLength(5);
    expect(src.calls.filter((c) => c.startsWith('citations:'))).toHaveLength(5);
    expect(src.calls.filter((c) => c.startsWith('rankings:')).every((c) => c.endsWith(':2026-12-27'))).toBe(true);
  });

  it('이미 같은 주차 에디션이 있으면 API를 더 부르지 않고 unchanged', async () => {
    const src = fakeSource();
    const result = await buildEditionFromApi(src, { existingWeekStart: '2026-12-27' });
    expect(result).toEqual({ status: 'unchanged', weekStart: '2026-12-27', edition: null });
    expect(src.calls).toEqual(['runs']);
  });

  it('아직 완료되지 않은 주차를 지정하면 WEEK_NOT_COMPLETED', async () => {
    const src = fakeSource();
    await expect(buildEditionFromApi(src, { weekStart: '2027-01-03' })).rejects.toMatchObject({ code: 'WEEK_NOT_COMPLETED' });
  });

  it('후보가 부족하면 NOT_ENOUGH_QUESTIONS', async () => {
    const src = fakeSource();
    await expect(buildEditionFromApi(src, { maxQuestions: 9 })).rejects.toMatchObject({ code: 'NOT_ENOUGH_QUESTIONS' });
  });

  it('완료된 런이 없으면 NO_COMPLETED_EDITION', async () => {
    const src = fakeSource();
    src.listRuns = async () => parseRunsResponse({ runs: [{ id: 'r', week_start: '2027-01-03', status: 'running', scope: 'national', language: 'ko' }] });
    await expect(buildEditionFromApi(src)).rejects.toMatchObject({ code: 'NO_COMPLETED_EDITION' });
  });
});
