import type { Metadata } from 'next';
import ResultView from '@/components/ResultView';
import EditionUnavailable from '@/components/EditionUnavailable';
import { loadAllEditions, loadLatestEdition } from '@/lib/edition-store';

export async function generateMetadata(): Promise<Metadata> {
  const edition = loadLatestEdition();
  const title = '성적표 — 빨간 펜 채점과 문항별 해설';
  const description = edition
    ? `제 ${edition.editionId}회 AI 추천 모의고사의 빨간 펜 채점 성적표(AI 눈치 1~5등급)와 문항별 해설. 인용 출처·측정 주·GenRank.com 카테고리 링크 안내. 출처: GenRank.com`
    : 'AI 추천 모의고사 성적표와 문항별 해설. 출처: GenRank.com';
  return {
    title,
    description,
    alternates: { canonical: '/result/' },
    openGraph: { title, description, url: '/result/', images: [{ url: '/og/og-result.png', width: 1200, height: 630, alt: '빨간 펜으로 채점된 AI 추천 모의고사 성적표' }] },
  };
}

export default function ResultPage() {
  const editions = loadAllEditions();
  const latest = loadLatestEdition();
  if (!latest || editions.length === 0) return <EditionUnavailable />;
  return <ResultView editions={editions} latestSlug={latest.slug} />;
}
