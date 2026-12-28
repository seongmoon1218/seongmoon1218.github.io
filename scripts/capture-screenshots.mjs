#!/usr/bin/env node
/**
 * Local visual + functional smoke test for 「AI 추천 모의고사」.
 *
 *   npm run build && npm run capture
 *
 * - serves ./out with scripts/serve-out.mjs (port 4173)
 * - drives headless Chromium (Playwright): home → exam (mark OMR, timer) → submit →
 *   result (red pen, score card, PNG download, share link) → archive / category / brand
 * - desktop 1440×1000 → downloads/genrank-home.png, genrank-exam.png, genrank-result.png
 *   (+ genrank-result-card.png from the canvas PNG download)
 * - mobile 390×844 → docs/screenshots/genrank-mobile-*.png
 * - asserts: 0 console errors, 0 page errors, no horizontal overflow, key texts
 * - writes docs/smoke-report.json, then stops the server.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(__dirname, '..');
const workspace = path.resolve(project, '..', '..');
const downloadsDir = path.join(workspace, 'downloads');
const docsShotsDir = path.join(project, 'docs', 'screenshots');
fs.mkdirSync(downloadsDir, { recursive: true });
fs.mkdirSync(docsShotsDir, { recursive: true });

const PORT = Number(process.env.PORT || 4173);
const BASE = `http://localhost:${PORT}`;
const EXE =
  process.env.CHROMIUM_PATH ||
  '/workspace/.cache/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-linux64/chrome-headless-shell';
const LIB_PATH = process.env.EXTRA_LIB_PATH || '/workspace/.sysroot/usr/lib/x86_64-linux-gnu';
const FONTS_CONF = process.env.FONTCONFIG_FILE || '/workspace/.tmp/fonts.conf';

const edition = JSON.parse(fs.readFileSync(path.join(project, 'public', 'data', 'latest-edition.json'), 'utf8'));
const outDir = path.join(project, 'out');

const checks = [];
function check(name, ok, detail = '') {
  checks.push({ name, ok: Boolean(ok), detail: String(detail) });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- static HTML checks (what crawlers see in the first HTML) ----
const homeHtml = fs.existsSync(path.join(outDir, 'index.html')) ? fs.readFileSync(path.join(outDir, 'index.html'), 'utf8') : '';
check('out/index.html exists', homeHtml.length > 1000, `${homeHtml.length} bytes`);
check('first HTML contains 출처: GenRank.com', homeHtml.includes('출처: GenRank.com'));
check('first HTML contains question prompt', homeHtml.includes(edition.questions[0].prompt) || homeHtml.includes(edition.questions[0].categoryName));
check('first HTML has meta description', /<meta name="description" content="[^"]{40,}"/.test(homeHtml));
check('first HTML has og:image', homeHtml.includes('og:image') && homeHtml.includes('/og/og-cover.png'));
check('first HTML has no noindex', !/noindex/i.test(homeHtml));
check('out/robots.txt exists', fs.existsSync(path.join(outDir, 'robots.txt')));
check('out/sitemap.xml exists', fs.existsSync(path.join(outDir, 'sitemap.xml')));
check('out/og/og-cover.png exists', fs.existsSync(path.join(outDir, 'og', 'og-cover.png')));
check('out/data/latest-edition.json exists', fs.existsSync(path.join(outDir, 'data', 'latest-edition.json')));

// ---- start static server ----
const server = spawn(process.execPath, [path.join(__dirname, 'serve-out.mjs')], {
  cwd: project,
  env: { ...process.env, PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe'],
});
server.stdout.on('data', (d) => process.stdout.write(`[server] ${d}`));
server.stderr.on('data', (d) => process.stderr.write(`[server:err] ${d}`));
await sleep(900);

const consoleErrors = [];
const pageErrors = [];
const failedRequests = [];

let browser;
const report = { generatedAt: new Date().toISOString(), base: BASE, checks, screenshots: {}, consoleErrors, pageErrors, failedRequests };

function wire(page, label) {
  page.on('console', (msg) => {
    // 404 페이지를 일부러 방문하는 검사(라벨 '404')의 404 응답은 오류가 아니라 기대 결과다
    if (msg.type() === 'error' && label !== '404') consoleErrors.push(`[${label}] ${msg.text()}`);
  });
  page.on('pageerror', (err) => pageErrors.push(`[${label}] ${err.message}`));
  page.on('requestfailed', (req) => failedRequests.push(`[${label}] ${req.url()} ${req.failure()?.errorText ?? ''}`));
}

async function overflowX(page) {
  return page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
}

try {
  browser = await chromium.launch({
    executablePath: EXE,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
    env: {
      ...process.env,
      LD_LIBRARY_PATH: LIB_PATH,
      ...(fs.existsSync(FONTS_CONF) ? { FONTCONFIG_FILE: FONTS_CONF } : {}),
    },
  });

  // ===================== DESKTOP 1440 =====================
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const page = await context.newPage();
  wire(page, 'desktop');

  // ---- 1. home ----
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await sleep(300);
  const homeText = await page.locator('body').innerText();
  check('home: 출처: GenRank.com badge visible', (await page.locator('.source-badge').count()) > 0);
  check('home: 수험표 + 제 2026-53회', /수험표/.test(homeText) && homeText.includes(`제 ${edition.editionId}회`));
  check('home: 종목 안내 5문항·90초·4지선다', homeText.includes('5문항') && homeText.includes('90초') && homeText.includes('4지선다'));
  check('home: 응시 시작 button', (await page.getByRole('link', { name: /응시 시작/ }).count()) > 0);
  check('home: notice 품질/판매 순위 아님', homeText.includes('품질/판매 순위가 아닌 AI 추천 빈도 기준'));
  check('home: title contains 제 2026-53회', (await page.title()).includes(`제 ${edition.editionId}회`), await page.title());
  const homeOverflow = await overflowX(page);
  check('home (1440): no horizontal overflow', homeOverflow.scrollWidth <= homeOverflow.innerWidth + 1, JSON.stringify(homeOverflow));
  const homeShot = path.join(downloadsDir, 'genrank-home.png');
  await page.screenshot({ path: homeShot });
  report.screenshots.home = homeShot;
  console.log('shot: home');

  // ---- 2. exam ----
  await page.goto(`${BASE}/exam/`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForSelector('.exam-page');
  await sleep(400);
  check('exam: 90s timer starts near 01:30', /^01:(2\d|30)$/.test((await page.locator('.timer-clock').innerText()).trim()), await page.locator('.timer-clock').innerText());
  const t1 = await page.locator('.timer-clock').innerText();
  await sleep(1400);
  const t2 = await page.locator('.timer-clock').innerText();
  check('exam: timer counts down', t1 !== t2, `${t1} → ${t2}`);
  check('exam: OMR sheet present with 5 rows', (await page.locator('.omr-row:not(.omr-row--head)').count()) === 5);
  check('exam: 4 options for current question', (await page.locator('.options .option').count()) === 4);
  check('exam: source text on exam page', (await page.locator('body').innerText()).includes('출처: GenRank.com'));

  // answer: correct, correct → screenshot on Q3 with 2 marks on the OMR sheet
  async function pickOption(questionIndex, optionId) {
    await page.waitForFunction((n) => {
      const el = document.querySelector('.paper-head-page');
      return el && el.textContent && el.textContent.trim().startsWith(`${n} /`);
    }, questionIndex + 1, { timeout: 5000 });
    const q = edition.questions[questionIndex];
    const optIndex = q.options.findIndex((o) => o.id === optionId);
    await page.locator('.options .option').nth(optIndex).click();
    await sleep(460);
  }
  const ids = edition.questions.map((q) => q.answerOptionId);
  const wrongIds = edition.questions.map((q) => q.options.find((o) => o.id !== q.answerOptionId)?.id ?? '1');
  await pickOption(0, ids[0]); // correct
  await pickOption(1, ids[1]); // correct → auto-advance to Q3
  await sleep(300);
  check('exam: OMR ovals filled after 2 answers', (await page.locator('.omr-oval.is-filled').count()) === 2, `${await page.locator('.omr-oval.is-filled').count()} filled`);
  check('exam: auto-advanced to question 3', (await page.locator('.paper-head-page').innerText()).trim().startsWith('3 /'), await page.locator('.paper-head-page').innerText());
  const examShot = path.join(downloadsDir, 'genrank-exam.png');
  await page.screenshot({ path: examShot });
  report.screenshots.exam = examShot;
  console.log('shot: exam');

  // finish: Q3 wrong, Q4 correct, Q5 correct → 4/5, 80점, AI 눈치 2등급
  await pickOption(2, wrongIds[2]);
  await pickOption(3, ids[3]);
  await pickOption(4, ids[4]);
  await sleep(200);
  check('exam: all 5 OMR ovals marked', (await page.locator('.omr-oval.is-filled').count()) === 5);
  await page.screenshot({ path: path.join(docsShotsDir, 'exam-desktop-answered.png') });

  await page.getByRole('button', { name: '답안 제출' }).click();
  await page.waitForURL('**/result/**', { timeout: 15000 });
  await page.waitForSelector('#result-ready', { timeout: 15000 });
  await sleep(1600); // 빨간 펜 애니메이션(문항별 150ms 지연)이 끝난 뒤
  await page.evaluate(() => document.fonts.ready);

  // ---- 3. result ----
  const resultText = await page.locator('body').innerText();
  check('result: 4 / 5 hand score', (await page.locator('.score-hand').innerText()).replace(/\s+/g, ' ').includes('4 / 5'), (await page.locator('.score-hand').innerText()).replace(/\s+/g, ' '));
  check('result: AI 눈치 2등급 · AI 눈치 상', resultText.includes('2등급') && resultText.includes('AI 눈치 상'));
  check('result: 80 / 100점', resultText.includes('80') && resultText.includes('100') && resultText.includes('점'));
  check('result: red pen O marks (4) and slash marks (1)', (await page.locator('.score-table .redpen--circle').count()) === 4 && (await page.locator('.score-table .redpen--slash').count()) === 1,
    `O=${await page.locator('.score-table .redpen--circle').count()} 빗금=${await page.locator('.score-table .redpen--slash').count()}`);
  check('result: 5 explanation cards', (await page.locator('.explain-card').count()) === 5);
  const citeDomain = edition.questions.map((q) => q.citation?.domain).find(Boolean) ?? '';
  check('result: explanation has 측정 주', resultText.includes('측정 주') && (resultText.includes(`측정 주 ${edition.weekStart}`) || resultText.includes(`${edition.slug} 에디션`)));
  check('result: explanation has 인용 출처', resultText.includes('인용 출처') && (!citeDomain || resultText.includes(citeDomain)));
  check('result: GenRank category link', edition.questions[0].categoryKey
    ? (await page.locator(`.explain-card a[href*="genrank.com/ko-kr/c/${edition.questions[0].categoryKey}"]`).count()) > 0
    : true);
  check('result: notice 품질/판매 순위가 아닌 AI 추천 빈도 기준', resultText.includes('품질/판매 순위가 아닌 AI 추천 빈도 기준'));
  check('result: 출처: GenRank.com present', resultText.includes('출처: GenRank.com'));
  const hasSampleData = edition.questions.some((q) => q.hasSampleOptions || q.citation?.isSample);
  if (hasSampleData) {
    check('result: sample badge shown honestly', resultText.includes('샘플 보기') && resultText.includes('샘플 예시'));
  } else {
    check('result: live edition has no sample badges', !resultText.includes('샘플 보기') && !resultText.includes('샘플 예시'));
  }
  check('result: 저장·공유 buttons', (await page.locator('.result-actions').getByRole('button', { name: /성적표 이미지 저장/ }).count()) === 1 && (await page.locator('.result-actions').getByRole('button', { name: '결과 링크 복사' }).count()) === 1);
  const resultOverflow = await overflowX(page);
  check('result (1440): no horizontal overflow', resultOverflow.scrollWidth <= resultOverflow.innerWidth + 1, JSON.stringify(resultOverflow));
  const resultShot = path.join(downloadsDir, 'genrank-result.png');
  await page.screenshot({ path: resultShot });
  report.screenshots.result = resultShot;
  console.log('shot: result');

  // ---- 4. score card PNG download (canvas) ----
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 20000 }),
    page.getByRole('button', { name: /성적표 이미지 저장/ }).click(),
  ]);
  const cardPath = path.join(downloadsDir, 'genrank-result-card.png');
  await download.saveAs(cardPath);
  const cardSize = fs.statSync(cardPath).size;
  check('result: canvas PNG downloaded', cardSize > 20000, `${download.suggestedFilename()} (${cardSize} bytes)`);
  report.screenshots.resultCard = cardPath;
  await sleep(300);

  // ---- 5. copy result link ----
  await page.locator('.result-actions').getByRole('button', { name: '결과 링크 복사' }).click();
  await sleep(300);
  const copied = await page.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  check('result: copied link has /result/?w=…&a=…', copied.includes(`/result/?w=${edition.slug}&a=`) && copied.includes(ids.join('').replace(ids[2], wrongIds[2])), copied);
  const toastText = await page.locator('.toast').innerText().catch(() => '');
  check('result: copy toast shown', /복사/.test(toastText), toastText);

  // ---- 6. shared result link (server-less, URL only) ----
  const shared = await context.newPage();
  wire(shared, 'shared-result');
  const sharedCode = '32413';
  const expectedCorrect = edition.questions.reduce((n, q, i) => (q.options.find((o) => o.id === sharedCode[i])?.id === q.answerOptionId ? n + 1 : n), 0);
  await shared.goto(`${BASE}/result/?w=${edition.slug}&a=${sharedCode}`, { waitUntil: 'networkidle' });
  await shared.waitForSelector('#result-ready', { timeout: 15000 });
  await sleep(1200);
  const sharedText = await shared.locator('body').innerText();
  check('shared result: banner shown', (await shared.locator('.shared-banner').count()) === 1);
  check('shared result: graded from URL code', (await shared.locator('.score-hand').innerText()).replace(/\s+/g, ' ').includes(`${expectedCorrect} / 5`), `expected ${expectedCorrect}/5`);
  check('shared result: no 공유된 답안 nickname', sharedText.includes('공유된 답안'));
  await shared.close();

  // ---- 7. archive / category / brand ----
  await page.goto(`${BASE}/archive/`, { waitUntil: 'networkidle' });
  await sleep(300);
  const archiveText = await page.locator('body').innerText();
  check('archive: edition card listed', (await page.locator('.edition-card').count()) >= 1 && archiveText.includes(`제 ${edition.editionId}회`));
  check('archive: 출처: GenRank.com', archiveText.includes('출처: GenRank.com'));
  await page.screenshot({ path: path.join(docsShotsDir, 'archive-desktop.png') });

  const catQ = edition.questions.find((q) => q.categoryKey && q.categoryUrl) ?? edition.questions[0];
  const catKey = catQ.categoryKey;
  const answerOpt = catQ.options.find((o) => o.id === catQ.answerOptionId);
  const answerScore = answerOpt?.score != null ? Number(answerOpt.score).toFixed(1) : null;
  await page.goto(`${BASE}/category/${catKey}/`, { waitUntil: 'networkidle' });
  await sleep(300);
  const catText = await page.locator('body').innerText();
  check('category: title and ranking', (await page.locator('h1').innerText()).includes(catQ.categoryName) && catText.includes(answerOpt.brand) && (!answerScore || catText.includes(answerScore) || catText.includes(String(answerOpt.score))));
  check('category: GenRank category link', (await page.locator(`a[href="${catQ.categoryUrl}"]`).count()) > 0);
  check('category: 출처: GenRank.com + notice', catText.includes('출처: GenRank.com') && catText.includes('품질/판매 순위가 아닌 AI 추천 빈도 기준'));
  await page.screenshot({ path: path.join(docsShotsDir, 'category-desktop.png') });

  await page.goto(`${BASE}/brand/${answerOpt.brandSlug}/`, { waitUntil: 'networkidle' });
  await sleep(300);
  const brandText = await page.locator('body').innerText();
  check('brand: page for answer brand with answer history', (await page.locator('h1').innerText()).includes(answerOpt.brand) && brandText.includes('정답'));
  check('brand: 출처: GenRank.com', brandText.includes('출처: GenRank.com'));

  const notFound = await context.newPage();
  wire(notFound, '404');
  const nf = await notFound.goto(`${BASE}/category/no-such-category/`, { waitUntil: 'domcontentloaded' });
  check('404: unknown category returns 404 page', nf?.status() === 404, `status ${nf?.status()}`);
  await notFound.close();

  // ---- 8. 90초 시간 종료 → 자동 제출 (Playwright clock) + 빈 답안 제출 확인 대화상자 ----
  const clockContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const clockPage = await clockContext.newPage();
  wire(clockPage, 'clock-exam');
  await clockPage.clock.install();
  await clockPage.goto(`${BASE}/exam/`, { waitUntil: 'networkidle' });
  await clockPage.waitForSelector('.exam-page');
  await clockPage.getByRole('button', { name: '답안 제출' }).click();
  await clockPage.waitForSelector('.modal', { timeout: 5000 });
  const modalText = await clockPage.locator('.modal').innerText();
  check('exam: empty submit opens confirm dialog', modalText.includes('아직 5문항') && modalText.includes('빈칸은 오답'), modalText.replace(/\s+/g, ' '));
  await clockPage.getByRole('button', { name: '계속 풀기' }).click();
  await sleep(150);
  check('exam: 계속 풀기 closes dialog', (await clockPage.locator('.modal').count()) === 0);
  await clockPage.clock.fastForward(95_000);
  await clockPage.waitForURL('**/result/**', { timeout: 15000 });
  await clockPage.waitForSelector('#result-ready', { timeout: 15000 });
  await sleep(600);
  const timeoutText = await clockPage.locator('body').innerText();
  check('exam: auto-submit at 90s shows 기록 in result', timeoutText.includes('시간 종료'), 'result page');
  check('exam: empty answers → 0 / 5 · 5등급 알고 보면 김칫국', (await clockPage.locator('.score-hand').innerText()).replace(/\s+/g, ' ').includes('0 / 5') && timeoutText.includes('5등급') && timeoutText.includes('알고 보면 김칫국'));
  await clockPage.screenshot({ path: path.join(docsShotsDir, 'result-timeout-0of5.png') });
  await clockContext.close();

  // ===================== MOBILE 390 =====================
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const mobile = await mobileContext.newPage();
  wire(mobile, 'mobile');

  await mobile.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await mobile.evaluate(() => document.fonts.ready);
  await sleep(300);
  const mHomeOverflow = await overflowX(mobile);
  check('mobile home (390): no horizontal overflow', mHomeOverflow.scrollWidth <= mHomeOverflow.innerWidth + 1, JSON.stringify(mHomeOverflow));
  await mobile.screenshot({ path: path.join(docsShotsDir, 'genrank-mobile-home.png'), fullPage: false });
  await mobile.screenshot({ path: path.join(docsShotsDir, 'genrank-mobile-home-full.png'), fullPage: true });

  await mobile.goto(`${BASE}/exam/`, { waitUntil: 'networkidle' });
  await mobile.evaluate(() => document.fonts.ready);
  await mobile.waitForSelector('.exam-page');
  await sleep(400);
  const mExamOverflow = await overflowX(mobile);
  check('mobile exam (390): no horizontal overflow', mExamOverflow.scrollWidth <= mExamOverflow.innerWidth + 1, JSON.stringify(mExamOverflow));
  const omrBox = await mobile.locator('.exam-omr-wrap').boundingBox();
  check('mobile exam: OMR sheet is a bottom panel', Boolean(omrBox && omrBox.y + omrBox.height >= 840 && omrBox.y > 420), JSON.stringify(omrBox));
  await mobile.screenshot({ path: path.join(docsShotsDir, 'genrank-mobile-exam.png') });
  // OMR oval tap marks the answer; option tap selects
  await mobile.locator('.omr-oval').nth(2).tap();
  await sleep(150);
  check('mobile exam: OMR oval tap fills it', (await mobile.locator('.omr-oval.is-filled').count()) === 1);
  await mobile.locator('.options .option').nth(1).tap();
  await sleep(450);
  check('mobile exam: option tap selects option', (await mobile.locator('.option.is-selected').count()) === 1);
  const mTimer = await mobile.locator('.timer-clock').innerText();
  check('mobile exam: timer visible', /^01:\d\d$/.test(mTimer.trim()), mTimer);
  await mobile.screenshot({ path: path.join(docsShotsDir, 'genrank-mobile-exam-marked.png') });

  // mobile: collapse toggle
  await mobile.locator('.omr-toggle').tap();
  await sleep(150);
  check('mobile exam: OMR sheet collapses', (await mobile.locator('.exam-omr-wrap.is-collapsed').count()) === 1);
  await mobile.locator('.omr-toggle').tap();
  await sleep(100);

  await mobile.goto(`${BASE}/result/?w=${edition.slug}&a=32413`, { waitUntil: 'networkidle' });
  await mobile.waitForSelector('#result-ready', { timeout: 15000 });
  await sleep(1500);
  const mResultOverflow = await overflowX(mobile);
  check('mobile result (390): no horizontal overflow', mResultOverflow.scrollWidth <= mResultOverflow.innerWidth + 1, JSON.stringify(mResultOverflow));
  await mobile.screenshot({ path: path.join(docsShotsDir, 'genrank-mobile-result.png') });
  await mobile.screenshot({ path: path.join(docsShotsDir, 'genrank-mobile-result-full.png'), fullPage: true });

  await mobile.goto(`${BASE}/archive/`, { waitUntil: 'networkidle' });
  await sleep(250);
  const mArchiveOverflow = await overflowX(mobile);
  check('mobile archive (390): no horizontal overflow', mArchiveOverflow.scrollWidth <= mArchiveOverflow.innerWidth + 1, JSON.stringify(mArchiveOverflow));
  await mobile.screenshot({ path: path.join(docsShotsDir, 'genrank-mobile-archive.png') });

  await mobile.goto(`${BASE}/category/${catKey}/`, { waitUntil: 'networkidle' });
  await sleep(250);
  const mCatOverflow = await overflowX(mobile);
  check('mobile category (390): no horizontal overflow', mCatOverflow.scrollWidth <= mCatOverflow.innerWidth + 1, JSON.stringify(mCatOverflow));
  await mobile.screenshot({ path: path.join(docsShotsDir, 'genrank-mobile-category.png') });

  // 320px narrow phone sanity (README 접근성 점검표)
  await mobile.setViewportSize({ width: 320, height: 720 });
  for (const route of ['/', '/exam/', `/result/?w=${edition.slug}&a=32413`, '/archive/', `/category/${catKey}/`]) {
    await mobile.goto(`${BASE}${route}`, { waitUntil: 'networkidle' });
    await sleep(300);
    const o = await overflowX(mobile);
    check(`narrow 320: ${route} no horizontal overflow`, o.scrollWidth <= o.innerWidth + 1 && o.innerWidth <= 321, JSON.stringify(o));
  }
  await mobile.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await sleep(300);
  await mobile.screenshot({ path: path.join(docsShotsDir, 'genrank-mobile-320-home.png') });

  check('console errors = 0', consoleErrors.length === 0, consoleErrors.slice(0, 5).join(' | '));
  check('page errors = 0', pageErrors.length === 0, pageErrors.slice(0, 5).join(' | '));
  check('failed requests = 0', failedRequests.length === 0, failedRequests.slice(0, 5).join(' | '));
} catch (err) {
  check('smoke script completed without exception', false, err instanceof Error ? err.stack ?? err.message : String(err));
} finally {
  if (browser) await browser.close();
  server.kill('SIGTERM');
}

const failed = checks.filter((c) => !c.ok);
report.summary = { total: checks.length, passed: checks.length - failed.length, failed: failed.length };
fs.writeFileSync(path.join(project, 'docs', 'smoke-report.json'), JSON.stringify(report, null, 2) + '\n');
console.log(`\n${report.summary.passed}/${report.summary.total} checks passed · failed ${report.summary.failed}`);
if (failed.length > 0) {
  console.log(failed.map((f) => ` - ${f.name}: ${f.detail}`).join('\n'));
  process.exit(1);
}
