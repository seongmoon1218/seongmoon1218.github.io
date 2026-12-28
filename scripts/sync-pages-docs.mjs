#!/usr/bin/env node
/**
 * Copy the static export (out/) into docs/ so GitHub Pages can serve it
 * from the repository's main branch "/docs" folder (https://seongmoon1218.github.io/).
 *
 * - Existing docs/screenshots/ and docs/smoke-report.json are kept (not in out/).
 * - Writes docs/.nojekyll so the _next/ folder is served as-is.
 *
 * Usage:  NEXT_PUBLIC_SITE_URL=https://seongmoon1218.github.io npm run build:pages
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'out');
const docsDir = path.join(root, 'docs');

if (!fs.existsSync(path.join(outDir, 'index.html'))) {
  console.error('[sync-pages-docs] out/index.html 이 없습니다. 먼저 `npm run build` 를 실행하세요.');
  process.exit(1);
}

fs.mkdirSync(docsDir, { recursive: true });

// Replace previously synced site output in docs/ (everything except docs/screenshots and docs/smoke-report.json).
const keep = new Set(['screenshots', 'smoke-report.json']);
for (const entry of fs.readdirSync(docsDir)) {
  if (keep.has(entry)) continue;
  fs.rmSync(path.join(docsDir, entry), { recursive: true, force: true });
}

fs.cpSync(outDir, docsDir, { recursive: true });
fs.writeFileSync(path.join(docsDir, '.nojekyll'), '');

let count = 0;
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) walk(path.join(dir, entry.name));
    else count += 1;
  }
};
walk(outDir);

console.log(`[sync-pages-docs] out/ → docs/ 복사 완료 · ${count} files · docs/.nojekyll 작성`);
if (!process.env.NEXT_PUBLIC_SITE_URL) {
  console.warn('[sync-pages-docs] 주의: NEXT_PUBLIC_SITE_URL 이 설정되지 않아 canonical/og/sitemap URL 이 localhost 로 빌드되었을 수 있습니다.');
}
