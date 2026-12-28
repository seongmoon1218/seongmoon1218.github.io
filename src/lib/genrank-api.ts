/**
 * GenRank.com API v2 layer for 「AI 추천 모의고사」.
 *
 * This file is the single source of truth for:
 *   1. the edition JSON schema (what the app renders) and its runtime validator
 *   2. the GenRank API v2 response parsers (docs: https://www.genrank.com/api/v2/docs.md)
 *   3. a fetch client with quota-aware retry (429 / 503 → Retry-After)
 *   4. the weekly edition builder (runs → categories → rankings → citations → 5 questions)
 *   5. Korean week arithmetic (a GenRank week starts Sunday 00:00 KST: weekStart = that Sunday)
 *
 * It has no imports on purpose: the same file is bundled by Next.js, tested by Vitest,
 * and imported directly by scripts/fetch-edition.mjs (node --experimental-strip-types).
 * Keep it free of enums / namespaces / parameter properties so type-stripping works.
 */

export const GENRANK_API_BASE = 'https://www.genrank.com/api/v2';
export const GENRANK_SITE_URL = 'https://www.genrank.com/ko-kr';
export const GENRANK_CONTEST_URL = 'https://www.genrank.com/ko-kr/contest';
export const GENRANK_API_DOCS_URL = 'https://www.genrank.com/data/api';
export const GENRANK_TERMS_URL = 'https://www.genrank.com/terms#data-license';
export const GENRANK_ATTRIBUTION = '출처: GenRank.com';
export const EDITION_SCHEMA_VERSION = 1;
export const DEFAULT_QUESTION_COUNT = 5;
export const DEFAULT_POINTS_PER_QUESTION = 20;
export const EXAM_DURATION_SECONDS = 90;

export type GenRankLanguage = 'ko' | 'en' | 'ja';

/* ------------------------------------------------------------------ */
/* Edition schema (what public/data/editions/{weekStart}.json holds)   */
/* ------------------------------------------------------------------ */

export interface EditionSource {
  name: string;
  attribution: string;
  siteUrl: string;
  contestUrl: string;
  apiDocsUrl: string;
  termsUrl: string;
}

export interface EditionOption {
  /** Slot id, in OMR order: "1".."4" (①..④) */
  id: string;
  brand: string;
  /** GenRank entity slug when known (live) — null for seed sample options */
  brandSlug: string | null;
  /** Rank in the category/question that week. null = not verified */
  rank: number | null;
  /** GenRank.com score (weighted sum behind the rank). null = not published/unknown */
  score: number | null;
  previousRank: number | null;
  /** true = backed by GenRank data or a verified source; false = sample distractor */
  verified: boolean;
  /** true = clearly labelled sample/데모 (never a measured value) */
  isSample: boolean;
  note: string | null;
}

export interface EditionCitation {
  domain: string;
  /** Distinct AI answers that cited this domain in the week */
  responses: number;
  questions: number | null;
  type: string | null;
  isSample: boolean;
}

export interface EditionQuestion {
  id: string;
  number: number;
  points: number;
  kind: 'category' | 'question';
  categoryKey: string | null;
  categoryName: string;
  categoryUrl: string | null;
  categoryBrands: number | null;
  categoryQuestions: number | null;
  questionText: string | null;
  prompt: string;
  answerOptionId: string;
  options: EditionOption[];
  citation: EditionCitation | null;
  weekStart: string;
  methodologyVersion: string;
  hasSampleOptions: boolean;
}

export interface EditionFinding {
  id: string;
  kind: string;
  text: string;
  verified: boolean;
}

export interface EditionStats {
  aiServices: string[];
  categoryCount: number | null;
  questionCount: number | null;
  answerCount: number | null;
  verified: boolean;
}

export interface EditionData {
  schemaVersion: number;
  /** Edition slug = weekStart ("2026-12-27") */
  slug: string;
  dataSource: 'seed' | 'live';
  /** true when the edition is a seed/demo or contains any sample value */
  isDemo: boolean;
  /** "2026-53" (Sunday-start week number) */
  editionId: string;
  year: number;
  weekNumber: number;
  weekStart: string;
  weekEnd: string;
  editionDate: string;
  koreanWeekLabel: string;
  methodologyVersion: string;
  language: GenRankLanguage;
  generatedAt: string;
  source: EditionSource;
  stats: EditionStats;
  findings: EditionFinding[];
  questions: EditionQuestion[];
}

export interface EditionIndexEntry {
  slug: string;
  editionId: string;
  weekStart: string;
  weekEnd: string;
  koreanWeekLabel: string;
  editionDate: string;
  methodologyVersion: string;
  dataSource: 'seed' | 'live';
  isDemo: boolean;
  questionCount: number;
  headline: string;
  categories: { key: string; name: string }[];
}

export interface EditionIndex {
  schemaVersion: number;
  updatedAt: string;
  editions: EditionIndexEntry[];
}

/* ------------------------------------------------------------------ */
/* Errors                                                              */
/* ------------------------------------------------------------------ */

export class EditionParseError extends Error {
  path: string;
  constructor(path: string, message: string) {
    super(`에디션 형식 오류 (${path}): ${message}`);
    this.name = 'EditionParseError';
    this.path = path;
  }
}

export class GenRankApiError extends Error {
  status: number;
  code: string;
  retryAfterSeconds: number | null;
  path: string;
  constructor(message: string, init: { status?: number; code?: string; retryAfterSeconds?: number | null; path?: string } = {}) {
    super(message);
    this.name = 'GenRankApiError';
    this.status = init.status ?? 0;
    this.code = init.code ?? 'UNKNOWN';
    this.retryAfterSeconds = init.retryAfterSeconds ?? null;
    this.path = init.path ?? '';
  }
}

/* ------------------------------------------------------------------ */
/* Small guards                                                        */
/* ------------------------------------------------------------------ */

type Json = Record<string, unknown>;

