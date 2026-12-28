import type { MetadataRoute } from 'next';
import { listEditionSlugs, loadAllBrands, loadAllCategories } from '@/lib/edition-store';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:4173').replace(/\/$/, '');
  const urls: MetadataRoute.Sitemap = [
    { url: `${base}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/exam/`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${base}/archive/`, changeFrequency: 'weekly', priority: 0.8 },
  ];
  for (const slug of listEditionSlugs()) {
    urls.push({ url: `${base}/exam/${slug}/`, changeFrequency: 'yearly', priority: 0.6 });
  }
  for (const c of loadAllCategories()) {
    urls.push({ url: `${base}/category/${c.key}/`, changeFrequency: 'weekly', priority: 0.7 });
  }
  for (const b of loadAllBrands()) {
    urls.push({ url: `${base}/brand/${b.slug}/`, changeFrequency: 'weekly', priority: 0.5 });
  }
  return urls;
}
