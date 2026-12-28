import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { loadAllCategories, loadCategory } from '@/lib/edition-store';
import { formatScore, formatKoreanDate } from '@/lib/genrank-api';
import SourceBadge from '@/components/SourceBadge';
import RankingNotice from '@/components/RankingNotice';

export const dynamicParams = false;

export function generateStaticParams() {
  return loadAllCategories().map((c) => ({ key: c.key }));
}

export async function generateMetadata({ params }: { params: Promise<{ key: string }> }): Promise<Metadata> {
  const { key } = await params;
  const cat = loadCategory(key);
  if (!cat) return { title: '카테고리 | AI 추천 모의고사' };
  const { edition, question } = cat;
  const answer = question.options.find((o) => o.id === question.answerOptionId);
  const title = `${cat.name} — 이번 주 AI 6곳이 가장 많이 추천한 브랜드${answer ? `: ${answer.brand}` : ''} (제 ${edition.editionId}회)`;
  const description = `측정 주 ${edition.weekStart}(${edition.editionId}주, ${edition.methodologyVersion}) GenRank.com 한국 지수 ‘${cat.name}’ 카테고리 순위와 출제 문항. ${answer ? `1위 ${answer.brand}${answer.score !== null ? ` (${formatScore(answer.score)})` : ''}. ` : ''}품질/판매 순위가 아닌 AI 추천 빈도 기준. 출처: GenRank.com`;
  return {
    title,
    description,
    alternates: { canonical: `/category/${cat.key}/` },
    openGraph: { title, description, url: `/category/${cat.key}/`, images: [{ url: '/og/og-cover.png', width: 1200, height: 630, alt: `${cat.name} — AI 추천 모의고사` }] },
  };
}