function isObj(v: unknown): v is Json {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function asObj(v: unknown, path: string): Json {
  if (!isObj(v)) throw new EditionParseError(path, '객체가 아닙니다');
  return v;
}

function asStr(v: unknown, path: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new EditionParseError(path, '문자열이 아니거나 비어 있습니다');
  return v;
}

function asNum(v: unknown, path: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new EditionParseError(path, '숫자가 아닙니다');
  return v;
}

function asArr(v: unknown, path: string): unknown[] {
  if (!Array.isArray(v)) throw new EditionParseError(path, '배열이 아닙니다');
  return v;
}

function asBool(v: unknown, path: string): boolean {
  if (typeof v !== 'boolean') throw new EditionParseError(path, '불리언이 아닙니다');
  return v;
}

function asNullableStr(v: unknown, path: string): string | null {
  if (v === null || v === undefined) return null;
  if (typeof v !== 'string') throw new EditionParseError(path, '문자열 또는 null이 아닙니다');
  return v;
}

function asNullableNum(v: unknown, path: string): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new EditionParseError(path, '숫자 또는 null이 아닙니다');
  return v;
}

/* ------------------------------------------------------------------ */
/* Korean week arithmetic (GenRank week: Sunday 00:00 KST start)       */
/* ------------------------------------------------------------------ */

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAY_KO = ['일', '월', '화', '수', '목', '금', '토'];
const ORDINAL_KO = ['첫째', '둘째', '셋째', '넷째', '다섯째'];

export function parseIsoDateParts(dateStr: string): { y: number; m: number; d: number } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!m) throw new Error(`날짜 형식이 아닙니다(YYYY-MM-DD): ${dateStr}`);
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const probe = new Date(Date.UTC(y, mo - 1, d));
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== mo - 1 || probe.getUTCDate() !== d) {
    throw new Error(`존재하지 않는 날짜입니다: ${dateStr}`);
  }
  return { y, m: mo, d };
}

function isoFromUtcMs(ms: number): string {
  const dt = new Date(ms);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function dateStrToUtcMs(dateStr: string): number {
  const { y, m, d } = parseIsoDateParts(dateStr);
  return Date.UTC(y, m - 1, d);
}

export function addDays(dateStr: string, days: number): string {
  return isoFromUtcMs(dateStrToUtcMs(dateStr) + days * DAY_MS);
}

/** KST calendar date (YYYY-MM-DD) of an instant. */
export function toKstDateString(date: Date): string {
  return isoFromUtcMs(date.getTime() + KST_OFFSET_MS);
}

/** The Sunday (KST) on or before the instant — the start of its GenRank week. */
export function weekStartForDate(date: Date): string {
  const kst = new Date(date.getTime() + KST_OFFSET_MS);
  const dow = kst.getUTCDay();
  const midnightKstAsUtc = Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate());
  return isoFromUtcMs(midnightKstAsUtc - dow * DAY_MS);
}

export function weekDayOfWeek(weekStart: string): number {
  return new Date(dateStrToUtcMs(weekStart)).getUTCDay();
}

export function weekRange(weekStart: string): { start: string; end: string } {
  return { start: weekStart, end: addDays(weekStart, 6) };
}

/**
 * Sunday-start week number: week 1 is the Sun–Sat week that contains Jan 1.
 * 2026-12-27 → 53 (GenRank's "2026-53주"), 2027-01-03 → 2027-02, 2026-01-04 → 2026-02.
 */
export function weekNumberFor(weekStart: string): number {
  const ms = dateStrToUtcMs(weekStart);
  const year = new Date(ms).getUTCFullYear();
  const jan1 = Date.UTC(year, 0, 1);
  const jan1Dow = new Date(jan1).getUTCDay();
  const week1Start = jan1 - jan1Dow * DAY_MS;
  return Math.floor((ms - week1Start) / (7 * DAY_MS)) + 1;
}

/** "2026-53" — the exam's 회차 id (제 2026-53회). */
export function editionIdFor(weekStart: string): string {
  const ms = dateStrToUtcMs(weekStart);
  const year = new Date(ms).getUTCFullYear();
  const week = String(weekNumberFor(weekStart)).padStart(2, '0');
  return `${year}-${week}`;
}

/** "2026년 12월 넷째 주" */
export function koreanWeekLabel(weekStart: string): string {
  const { y, m, d } = parseIsoDateParts(weekStart);
  const ordinal = ORDINAL_KO[Math.min(4, Math.floor((d - 1) / 7))];
  return `${y}년 ${m}월 ${ordinal} 주`;
}

/** "2026년 12월 27일 (일)" */
export function formatKoreanDate(dateStr: string): string {
  const { y, m, d } = parseIsoDateParts(dateStr);
  const dow = WEEKDAY_KO[new Date(dateStrToUtcMs(dateStr)).getUTCDay()];
  return `${y}년 ${m}월 ${d}일 (${dow})`;
}

/** "12월 27일 (일)" — compact */
export function formatKoreanDateShort(dateStr: string): string {
  const { m, d } = parseIsoDateParts(dateStr);
  const dow = WEEKDAY_KO[new Date(dateStrToUtcMs(dateStr)).getUTCDay()];
  return `${m}월 ${d}일 (${dow})`;
}

export function languageCodeFor(lang: GenRankLanguage): string {
  if (lang === 'en') return 'en-us';
  if (lang === 'ja') return 'ja-jp';
  return 'ko-kr';
}

/** Public GenRank.com category page: https://www.genrank.com/ko-kr/c/{key} */
export function buildCategoryUrl(key: string, lang: GenRankLanguage = 'ko'): string {
  return `https://www.genrank.com/${languageCodeFor(lang)}/c/${encodeURIComponent(key)}`;
}

export function indexNameFor(lang: GenRankLanguage): string {
  if (lang === 'en') return '북미';
  if (lang === 'ja') return '일본';
  return '한국';
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-US').format(n);
}

/** GenRank scores are shown with one decimal (91.5, 78.0, 120.2). */
export function formatScore(score: number | null | undefined): string {
  if (score === null || score === undefined || !Number.isFinite(score)) return '—';
  return score.toFixed(1);
}

/* ------------------------------------------------------------------ */
/* Deterministic shuffle (options are rotated so ① isn't always 답)    */
/* ------------------------------------------------------------------ */

