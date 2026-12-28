import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { loadAllBrands, loadBrand } from '@/lib/edition-store';
import { formatScore } from '@/lib/genrank-api';
import SourceBadge from '@/components/SourceBadge';
import RankingNotice from '@/components/RankingNotice';

export const dynamicParams = false;

export function generateStaticParams() {
  return loadAllBrands().map((b) => ({ slug: b.slug }));
}

/** Next.js 정적 export는 한글 dynamic param을 퍼센트 인코딩한 문자열로 넘겨준다 (예: %EB%B9%84…). 저장된 slug와 매칭하려면 디코딩한다. */
function decodeSlug(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug: rawSlug } = await params;
  const brand = loadBrand(decodeSlug(rawSlug));
  if (!brand) return { title: '브랜드 | AI 추천 모의고사' };
  const answerCount = brand.editions.filter((e) => e.isAnswer).length;
  const first = brand.editions[0];
  const title = `${brand.name} — AI 추천 모의고사 출제 이력 (제 ${first.edition.editionId}회${answerCount > 0 ? `, 정답 ${answerCount}회` : ', 오답 보기'})`;
  const description = `${brand.name}이(가) GenRank.com 한국 지수 기반 AI 추천 모의고사에 출제된 이력. 제 ${first.edition.editionId}회 ${first.question.categoryName}에서 ${first.option.rank ? `${first.option.rank}위` : '샘플 보기'}${first.option.score !== null ? ` (점수 ${formatScore(first.option.score)})` : ''}. 품질/판매 순위가 아닌 AI 추천 빈도 기준. 출처: GenRank.com`;
  return {
    title,
    description,
    alternates: { canonical: `/brand/${brand.slug}/` },
    openGraph: { title, description, url: `/brand/${brand.slug}/`, images: [{ url: '/og/og-cover.png', width: 1200, height: 630, alt: `${brand.name} — AI 추천 모의고사` }] },
  };
}

export default async function BrandPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: rawSlug } = await params;
  const brand = loadBrand(decodeSlug(rawSlug));
  if (!brand) notFound();

  const answerCount = brand.editions.filter((e) => e.isAnswer).length;
  const sampleOnly = brand.editions.every((e) => e.option.isSample);

  return (
    <div className="container brand-page">
      <header className="page-head">
        <p className="kicker">브랜드 출제 이력 · AI 추천 모의고사</p>
        <h1 className="page-title">{brand.name}</h1>
        <p className="page-lead">
          이 브랜드는 AI 추천 모의고사에 <strong>{brand.editions.length}문항</strong> 출제되었고, 그중{' '}
          <strong>{answerCount}문항</strong>의 정답(해당 카테고리 1위)이었습니다.
          {sampleOnly && ' 이 브랜드는 확인된 순위 없이 샘플 보기로만 쓰였습니다 — 점수·순위를 매기지 않았습니다.'}
        </p>
        <div className="page-meta">
          <SourceBadge /> <span>측정 주·방법론은 아래 출제 이력에 표시됩니다.</span>
        </div>
      </header>

      <ol className="brand-history">
        {brand.editions.map(({ edition, question, option, isAnswer }, idx) => (
          <li key={`${edition.slug}-${question.id}-${idx}`} className="paper brand-card">
            <div className="brand-card-head">
              <span className="brand-card-edition">
                제 {edition.editionId}회 · 측정 주 {edition.weekStart} · {edition.methodologyVersion}
              </span>
              <span className={`verdict ${isAnswer ? 'is-o' : 'is-x'}`}>{isAnswer ? '정답 (1위)' : option.isSample ? '샘플 보기' : '오답 보기'}</span>
            </div>
            <h2 className="brand-card-title">
              {question.number}번 문항 ·{' '}
              <Link href={`/category/${question.categoryKey}/`} className="brand-link">
                {question.categoryName}
              </Link>
            </h2>
            <p className="brand-card-prompt">{question.prompt}</p>
            <dl className="brand-card-meta">
              <div>
                <dt>이 카테고리 순위</dt>
                <dd>{option.rank !== null ? `${option.rank}위` : '순위 미확인 (샘플 보기)'}</dd>
              </div>
              <div>
                <dt>GenRank 점수</dt>
                <dd>{option.score !== null ? formatScore(option.score) : '점수 미확인'}</dd>
              </div>
              <div>
                <dt>정답 브랜드</dt>
                <dd>{question.options.find((o) => o.id === question.answerOptionId)?.brand}</dd>
              </div>
            </dl>
            {option.note && <p className="brand-card-note">※ {option.note}</p>}
            <div className="brand-card-links">
              <Link href={`/exam/${edition.slug}/#${question.id}`}>이 문항 응시하기 →</Link>
              {question.categoryUrl && (
                <a href={question.categoryUrl} target="_blank" rel="noopener noreferrer">
                  GenRank.com에서 전체 순위 보기 →
                </a>
              )}
            </div>
          </li>
        ))}
      </ol>

      <RankingNotice />
      <p className="brand-caveat">
        ※ 브랜드가 AI 서비스 답변에 얼마나 자주 언급·추천됐는지의 순위이며, 제품 품질·판매량·매출 순위가 아닙니다. GenRank.com은 어떤
        브랜드도 보증하지 않습니다.
      </p>
    </div>
  );
}
