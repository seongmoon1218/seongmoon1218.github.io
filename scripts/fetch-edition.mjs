#!/usr/bin/env node
/**
 * Weekly edition builder — reads GenRank.com API v2 and writes the new exam edition.
 *
 *   GRK_API_KEY=grk_... npm run fetch-edition            # latest completed week (skips if already on disk)
 *   GRK_API_KEY=grk_... npm run fetch-edition -- --force  # rebuild the latest week even if it exists
 *   GRK_API_KEY=grk_... npm run fetch-edition -- --week=2026-12-27
 *   GRK_API_KEY=grk_... npm run fetch-edition -- --dry-run
 *
 * What it does (≈14 API requests per new edition):
 *   GET /runs?language=ko&weeks=3&scope=national   → latest completed week_start
 *   GET /models?language=ko                        → AI surfaces (이름 6곳)
 *   GET /categories?language=ko&limit=1000         → category tree + leaders
 *   GET /sources?language=ko&scope=national        → index-wide answer counts + top cited domain
 *   GET /categories/{key}/rankings?week=…&limit=8  → top 4 brands (1위 = 정답, 2~4위 = 오답 보기) ×5
 *   GET /categories/{key}/citations?week=…         → most cited domain ×5
 *
 * Output: public/data/editions/{weekStart}.json, index.json, latest-edition.json
 * The API key is read from the environment only — never written to disk, never bundled.
 */
import { GenRankClient, GenRankApiError, buildEditionFromApi, weekStartForDate } from '../src/lib/genrank-api.ts';
import { readLatestEditionFile, listEditionSlugs, writeEdition, DATA_DIR } from './edition-files.mjs';

function parseArgs(argv) {
  const args = { force: false, dryRun: false, week: null };
  for (const a of argv) {
    if (a === '--force') args.force = true;
    else if (a === '--dry-run') args.dryRun = true;
    else if (a.startsWith('--week=')) args.week = a.slice('--week='.length);
    else if (a === '--help' || a === '-h') args.help = true;
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
if (args.help) {
  console.log('Usage: GRK_API_KEY=grk_... node --experimental-strip-types scripts/fetch-edition.mjs [--force] [--dry-run] [--week=YYYY-MM-DD]');
  process.exit(0);
}

const apiKey = process.env.GRK_API_KEY || process.env.GENRANK_API_KEY || '';
if (!apiKey) {
  console.error('[fetch-edition] GRK_API_KEY 환경변수가 없습니다.');
  console.error('  로컬:   GRK_API_KEY=grk_... npm run fetch-edition');
  console.error('  GitHub: Settings → Secrets and variables → Actions → GRK_API_KEY');
  console.error('  (키는 https://www.genrank.com/api-key 에서 Google 로그인 후 무료 발급)');
  process.exit(1);
}

const language = process.env.GENRANK_LANGUAGE === 'en' || process.env.GENRANK_LANGUAGE === 'ja' ? process.env.GENRANK_LANGUAGE : 'ko';

const latest = readLatestEditionFile();
const existingWeekStart = latest && latest.language === language ? latest.weekStart : listEditionSlugs()[0] ?? null;

console.log(`[fetch-edition] language=${language} · 디스크 최신 에디션=${existingWeekStart ?? '없음'} · force=${args.force} · dryRun=${args.dryRun}`);

const client = new GenRankClient(apiKey, {
  language,
  onRequest: (info) => {
    if (info.status === null) console.log(`  → GET ${info.path} (시도 ${info.attempt})`);
    else if (info.status >= 400) console.log(`  ← HTTP ${info.status} ${info.path} (시도 ${info.attempt})`);
  },
});

try {
  const result = await buildEditionFromApi(client, {
    existingWeekStart: args.force ? null : existingWeekStart,
    weekStart: args.week,
    language,
    log: (line) => console.log(`  · ${line}`),
  });

  if (result.status === 'unchanged') {
    console.log(`[fetch-edition] 새 에디션이 없습니다 — 최신 완료 주 ${result.weekStart} (이미 디스크에 있음). 변경 없음.`);
    process.exit(0);
  }

  const edition = result.edition;
  console.log(`[fetch-edition] 새 에디션 생성: 제 ${edition.editionId}회 · ${edition.koreanWeekLabel} · ${edition.weekStart}~${edition.weekEnd} · 방법론 ${edition.methodologyVersion}`);
  for (const q of edition.questions) {
    const answer = q.options.find((o) => o.id === q.answerOptionId);
    console.log(`  ${q.number}. ${q.categoryName} → 정답 ${answer.brand}${answer.score !== null ? ` (${answer.score.toFixed(1)})` : ''} · 인용 ${q.citation?.domain ?? '없음'}`);
  }
  console.log(`  발견: ${edition.findings.map((f) => f.text).join(' | ')}`);

  if (args.dryRun) {
    console.log('[fetch-edition] --dry-run: 파일을 쓰지 않았습니다.');
    process.exit(0);
  }

  const written = writeEdition(edition);
  console.log(`[fetch-edition] 저장 완료 → ${written.editionPath}`);
  console.log(`[fetch-edition] 인덱스 갱신 → ${written.indexPath}`);
  console.log(`[fetch-edition] 최신 에디션 → ${written.latestPath} (${written.latestSlug})`);
  console.log(`[fetch-edition] 다음 단계: npm run build (정적 재빌드·배포). 오늘(KST) ${weekStartForDate(new Date())} 기준.`);
} catch (err) {
  if (err instanceof GenRankApiError) {
    console.error(`[fetch-edition] GenRank API 오류: ${err.message} (code=${err.code}, status=${err.status})`);
    if (err.code === 'RATE_LIMITED' || err.code === 'QUOTA_EXCEEDED') {
      console.error(`  한도 초과 — ${err.retryAfterSeconds ?? '?'}초 뒤에 다시 시도하세요. 남은 오늘 호출 수는 응답 헤더 X-Quota-Remaining으로 확인됩니다.`);
    }
  } else {
    console.error('[fetch-edition] 실패:', err);
  }
  console.error(`[fetch-edition] 데이터 폴더: ${DATA_DIR} — 기존 에디션은 변경되지 않았습니다.`);
  process.exit(1);
}