export function stableHash(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function stableShuffle<T>(items: T[], seed: string): T[] {
  const rng = mulberry32(stableHash(seed));
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* GenRank API v2 response shapes (only what this app reads)           */
/* ------------------------------------------------------------------ */

export interface RunsResponse {
  runs: {
    id: string;
    weekStart: string;
    scope: 'national' | 'regional' | string;
    language: string | null;
    status: 'running' | 'completed' | 'failed' | string;
    questionsTotal: number;
    questionsCompleted: number;
  }[];
}

export interface CategoryLeader {
  id: string;
  slug: string;
  name: string;
  score: number;
}

export interface CategoryInfo {
  key: string;
  nameKo: string;
  nameEn: string;
  nameJa: string | null;
  level: number;
  parentKey: string | null;
  questions: number;
  brands: number;
  leaders: CategoryLeader[];
}

export interface CategoriesResponse {
  total: number;
  categories: CategoryInfo[];
}

export interface RankingRow {
  id: string;
  slug: string;
  name: string;
  rank: number;
  score: number;
  previousRank: number | null;
}

export interface RankingsResponse {
  categoryKey: string;
  weekStart: string;
  previousWeek: string | null;
  methodologyVersion: string;
  total: number;
  rankings: RankingRow[];
}

export interface CitationDomain {
  domain: string;
  type: string | null;
  responses: number;
  questions: number;
  models: number;
}

export interface CitationsResponse {
  categoryKey: string;
  weekStart: string | null;
  domains: CitationDomain[];
  answers: { modelId: string; asked: number; answers: number; citedAnswers: number }[];
}

export interface ModelsResponse {
  models: { modelId: string; name: string; provider: string; weight: number }[];
}

export interface SourcesResponse {
  weekStart: string | null;
  surfaces: { modelId: string; asked: number; answers: number; citedAnswers: number }[];
  domains: { domain: string; type: string | null; responses: number }[];
}

function readStringArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is string => typeof x === 'string');
}

