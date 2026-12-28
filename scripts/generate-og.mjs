#!/usr/bin/env node
/**
 * Generates the 1200×630 Open Graph images from scripts/og-template.html
 * (local Chromium via Playwright). Run once; the PNGs live in public/og/.
 *
 *   node scripts/generate-og.mjs
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(__dirname, '..');
const outDir = path.join(project, 'public', 'og');
fs.mkdirSync(outDir, { recursive: true });

const EXE =
  process.env.CHROMIUM_PATH ||
  '/workspace/.cache/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-linux64/chrome-headless-shell';
const LIB_PATH = process.env.EXTRA_LIB_PATH || '/workspace/.sysroot/usr/lib/x86_64-linux-gnu';
const FONTS_CONF = process.env.FONTCONFIG_FILE || '/workspace/.tmp/fonts.conf';

const templateUrl = pathToFileURL(path.join(__dirname, 'og-template.html')).href;
const variants = [
  ['cover', 'og-cover.png'],
  ['exam', 'og-exam.png'],
  ['result', 'og-result.png'],
];

const browser = await chromium.launch({
  executablePath: EXE,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--allow-file-access-from-files'],
  env: {
    ...process.env,
    LD_LIBRARY_PATH: LIB_PATH,
    ...(fs.existsSync(FONTS_CONF) ? { FONTCONFIG_FILE: FONTS_CONF } : {}),
  },
});

try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  for (const [variant, file] of variants) {
    if (variant === variants[0][0]) {
      await page.goto(templateUrl, { waitUntil: 'load' });
    }
    await page.evaluate((v) => {
      document.body.setAttribute('data-variant', v);
      return document.fonts.ready;
    }, variant);
    await page.waitForTimeout(350);
    const out = path.join(outDir, file);
    await page.screenshot({ path: out, type: 'png' });
    console.log(`og image: ${out}`);
  }
} finally {
  await browser.close();
}