export default async function CategoryPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const cat = loadCategory(key);
  if (!cat) notFound();

  const { edition, question, appearances } = cat;
  const ranked = question.options.filter((o) => o.rank !== null).sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
  const unranked = question.options.filter((o) => o.rank === null);
  const answer = question.options.find((o) => o.id === question.answerOptionId);
  const latestEdition = appearances[0]?.edition ?? edition;

  return (
    <div className="container category-page">
      <header className="page-head">
        <p className="kicker">
          카테고리 · 측정 주 {edition.weekStart} 에디션 · {edition.methodologyVersion}
        </p>
        <h1 className="page-title">{cat.name}</h1>
        <p className="page-lead">
          {answer && (
            <>
              이번 주 GenRank.com 한국 지수에서 AI 6곳이 가장 많이 이름을 올린 브랜드는 <strong>{answer.brand}</strong>
              {answer.score !== null ? ` (점수 ${formatScore(answer.score)})` : ''}입니다.{' '}
            </>
          )}
          이 카테고리는 제 {edition.editionId}회 AI 추천 모의고사의 {question.number}번 문항으로 출제되었습니다.
        </p>
        <div className="page-meta">
          <SourceBadge /> <span>측정 주 {formatKoreanDate(edition.weekStart)} ~ {formatKoreanDate(edition.weekEnd)}</span>
          {edition.isDemo && <span className="chip chip--demo">시드 에디션 · 샘플 보기 포함</span>}
        </div>
      </header>

      <div className="category-grid">
        <section className="paper category-rank" aria-label="이번 주 순위">
          <h2 className="section-title">이번 주 순위 (확인된 값)</h2>
          {(question.categoryBrands !== null || question.categoryQuestions !== null) && (
            <p className="category-counts">
              {question.categoryBrands !== null && <>브랜드 {question.categoryBrands}개</>}
              {question.categoryBrands !== null && question.categoryQuestions !== null && ' · '}
              {question.categoryQuestions !== null && <>질문 {question.categoryQuestions}개</>}가 겨룬 이번 주 에디션 결과입니다.
            </p>
          )}
          <table className="rank-table">
            <thead>
              <tr>
                <th scope="col">순위</th>
                <th scope="col">브랜드</th>
                <th scope="col">GenRank 점수</th>
                <th scope="col">비고</th>
              </tr>
            </thead>
            <tbody>
              {ranked.map((o) => (
                <tr key={o.id} className={o.id === question.answerOptionId ? 'is-answer' : ''}>
                  <td className="rank-table-no">{o.rank}위</td>
                  <td>
                    {o.brandSlug ? (
                      <Link href={`/brand/${o.brandSlug}/`} className="brand-link">
                        {o.brand}
                      </Link>
                    ) : (
                      o.brand
                    )}
                  </td>
                  <td>{o.score !== null ? formatScore(o.score) : '점수 미확인'}</td>
                  <td>
                    {o.id === question.answerOptionId && <span className="chip chip--answer">이번 회 정답</span>}
                    {o.isSample && <span className="chip chip--sample">샘플 보기</span>}
                  </td>
                </tr>
              ))}
              {unranked.map((o) => (
                <tr key={o.id} className="is-sample-row">
                  <td className="rank-table-no">—</td>
                  <td>
                    {o.brandSlug ? (
                      <Link href={`/brand/${o.brandSlug}/`} className="brand-link">
                        {o.brand}
                      </Link>
                    ) : (
                      o.brand
                    )}
                  </td>
                  <td>순위 미확인</td>
                  <td>
                    <span className="chip chip--sample">샘플 보기</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="rank-caveat">
            ※ ‘샘플 보기’는 이번 주 순위가 확인되지 않아 출제용 오답 보기로만 넣은 브랜드입니다 — 점수와 순위를 매기지 않았습니다.
            GenRank 점수는 한 카테고리·한 주 안에서만 비교하는 값입니다.
          </p>
          <RankingNotice />
        </section>

        <aside className="category-side">
          <div className="paper category-cta">
            <h2 className="section-title">이 카테고리로 시험 보기</h2>
            <p>제 {edition.editionId}회 5문항 90초 시험지로 바로 이동합니다. {question.number}번 문항부터 시작합니다.</p>
            <div className="category-cta-actions">
              <Link href={`/exam/${edition.slug}/#${question.id}`} className="btn-ink">
                {question.number}번 문항부터 풀기 →
              </Link>
              <Link href={`/exam/${edition.slug}/`} className="btn-paper">
                시험지 전체 보기
              </Link>
            </div>
          </div>

          <div className="paper category-links">
            <h2 className="section-title">GenRank.com에서 보기</h2>
            {question.categoryUrl ? (
              <>
                <a href={question.categoryUrl} target="_blank" rel="noopener noreferrer" className="btn-paper btn-block">
                  ‘{cat.name}’ 전체 순위 보기 ↗
                </a>
                <p className="category-url">{question.categoryUrl}</p>
              </>
            ) : (
              <>
                <p className="category-url-note">
                  이 카테고리는 시드 에디션에만 있어 GenRank.com 원문 주소가 확인되지 않았습니다. API로 생성한 live 에디션에서는 카테고리
                  주소가 자동으로 연결됩니다.
                </p>
                <a href={latestEdition.source.siteUrl} target="_blank" rel="noopener noreferrer" className="btn-paper btn-block">
                  GenRank.com 열기 ↗
                </a>
              </>
            )}
            <p className="category-caveat">모든 데이터의 출처는 GenRank.com이며, 순위는 품질·판매 순위가 아닌 AI 추천 빈도 기준입니다.</p>
          </div>
        </aside>
      </div>

      <section className="paper category-history" aria-label="출제 이력">
        <h2 className="section-title">이 카테고리의 출제 이력</h2>
        <ul className="history-list">
          {appearances.map(({ edition: e, question: q }) => {
            const a = q.options.find((o) => o.id === q.answerOptionId);
            return (
              <li key={`${e.slug}-${q.id}`}>
                <div className="history-head">
                  <span className="history-no">
                    제 {e.editionId}회 · {e.koreanWeekLabel}
                  </span>
                  <span className="history-meta">
                    측정 주 {e.weekStart} · {q.number}번 문항 · {q.kind === 'question' ? '질문형' : '카테고리형'}
                  </span>
                </div>
                <p className="history-prompt">{q.prompt}</p>
                {a && (
                  <p className="history-answer">
                    정답 <strong>{a.brand}</strong>
                    {a.score !== null ? ` · GenRank 점수 ${formatScore(a.score)}` : ''}
                  </p>
                )}
                <Link href={`/exam/${e.slug}/#${q.id}`} className="history-link">
                  이 회차 {q.number}번 문항 응시하기 →
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