function numOr(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function numOrNull(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function strOrNull(v: unknown): string | null {
  return typeof v === 'string' && v.length > 0 ? v : null;
}

export function parseRunsResponse(json: unknown): RunsResponse {
  if (!isObj(json) || !Array.isArray(json.runs)) {
    throw new GenRankApiError('GET /runs 응답 형식이 올바르지 않습니다 (runs 배열 없음)', { code: 'INVALID_RESPONSE', path: '/runs' });
  }
  const runs = json.runs.map((raw, i) => {
    if (!isObj(raw)) throw new GenRankApiError(`GET /runs 응답의 runs[${i}]가 객체가 아닙니다`, { code: 'INVALID_RESPONSE', path: '/runs' });
    const weekStart = strOrNull(raw.week_start);
    const status = strOrNull(raw.status);
    if (!weekStart || !status) {
      throw new GenRankApiError(`GET /runs 응답의 runs[${i}]에 week_start/status가 없습니다`, { code: 'INVALID_RESPONSE', path: '/runs' });
    }
    return {
      id: strOrNull(raw.id) ?? `run-${i}`,
      weekStart,
      scope: strOrNull(raw.scope) ?? 'national',
      language: strOrNull(raw.language),
      status,
      questionsTotal: numOr(raw.questions_total, 0),
      questionsCompleted: numOr(raw.questions_completed, 0),
    };
  });
  return { runs };
}

export function parseCategoriesResponse(json: unknown): CategoriesResponse {
  if (!isObj(json) || !Array.isArray(json.categories)) {
    throw new GenRankApiError('GET /categories 응답 형식이 올바르지 않습니다 (categories 배열 없음)', { code: 'INVALID_RESPONSE', path: '/categories' });
  }
  const categories = json.categories.map((raw, i) => {
    if (!isObj(raw)) throw new GenRankApiError(`GET /categories 응답의 categories[${i}]가 객체가 아닙니다`, { code: 'INVALID_RESPONSE', path: '/categories' });
    const key = strOrNull(raw.key);
    if (!key) throw new GenRankApiError(`GET /categories 응답의 categories[${i}]에 key가 없습니다`, { code: 'INVALID_RESPONSE', path: '/categories' });
    const leadersRaw = Array.isArray(raw.leaders) ? raw.leaders : [];
    const leaders: CategoryLeader[] = [];
    for (const l of leadersRaw) {
      if (!isObj(l)) continue;
      const name = strOrNull(l.name);
      if (!name) continue;
      leaders.push({
        id: strOrNull(l.id) ?? name,
        slug: strOrNull(l.slug) ?? name,
        name,
        score: numOr(l.score, 0),
      });
    }
    return {
      key,
      nameKo: strOrNull(raw.name_ko) ?? key,
      nameEn: strOrNull(raw.name_en) ?? key,
      nameJa: strOrNull(raw.name_ja),
      level: numOr(raw.level, 0),
      parentKey: strOrNull(raw.parent_key),
      questions: numOr(raw.questions, 0),
      brands: numOr(raw.brands, 0),
      leaders,
    };
  });
  return { total: numOr(json.total, categories.length), categories };
}

export function parseRankingsResponse(json: unknown): RankingsResponse {
  if (!isObj(json) || !Array.isArray(json.rankings)) {
    throw new GenRankApiError('GET /categories/{key}/rankings 응답 형식이 올바르지 않습니다', { code: 'INVALID_RESPONSE', path: '/rankings' });
  }
  const category = isObj(json.category) ? json.category : {};
  const rankings = json.rankings.map((raw, i) => {
    if (!isObj(raw)) throw new GenRankApiError(`rankings[${i}]가 객체가 아닙니다`, { code: 'INVALID_RESPONSE', path: '/rankings' });
    const name = strOrNull(raw.name);
    if (!name) throw new GenRankApiError(`rankings[${i}]에 name이 없습니다`, { code: 'INVALID_RESPONSE', path: '/rankings' });
    return {
      id: strOrNull(raw.id) ?? name,
      slug: strOrNull(raw.slug) ?? name,
      name,
      rank: numOr(raw.rank, i + 1),
      score: numOr(raw.score, 0),
      previousRank: numOrNull(raw.previous_rank),
    };
  });
  return {
    categoryKey: strOrNull(category.key) ?? '',
    weekStart: strOrNull(json.week_start) ?? '',
    previousWeek: strOrNull(json.previous_week),
    methodologyVersion: strOrNull(json.methodology_version) ?? '',
    total: numOr(json.total, rankings.length),
    rankings,
  };
}

export function parseCitationsResponse(json: unknown): CitationsResponse {
  if (!isObj(json) || !Array.isArray(json.domains)) {
    throw new GenRankApiError('GET /categories/{key}/citations 응답 형식이 올바르지 않습니다', { code: 'INVALID_RESPONSE', path: '/citations' });
  }
  const category = isObj(json.category) ? json.category : {};
  const domains: CitationDomain[] = [];
  for (const raw of json.domains) {
    if (!isObj(raw)) continue;
    const domain = strOrNull(raw.domain);
    if (!domain) continue;
    domains.push({
      domain,
      type: strOrNull(raw.type),
      responses: numOr(raw.responses, 0),
      questions: numOr(raw.questions, 0),
      models: numOr(raw.models, 0),
    });
  }
  const answers = (Array.isArray(json.answers) ? json.answers : []).flatMap((raw) => {
    if (!isObj(raw)) return [];
    const modelId = strOrNull(raw.model_id);
    if (!modelId) return [];
    return [{ modelId, asked: numOr(raw.asked, 0), answers: numOr(raw.answers, 0), citedAnswers: numOr(raw.cited_answers, 0) }];
  });
  return {
    categoryKey: strOrNull(category.key) ?? '',
    weekStart: strOrNull(json.week_start),
    domains,
    answers,
  };
}

export function parseModelsResponse(json: unknown): ModelsResponse {
  if (!isObj(json) || !Array.isArray(json.models)) {
    throw new GenRankApiError('GET /models 응답 형식이 올바르지 않습니다', { code: 'INVALID_RESPONSE', path: '/models' });
  }
  const models: ModelsResponse['models'] = [];
  for (const raw of json.models) {
    if (!isObj(raw)) continue;
    const name = strOrNull(raw.name);
    if (!name) continue;
    models.push({
      modelId: strOrNull(raw.model_id) ?? name,
      name,
      provider: strOrNull(raw.provider) ?? '',
      weight: numOr(raw.weight, 0),
    });
  }
  return { models };
}

export function parseSourcesResponse(json: unknown): SourcesResponse {
  if (!isObj(json) || !Array.isArray(json.surfaces)) {
    throw new GenRankApiError('GET /sources 응답 형식이 올바르지 않습니다', { code: 'INVALID_RESPONSE', path: '/sources' });
  }
  const surfaces = [];
  for (const raw of json.surfaces) {
    if (!isObj(raw)) continue;
    const modelId = strOrNull(raw.model_id);
    if (!modelId) continue;
    surfaces.push({ modelId, asked: numOr(raw.asked, 0), answers: numOr(raw.answers, 0), citedAnswers: numOr(raw.cited_answers, 0) });
  }
  const domains = [];
  for (const raw of Array.isArray(json.domains) ? json.domains : []) {
    if (!isObj(raw)) continue;
    const domain = strOrNull(raw.domain);
    if (!domain) continue;
    domains.push({ domain, type: strOrNull(raw.type), responses: numOr(raw.responses, 0) });
  }
  return { weekStart: strOrNull(json.week_start), surfaces, domains };
}

/* ------------------------------------------------------------------ */
/* Edition validator (public/data/*.json → EditionData)                */
/* ------------------------------------------------------------------ */

function parseEditionOption(raw: unknown, path: string): EditionOption {
  const o = asObj(raw, path);
  const isSample = asBool(o.isSample, `${path}.isSample`);
  return {
    id: asStr(o.id, `${path}.id`),
    brand: asStr(o.brand, `${path}.brand`),
    brandSlug: asNullableStr(o.brandSlug, `${path}.brandSlug`),
    rank: asNullableNum(o.rank, `${path}.rank`),
    score: asNullableNum(o.score, `${path}.score`),
    previousRank: asNullableNum(o.previousRank, `${path}.previousRank`),
    verified: asBool(o.verified, `${path}.verified`),
    isSample,
    note: asNullableStr(o.note, `${path}.note`),
  };
}

function parseEditionQuestion(raw: unknown, index: number): EditionQuestion {
  const path = `questions[${index}]`;
  const q = asObj(raw, path);
  const optionsRaw = asArr(q.options, `${path}.options`);
  if (optionsRaw.length !== 4) throw new EditionParseError(`${path}.options`, `4지선다여야 합니다 (현재 ${optionsRaw.length}개)`);
  const options = optionsRaw.map((o, i) => parseEditionOption(o, `${path}.options[${i}]`));
  const ids = new Set(options.map((o) => o.id));
  if (ids.size !== 4) throw new EditionParseError(`${path}.options`, '보기 id가 중복됩니다');
  const answerOptionId = asStr(q.answerOptionId, `${path}.answerOptionId`);
  if (!ids.has(answerOptionId)) throw new EditionParseError(`${path}.answerOptionId`, `정답 id(${answerOptionId})가 보기에 없습니다`);

  let citation: EditionCitation | null = null;
  if (q.citation !== null && q.citation !== undefined) {
    const c = asObj(q.citation, `${path}.citation`);
    citation = {
      domain: asStr(c.domain, `${path}.citation.domain`),
      responses: asNum(c.responses, `${path}.citation.responses`),
      questions: asNullableNum(c.questions, `${path}.citation.questions`),
      type: asNullableStr(c.type, `${path}.citation.type`),
      isSample: asBool(c.isSample, `${path}.citation.isSample`),
    };
  }

  const number = asNum(q.number, `${path}.number`);
  if (number !== index + 1) throw new EditionParseError(`${path}.number`, `문항 번호가 순서(${index + 1})와 다릅니다`);

  const kindRaw = asStr(q.kind, `${path}.kind`);
  if (kindRaw !== 'category' && kindRaw !== 'question') throw new EditionParseError(`${path}.kind`, 'category 또는 question이어야 합니다');

  return {
    id: asStr(q.id, `${path}.id`),
    number,
    points: asNum(q.points, `${path}.points`),
    kind: kindRaw,
    categoryKey: asNullableStr(q.categoryKey, `${path}.categoryKey`),
    categoryName: asStr(q.categoryName, `${path}.categoryName`),
    categoryUrl: asNullableStr(q.categoryUrl, `${path}.categoryUrl`),
    categoryBrands: asNullableNum(q.categoryBrands, `${path}.categoryBrands`),
    categoryQuestions: asNullableNum(q.categoryQuestions, `${path}.categoryQuestions`),
    questionText: asNullableStr(q.questionText, `${path}.questionText`),
    prompt: asStr(q.prompt, `${path}.prompt`),
    answerOptionId,
    options,
    citation,
    weekStart: asStr(q.weekStart, `${path}.weekStart`),
    methodologyVersion: asStr(q.methodologyVersion, `${path}.methodologyVersion`),
    hasSampleOptions: options.some((o) => o.isSample),
  };
}

export function parseEdition(json: unknown): EditionData {
  const root = asObj(json, '$');
  const schemaVersion = asNum(root.schemaVersion, 'schemaVersion');
  if (schemaVersion !== EDITION_SCHEMA_VERSION) {
    throw new EditionParseError('schemaVersion', `지원하지 않는 스키마 버전입니다: ${schemaVersion}`);
  }
  const dataSourceRaw = asStr(root.dataSource, 'dataSource');
  if (dataSourceRaw !== 'seed' && dataSourceRaw !== 'live') throw new EditionParseError('dataSource', 'seed 또는 live여야 합니다');
  const languageRaw = asStr(root.language, 'language');
  if (languageRaw !== 'ko' && languageRaw !== 'en' && languageRaw !== 'ja') throw new EditionParseError('language', 'ko/en/ja 중 하나여야 합니다');

  const sourceObj = asObj(root.source, 'source');
  const source: EditionSource = {
    name: asStr(sourceObj.name, 'source.name'),
    attribution: asStr(sourceObj.attribution, 'source.attribution'),
    siteUrl: asStr(sourceObj.siteUrl, 'source.siteUrl'),
    contestUrl: asStr(sourceObj.contestUrl, 'source.contestUrl'),
    apiDocsUrl: asStr(sourceObj.apiDocsUrl, 'source.apiDocsUrl'),
    termsUrl: asStr(sourceObj.termsUrl, 'source.termsUrl'),
  };
  if (source.attribution !== GENRANK_ATTRIBUTION) {
    throw new EditionParseError('source.attribution', `"${GENRANK_ATTRIBUTION}" 문구가 필요합니다`);
  }

  const statsObj = asObj(root.stats, 'stats');
  const stats: EditionStats = {
    aiServices: readStringArray(statsObj.aiServices),
    categoryCount: asNullableNum(statsObj.categoryCount, 'stats.categoryCount'),
    questionCount: asNullableNum(statsObj.questionCount, 'stats.questionCount'),
    answerCount: asNullableNum(statsObj.answerCount, 'stats.answerCount'),
    verified: asBool(statsObj.verified, 'stats.verified'),
  };
  if (stats.aiServices.length === 0) throw new EditionParseError('stats.aiServices', 'AI 서비스 목록이 비어 있습니다');

  const findings = asArr(root.findings, 'findings').map((raw, i) => {
    const f = asObj(raw, `findings[${i}]`);
    return {
      id: asStr(f.id, `findings[${i}].id`),
      kind: asStr(f.kind, `findings[${i}].kind`),
      text: asStr(f.text, `findings[${i}].text`),
      verified: asBool(f.verified, `findings[${i}].verified`),
    };
  });

  const questionsRaw = asArr(root.questions, 'questions');
  if (questionsRaw.length === 0) throw new EditionParseError('questions', '문항이 하나도 없습니다');
  const questions = questionsRaw.map((q, i) => parseEditionQuestion(q, i));

  const weekStart = asStr(root.weekStart, 'weekStart');
  const weekEnd = asStr(root.weekEnd, 'weekEnd');
  const expectedRange = weekRange(weekStart);
  if (weekEnd !== expectedRange.end) throw new EditionParseError('weekEnd', `weekStart(${weekStart})의 토요일(${expectedRange.end})이어야 합니다`);

  return {
    schemaVersion,
    slug: asStr(root.slug, 'slug'),
    dataSource: dataSourceRaw,
    isDemo: asBool(root.isDemo, 'isDemo'),
    editionId: asStr(root.editionId, 'editionId'),
    year: asNum(root.year, 'year'),
    weekNumber: asNum(root.weekNumber, 'weekNumber'),
    weekStart,
    weekEnd,
    editionDate: asStr(root.editionDate, 'editionDate'),
    koreanWeekLabel: asStr(root.koreanWeekLabel, 'koreanWeekLabel'),
    methodologyVersion: asStr(root.methodologyVersion, 'methodologyVersion'),
    language: languageRaw,
    generatedAt: asStr(root.generatedAt, 'generatedAt'),
    source,
    stats,
    findings,
    questions,
  };
}

export function buildIndexEntry(edition: EditionData): EditionIndexEntry {
  const catMap = new Map<string, string>();
  for (const q of edition.questions) {
    if (q.categoryKey && !catMap.has(q.categoryKey)) catMap.set(q.categoryKey, q.categoryName);
  }
  return {
    slug: edition.slug,
    editionId: edition.editionId,
    weekStart: edition.weekStart,
    weekEnd: edition.weekEnd,
    koreanWeekLabel: edition.koreanWeekLabel,
    editionDate: edition.editionDate,
    methodologyVersion: edition.methodologyVersion,
    dataSource: edition.dataSource,
    isDemo: edition.isDemo,
    questionCount: edition.questions.length,
    headline: edition.findings[0]?.text ?? '',
    categories: Array.from(catMap, ([key, name]) => ({ key, name })),
  };
}

export function parseEditionIndex(json: unknown): EditionIndex {
  const root = asObj(json, '$index');
  const editions: EditionIndexEntry[] = asArr(root.editions, 'index.editions').map((raw, i) => {
    const e = asObj(raw, `index.editions[${i}]`);
    return {
      slug: asStr(e.slug, `index.editions[${i}].slug`),
      editionId: asStr(e.editionId, `index.editions[${i}].editionId`),
      weekStart: asStr(e.weekStart, `index.editions[${i}].weekStart`),
      weekEnd: asStr(e.weekEnd, `index.editions[${i}].weekEnd`),
      koreanWeekLabel: asStr(e.koreanWeekLabel, `index.editions[${i}].koreanWeekLabel`),
      editionDate: asStr(e.editionDate, `index.editions[${i}].editionDate`),
      methodologyVersion: asStr(e.methodologyVersion, `index.editions[${i}].methodologyVersion`),
      dataSource: asStr(e.dataSource, `index.editions[${i}].dataSource`) === 'live' ? ('live' as const) : ('seed' as const),
      isDemo: asBool(e.isDemo, `index.editions[${i}].isDemo`),
      questionCount: asNum(e.questionCount, `index.editions[${i}].questionCount`),
      headline: typeof e.headline === 'string' ? e.headline : '',
      categories: asArr(e.categories, `index.editions[${i}].categories`).map((c, j) => {
        const co = asObj(c, `index.editions[${i}].categories[${j}]`);
        return { key: asStr(co.key, `index.editions[${i}].categories[${j}].key`), name: asStr(co.name, `index.editions[${i}].categories[${j}].name`) };
      }),
    };
  });
  return { schemaVersion: numOr(root.schemaVersion, 1), updatedAt: strOrNull(root.updatedAt) ?? '', editions };
}

/* ------------------------------------------------------------------ */
/* GenRank API v2 client                                               */
/* ------------------------------------------------------------------ */

export interface GenRankDataSource {
  listRuns(weeks?: number): Promise<RunsResponse>;
  listCategories(limit?: number): Promise<CategoriesResponse>;
  getCategoryRankings(key: string, week?: string, limit?: number): Promise<RankingsResponse>;
  getCategoryCitations(key: string, week?: string): Promise<CitationsResponse>;
  listModels(): Promise<ModelsResponse>;
  getSources(week?: string, scope?: string): Promise<SourcesResponse>;
}

export interface GenRankClientOptions {
  baseUrl?: string;
  language?: GenRankLanguage;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  maxRetries?: number;
  sleep?: (ms: number) => Promise<void>;
  onRequest?: (info: { path: string; attempt: number; status: number | null }) => void;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class GenRankClient implements GenRankDataSource {
  private apiKey: string;
  private baseUrl: string;
  private language: GenRankLanguage;
  private fetchImpl: typeof fetch;
  private timeoutMs: number;
  private maxRetries: number;
  private sleep: (ms: number) => Promise<void>;
  private onRequest: ((info: { path: string; attempt: number; status: number | null }) => void) | undefined;

  constructor(apiKey: string, options: GenRankClientOptions = {}) {
    if (!apiKey || !apiKey.startsWith('grk_')) {
      throw new GenRankApiError('GenRank API 키가 없습니다. GRK_API_KEY 환경변수에 grk_ 로 시작하는 키를 넣어 주세요.', { code: 'MISSING_KEY' });
    }
    this.apiKey = apiKey;
    this.baseUrl = (options.baseUrl ?? GENRANK_API_BASE).replace(/\/$/, '');
    this.language = options.language ?? 'ko';
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 20000;
    this.maxRetries = options.maxRetries ?? 2;
    this.sleep = options.sleep ?? defaultSleep;
    this.onRequest = options.onRequest;
  }

  private buildUrl(path: string, params: Record<string, string | number | undefined>): string {
    const url = new URL(this.baseUrl + path);
    url.searchParams.set('language', this.language);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined) url.searchParams.set(k, String(v));
    }
    return url.toString();
  }

  private async requestJson<T>(path: string, params: Record<string, string | number | undefined>, parse: (json: unknown) => T): Promise<T> {
    const url = this.buildUrl(path, params);
    let attempt = 0;
    for (;;) {
      attempt += 1;
      this.onRequest?.({ path, attempt, status: null });
      let res: Response;
      try {
        res = await this.fetchImpl(url, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            Accept: 'application/json',
          },
          signal: AbortSignal.timeout(this.timeoutMs),
        });
      } catch (err) {
        // Network error / timeout — retry like a transient failure
        if (attempt <= this.maxRetries) {
          await this.sleep(600 * attempt);
          continue;
        }
        const message = err instanceof Error ? err.message : String(err);
        throw new GenRankApiError(`GenRank API 요청 실패 (${path}): ${message}`, { code: 'NETWORK_ERROR', path });
      }
      this.onRequest?.({ path, attempt, status: res.status });

      if (res.ok) {
        let json: unknown;
        try {
          json = await res.json();
        } catch {
          throw new GenRankApiError(`GenRank API 응답을 JSON으로 읽지 못했습니다 (${path})`, { status: res.status, code: 'INVALID_JSON', path });
        }
        return parse(json);
      }

      let body: Json = {};
      try {
        const parsed: unknown = await res.json();
        if (isObj(parsed)) body = parsed;
      } catch {
        body = {};
      }
      const code = strOrNull(body.code) ?? `HTTP_${res.status}`;
      const message = strOrNull(body.error) ?? `GenRank API 오류 (HTTP ${res.status})`;
      const retryAfterHeader = Number(res.headers.get('retry-after'));
      const retryAfter = numOrNull(body.retry_after_seconds) ?? (Number.isFinite(retryAfterHeader) && retryAfterHeader > 0 ? retryAfterHeader : null);
      const retryable = res.status === 429 || res.status === 503 || res.status === 502 || res.status === 504;
      if (retryable && attempt <= this.maxRetries) {
        // 429 retries count against the minute window, so wait Retry-After exactly (capped),
        // never retry instantly.
        const waitMs = Math.min(Math.max((retryAfter ?? 2 * attempt) * 1000, 500), 65000);
        this.onRequest?.({ path, attempt, status: res.status });
        await this.sleep(waitMs);
        continue;
      }
      throw new GenRankApiError(`${message} (${path}, HTTP ${res.status})`, { status: res.status, code, retryAfterSeconds: retryAfter, path });
    }
  }

  listRuns(weeks = 3): Promise<RunsResponse> {
    return this.requestJson('/runs', { weeks, scope: 'national' }, parseRunsResponse);
  }

  listCategories(limit = 1000): Promise<CategoriesResponse> {
    return this.requestJson('/categories', { limit }, parseCategoriesResponse);
  }

  getCategoryRankings(key: string, week?: string, limit = 8): Promise<RankingsResponse> {
    return this.requestJson(`/categories/${encodeURIComponent(key)}/rankings`, { week, limit }, parseRankingsResponse);
  }

  getCategoryCitations(key: string, week?: string): Promise<CitationsResponse> {
    return this.requestJson(`/categories/${encodeURIComponent(key)}/citations`, { week, limit: 10, urls: 0 }, parseCitationsResponse);
  }

  listModels(): Promise<ModelsResponse> {
    return this.requestJson('/models', { scope: 'national' }, parseModelsResponse);
  }

  getSources(week?: string, scope = 'national'): Promise<SourcesResponse> {
    return this.requestJson('/sources', { week, scope, limit: 5 }, parseSourcesResponse);
  }
}

