import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ExamRunner from '@/components/ExamRunner';
import { listEditionSlugs, loadEditionBySlug } from '@/lib/edition-store';

export const dynamicParams = false;

export function generateStaticParams() {
  return listEditionSlugs().map((week) => ({ week }));
}

export async function generateMetadata({ params }: { params: Promise<{ week: string }> }): Promise<Metadata> {
  const { week } = await params;
  const edition = loadEditionBySlug(week);
  if (!edition) return { title: '모의고사 응시 | AI 추천 모의고사' };
  const title = `제 ${edition.editionId}회 AI 추천 모의고사 응시 — 측정 주 ${edition.weekStart}`;
  const description = `${edition.koreanWeekLabel}(${edition.weekStart} 에디션, ${edition.methodologyVersion}) GenRank.com 한국 지수로 출제한 5문항 90초 모의고사. OMR 답안지에 마킹하고 성적표를 받아 보세요. 출처: GenRank.com`;
  return {
    title,
    description,
    alternates: { canonical: `/exam/${edition.slug}/` },
    openGraph: { title, description, url: `/exam/${edition.slug}/`, images: [{ url: '/og/og-exam.png', width: 1200, height: 630, alt: title }] },
  };
}

export default async function ExamWeekPage({ params }: { params: Promise<{ week: string }> }) {
  const { week } = await params;
  const edition = loadEditionBySlug(week);
  if (!edition) notFound();
  return <ExamRunner edition={edition} />;
}
