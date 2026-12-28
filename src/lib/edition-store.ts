import fs from 'node:fs';
import path from 'node:path';
import {
  parseEdition,
  parseEditionIndex,
  type EditionData,
  type EditionIndex,
  type EditionQuestion,
} from './genrank-api';

/**
 * Build-time data store: reads public/data/*.json from disk inside server components
 * (static export prerenders every page with this data in the first HTML).
 */

const DATA_DIR = path.join(process.cwd(), 'public', 'data');
const EDITIONS_DIR = path.join(DATA_DIR, 'editions');
const LATEST_PATH = path.join(DATA_DIR, 'latest-edition.json');
const INDEX_PATH = path.join(EDITIONS_DIR, 'index.json');

const cache = new Map<string, unknown>();

function readJson<T>(filePath: string, parser: (json: unknown) => T): T | null {
  if (cache.has(filePath)) return cache.get(filePath) as T | null;
  let value: T | null = null;
  try {
    if (fs.existsSync(filePath)) {
      value = parser(JSON.parse(fs.readFileSync(filePath, 'utf8')));
    }
  } catch (err) {
    console.error(`[edition-store] ${filePath} 를 읽지 못했습니다:`, err instanceof Error ? err.message : err);
    value = null;
  }
  cache.set(filePath, value);
  return value;
}

export function loadLatestEdition(): EditionData | null {
  return readJson(LATEST_PATH, parseEdition);
}

export function loadEditionIndex(): EditionIndex | null {
  return readJson(INDEX_PATH, parseEditionIndex);
}

export function listEditionSlugs(): string[] {
  const index = loadEditionIndex();
  if (index && index.editions.length > 0) return index.editions.map((e) => e.slug);
  try {
    if (!fs.existsSync(EDITIONS_DIR)) return [];
    return fs
      .readdirSync(EDITIONS_DIR)
      .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
      .map((f) => f.replace(/\.json$/, ''))
      .sort()
      .reverse();
  } catch {
    return [];
  }
}

export function loadEditionBySlug(slug: string): EditionData | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(slug)) return null;
  return readJson(path.join(EDITIONS_DIR, `${slug}.json`), parseEdition);
}

export function loadAllEditions(): EditionData[] {
  return listEditionSlugs()
    .map((slug) => loadEditionBySlug(slug))
    .filter((e): e is EditionData => e !== null);
}

export interface CategoryPageData {
  key: string;
  name: string;
  question: EditionQuestion;
  edition: EditionData;
  /** Every edition that has a question in this category (newest first) */
  appearances: { edition: EditionData; question: EditionQuestion }[];
}

export function loadAllCategories(): CategoryPageData[] {
  const byKey = new Map<string, CategoryPageData>();
  for (const edition of loadAllEditions()) {
    for (const question of edition.questions) {
      if (!question.categoryKey) continue;
      const existing = byKey.get(question.categoryKey);
      if (!existing) {
        byKey.set(question.categoryKey, {
          key: question.categoryKey,
          name: question.categoryName,
          question,
          edition,
          appearances: [{ edition, question }],
        });
      } else {
        existing.appearances.push({ edition, question });
        if (edition.weekStart > existing.edition.weekStart) {
          existing.question = question;
          existing.edition = edition;
        }
      }
    }
  }
  return Array.from(byKey.values());
}

export function loadCategory(key: string): CategoryPageData | null {
  return loadAllCategories().find((c) => c.key === key) ?? null;
}

export interface BrandPageData {
  slug: string;
  name: string;
  editions: {
    edition: EditionData;
    question: EditionQuestion;
    option: EditionQuestion['options'][number];
    isAnswer: boolean;
  }[];
}

export function loadAllBrands(): BrandPageData[] {
  const bySlug = new Map<string, BrandPageData>();
  for (const edition of loadAllEditions()) {
    for (const question of edition.questions) {
      for (const option of question.options) {
        if (!option.brandSlug) continue;
        let entry = bySlug.get(option.brandSlug);
        if (!entry) {
          entry = { slug: option.brandSlug, name: option.brand, editions: [] };
          bySlug.set(option.brandSlug, entry);
        }
        entry.editions.push({ edition, question, option, isAnswer: option.id === question.answerOptionId });
      }
    }
  }
  return Array.from(bySlug.values());
}

export function loadBrand(slug: string): BrandPageData | null {
  return loadAllBrands().find((b) => b.slug === slug) ?? null;
}