/* ------------------------------------------------------------------ */
/* Weekly edition builder (live API → EditionData)                     */
/* ------------------------------------------------------------------ */

export interface BuildEditionOptions {
  /** weekStart of the edition already on disk; if the latest completed run equals it, nothing is rebuilt */
  existingWeekStart?: string | null;
  /** Build a specific week (must be a completed run) instead of the latest one */
  weekStart?: string | null;
  language?: GenRankLanguage;
  now?: () => Date;
  maxQuestions?: number;
  pointsPerQuestion?: number;
  /** Called for every API request the client makes (for logs) */
  log?: (line: string) => void;
}

export interface BuildEditionResult {
  status: 'created' | 'unchanged';
  weekStart: string;
  edition: EditionData | null;
}

function pickLatestCompletedRun(runs: RunsResponse['runs'], language: GenRankLanguage): string | null {
  const completed = runs
    .filter((r) => r.status === 'completed' && r.scope === 'national' && (r.language === null || r.language === language))
    .map((r) => r.weekStart)
    .filter((w) => /^\d{4}-\d{2}-\d{2}$/.test(w))
    .sort()
    .reverse();
  return completed[0] ?? null;
}

function rootOf(key: string, byKey: Map<string, CategoryInfo>): string {
  let cur = byKey.get(key);
  let guard = 0;
  while (cur && cur.parentKey && byKey.has(cur.parentKey) && guard < 20) {
    cur = byKey.get(cur.parentKey);
    guard += 1;
  }
  return cur ? cur.key : key;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function isQuestionFriendlyName(name: string): boolean {
  const t = name.trim();
  if (t.length < 2 || t.length > 16) return false;
  if (/[()\[\]{}]/.test(t)) return false;
  return true;
}

/**
 * Pick candidate categories for question slots: leaf-first, well-populated, short names,
 * spread across distinct top-level branches. Fully deterministic for a given week.
 */
export function selectCandidateCategories(categories: CategoryInfo[], weekStart: string, maxQuestions: number): CategoryInfo[] {
  const byKey = new Map(categories.map((c) => [c.key, c]));
  const parentKeys = new Set<string>();
  for (const c of categories) {
    if (c.parentKey) parentKeys.add(c.parentKey);
  }
  const eligible = categories.filter((c) => {
    if (c.leaders.length < 3) return false;
    if (c.brands < 6) return false;
    if (c.questions < 2) return false;
    if (!isQuestionFriendlyName(c.nameKo)) return false;
    return true;
  });
  const scored = eligible.map((c) => {
    const leaf = !parentKeys.has(c.key);
    const brandBand = c.brands <= 800 ? 1 : 0; // too huge a category is less "quiz-like" but still ok
    const qBand = c.questions >= 2 && c.questions <= 120 ? 1 : 0;
    // Prefer leaf, mid-size categories; deterministic jitter from the week key.
    const jitter = (stableHash(`${weekStart}:${c.key}`) % 1000) / 1000;
    const score = (leaf ? 100 : 0) + brandBand * 20 + qBand * 20 + Math.min(c.brands, 200) / 20 + jitter;
    return { c, score, root: rootOf(c.key, byKey) };
  });
  scored.sort((a, b) => b.score - a.score || a.c.key.localeCompare(b.c.key));

  const picked: CategoryInfo[] = [];
  const usedRoots = new Set<string>();
  for (const s of scored) {
    if (picked.length >= maxQuestions) break;
    if (usedRoots.has(s.root)) continue;
    picked.push(s.c);
    usedRoots.add(s.root);
  }
  // Fallback: allow the same root again if not enough distinct branches
  if (picked.length < maxQuestions) {
    const pickedKeys = new Set(picked.map((c) => c.key));
    for (const s of scored) {
      if (picked.length >= maxQuestions) break;
      if (pickedKeys.has(s.c.key)) continue;
      picked.push(s.c);
      pickedKeys.add(s.c.key);
    }
  }
  return picked;
}

export async function buildEditionFromApi(client: GenRankDataSource, options: BuildEditionOptions = {}): Promise<BuildEditionResult> {
  const language: GenRankLanguage = options.language ?? 'ko';
  const maxQuestions = options.maxQuestions ?? DEFAULT_QUESTION_COUNT;
  const pointsPerQuestion = options.pointsPerQuestion ?? DEFAULT_POINTS_PER_QUESTION;
  const log = options.log ?? (() => {});
  const now = options.now ?? (() => new Date());

  const runs = await client.listRuns(3);
  const latestCompleted = pickLatestCompletedRun(runs.runs, language);
  let weekStart: string | null;
  if (options.weekStart) {
    const ok = runs.runs.some(
      (r) => r.weekStart === options.weekStart && r.status === 'completed' && r.scope === 'national' && (r.language === null || r.language === language),
    );
    if (!ok) {
      throw new GenRankApiError(`${options.weekStart} 주차는 아직 완료(completed)되지 않았습니다. 최신 완료 주: ${latestCompleted ?? '없음'}`, {
        code: 'WEEK_NOT_COMPLETED',
        path: '/runs',
      });
    }
    weekStart = options.weekStart;
  } else {
    weekStart = latestCompleted;
  }
  if (!weekStart) {
    throw new GenRankApiError('완료(completed)된 한국 지수 주간 런이 없습니다. 잠시 후 다시 시도해 주세요.', { code: 'NO_COMPLETED_EDITION', path: '/runs' });
  }
  log(`최신 완료 에디션: ${weekStart}`);
  if (options.existingWeekStart && options.existingWeekStart === weekStart) {
    return { status: 'unchanged', weekStart, edition: null };
  }

  const models = await client.listModels();
  const categories = await client.listCategories(1000);
  const sources = await client.getSources(weekStart, 'national');

  const aiServices = models.models.map((m) => m.name);
  const aiCount = aiServices.length || 6;

  const candidates = selectCandidateCategories(categories.categories, weekStart, maxQuestions * 3);
  log(`후보 카테고리 ${candidates.length}개 (전체 ${categories.total}개)`);

  const questions: EditionQuestion[] = [];
  let methodologyVersion = '';

  for (const cat of candidates) {
    if (questions.length >= maxQuestions) break;
    let rankings: RankingsResponse;
    try {
      rankings = await client.getCategoryRankings(cat.key, weekStart, 8);
    } catch (err) {
      log(`건너뜀 ${cat.key}: rankings 실패 (${err instanceof Error ? err.message : String(err)})`);
      continue;
    }
    const top4 = rankings.rankings
      .filter((r) => r.rank >= 1 && r.rank <= 4)
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 4);
    if (top4.length < 4) {
      log(`건너뜀 ${cat.key}: 상위 4개 브랜드가 없음 (${top4.length}개)`);
      continue;
    }
    if (!methodologyVersion) methodologyVersion = rankings.methodologyVersion || '';

    let citation: EditionCitation | null = null;
    try {
      const cites = await client.getCategoryCitations(cat.key, weekStart);
      const top = cites.domains.slice().sort((a, b) => b.responses - a.responses)[0];
      if (top) {
        citation = { domain: top.domain, responses: top.responses, questions: top.questions, type: top.type, isSample: false };
      }
    } catch (err) {
      log(`인용 출처 없음 ${cat.key}: ${err instanceof Error ? err.message : String(err)}`);
    }

    const shuffled = stableShuffle(top4, `${weekStart}:${cat.key}:options`);
    const options: EditionOption[] = shuffled.map((row, i) => ({
      id: String(i + 1),
      brand: row.name,
      brandSlug: row.slug,
      rank: row.rank,
      score: round1(row.score),
      previousRank: row.previousRank,
      verified: true,
      isSample: false,
      note: null,
    }));
    const answer = options.find((o) => o.rank === 1);
    if (!answer) continue;

    const number = questions.length + 1;
    questions.push({
      id: `q${number}`,
      number,
      points: pointsPerQuestion,
      kind: 'category',
      categoryKey: cat.key,
      categoryName: cat.nameKo,
      categoryUrl: buildCategoryUrl(cat.key, language),
      categoryBrands: cat.brands,
      categoryQuestions: cat.questions,
      questionText: null,
      prompt: `이번 주 AI ${aiCount}곳이 ‘${cat.nameKo}’에서 가장 많이 이름을 올린 브랜드는?`,
      answerOptionId: answer.id,
      options,
      citation,
      weekStart,
      methodologyVersion: methodologyVersion || rankings.methodologyVersion || '',
      hasSampleOptions: false,
    });
  }

  if (questions.length < maxQuestions) {
    throw new GenRankApiError(
      `문항을 ${questions.length}개밖에 만들지 못했습니다 (필요: ${maxQuestions}개). 후보 카테고리가 부족합니다 — 잠시 후 다시 시도해 주세요.`,
      { code: 'NOT_ENOUGH_QUESTIONS', path: '/categories' },
    );
  }

  // Stats
  const parentKeys = new Set(categories.categories.map((c) => c.parentKey).filter((k): k is string => !!k));
  const leafQuestions = categories.categories.filter((c) => !parentKeys.has(c.key)).reduce((sum, c) => sum + c.questions, 0);
  const answerCount = sources.surfaces.reduce((sum, s) => sum + s.answers, 0);
  const stats: EditionStats = {
    aiServices,
    categoryCount: categories.total,
    questionCount: leafQuestions > 0 ? leafQuestions : null,
    answerCount: answerCount > 0 ? answerCount : null,
    verified: true,
  };

  // Findings (all computed from this week's API responses)
  const findings: EditionFinding[] = [];
  const changed = questions.filter((q) => {
    const l = q.options.find((o) => o.rank === 1);
    return l && l.previousRank !== null && l.previousRank !== 1;
  });
  if (changed.length > 0) {
    findings.push({
      id: 'leaders-changed',
      kind: 'change',
      text: `이번 주 시험에 나온 ${questions.length}개 카테고리 중 ${changed.length}곳에서 1위가 지난주와 바뀌었습니다`,
      verified: true,
    });
  } else if (questions.some((q) => q.options.some((o) => o.rank === 1 && o.previousRank === 1))) {
    findings.push({
      id: 'leaders-same',
      kind: 'change',
      text: `이번 주 시험에 나온 ${questions.length}개 카테고리는 1위가 모두 지난주와 같았습니다`,
      verified: true,
    });
  }

  const races = questions.flatMap((q) => {
    const r1 = q.options.find((o) => o.rank === 1);
    const r2 = q.options.find((o) => o.rank === 2);
    if (!r1 || !r2 || r1.score === null || r2.score === null) return [];
    return [{ q, r1, r2, gap: r1.score - r2.score }];
  });
  if (races.length > 0) {
    const closest = races.slice().sort((a, b) => a.gap - b.gap)[0];
    findings.push({
      id: 'closest-race',
      kind: 'closest',
      text: `가장 치열했던 ${closest.q.categoryName} — 1위 ${closest.r1.brand}(${formatScore(closest.r1.score)})와 2위 ${closest.r2.brand}(${formatScore(closest.r2.score)}), 점수 차 ${closest.gap.toFixed(1)}점`,
      verified: true,
    });
  }

  const topCited = sources.domains.slice().sort((a, b) => b.responses - a.responses)[0];
  if (topCited) {
    findings.push({
      id: 'top-cited',
      kind: 'citation',
      text: `이번 주 AI 답변이 가장 많이 인용한 출처는 ${topCited.domain} (답변 ${formatNumber(topCited.responses)}개)`,
      verified: true,
    });
  }

  findings.push({
    id: 'scale',
    kind: 'scale',
    text: `이번 주 GenRank ${indexNameFor(language)} 지수 — AI ${aiCount}곳 · 카테고리 ${formatNumber(stats.categoryCount ?? 0)}개${stats.questionCount ? ` · 질문 ${formatNumber(stats.questionCount)}개` : ''}${stats.answerCount ? ` · 답변 ${formatNumber(stats.answerCount)}건` : ''}`,
    verified: true,
  });

  const generatedAt = now().toISOString();
  const range = weekRange(weekStart);
  const edition: EditionData = {
    schemaVersion: EDITION_SCHEMA_VERSION,
    slug: weekStart,
    dataSource: 'live',
    isDemo: false,
    editionId: editionIdFor(weekStart),
    year: new Date(dateStrToUtcMs(weekStart)).getUTCFullYear(),
    weekNumber: weekNumberFor(weekStart),
    weekStart,
    weekEnd: range.end,
    editionDate: weekStart,
    koreanWeekLabel: koreanWeekLabel(weekStart),
    methodologyVersion: methodologyVersion || 'v7',
    language,
    generatedAt,
    source: {
      name: 'GenRank.com',
      attribution: GENRANK_ATTRIBUTION,
      siteUrl: GENRANK_SITE_URL,
      contestUrl: GENRANK_CONTEST_URL,
      apiDocsUrl: GENRANK_API_DOCS_URL,
      termsUrl: GENRANK_TERMS_URL,
    },
    stats,
    findings,
    questions,
  };
  return { status: 'created', weekStart, edition };
}
