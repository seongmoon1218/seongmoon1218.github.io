import type { Metadata } from 'next';
import ExamRunner from '@/components/ExamRunner';
import EditionUnavailable from '@/components/EditionUnavailable';
import { loadLatestEdition } from '@/lib/edition-store';

export async function generateMetadata(): Promise<Metadata> {
  const edition = loadLatestEdition();
  if (!edition) return { title: '모의고사 응시 | AI 추천 모의고사' };
  const title = `모의고사 응시 — 제 ${edition.editionId}회 · 5문항 90초 · OMR 답안지 마킹`;
  const description = `이번 주 GenRank.com 한국 지수(${edition.weekStart} 에디션, ${edition.methodologyVersion})로 출제한 5문항 90초 모의고사. 4지선다를 OMR 답안지에 마킹하고 제출하면 빨간 펜 채점 성적표와 해설이 나옵니다. 출처: GenRank.com`;
  return {
    title,
    description,
    alternates: { canonical: '/exam/' },
    openGraph: { title, description, url: '/exam/', images: [{ url: '/og/og-exam.png', width: 1200, height: 630, alt: 'AI 추천 모의고사 문제지와 OMR 답안지' }] },
  };
}

export default function ExamPage() {
  const edition = loadLatestEdition();
  if (!edition) return <EditionUnavailable />;
  return <ExamRunner edition={edition} />;
}
