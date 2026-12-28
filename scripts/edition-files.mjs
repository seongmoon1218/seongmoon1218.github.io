/**
 * Shared file helpers for the edition data store (public/data).
 * Used by scripts/make-seed-edition.mjs and scripts/fetch-edition.mjs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEdition, parseEditionIndex, buildIndexEntry, EDITION_SCHEMA_VERSION } from '../src/lib/genrank-api.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const PROJECT_ROOT = path.resolve(__dirname, '..');
export const DATA_DIR = path.join(PROJECT_ROOT, 'public', 'data');
export const EDITIONS_DIR = path.join(DATA_DIR, 'editions');
export const LATEST_PATH = path.join(DATA_DIR, 'latest-edition.json');
export const INDEX_PATH = path.join(EDITIONS_DIR, 'index.json');

function ensureDirs() {
  fs.mkdirSync(EDITIONS_DIR, { recursive: true });
}

function pretty(obj) {
  return JSON.stringify(obj, null, 2) + '\n';
}

/** slugs (weekStart) of every edition file, newest first */
export function listEditionSlugs() {
  ensureDirs();
  return fs
    .readdirSync(EDITIONS_DIR)
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
    .map((f) => f.replace(/\.json$/, ''))
    .sort()
    .reverse();
}

export function readEditionFile(slug) {
  const p = path.join(EDITIONS_DIR, `${slug}.json`);
  if (!fs.existsSync(p)) return null;
  return parseEdition(JSON.parse(fs.readFileSync(p, 'utf8')));
}

export function readLatestEditionFile() {
  if (!fs.existsSync(LATEST_PATH)) return null;
  return parseEdition(JSON.parse(fs.readFileSync(LATEST_PATH, 'utf8')));
}

export function readEditionIndexFile() {
  if (!fs.existsSync(INDEX_PATH)) return null;
  return parseEditionIndex(JSON.parse(fs.readFileSync(INDEX_PATH, 'utf8')));
}

/** Validate, write editions/{slug}.json, rebuild index.json and refresh latest-edition.json */
export function writeEdition(edition) {
  ensureDirs();
  const valid = parseEdition(edition); // throws on any schema problem before writing
  const editionPath = path.join(EDITIONS_DIR, `${valid.slug}.json`);
  fs.writeFileSync(editionPath, pretty(valid));

  // Rebuild index from all edition files on disk
  const slugs = listEditionSlugs();
  const entries = slugs.map((slug) => buildIndexEntry(readEditionFile(slug))).sort((a, b) => (a.weekStart < b.weekStart ? 1 : -1));
  const index = {
    schemaVersion: EDITION_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
    editions: entries,
  };
  fs.writeFileSync(INDEX_PATH, pretty(index));

  // latest-edition.json = newest edition on disk
  const latestSlug = slugs[0];
  const latest = readEditionFile(latestSlug);
  fs.writeFileSync(LATEST_PATH, pretty(latest));

  return { editionPath, indexPath: INDEX_PATH, latestPath: LATEST_PATH, latestSlug };
}
