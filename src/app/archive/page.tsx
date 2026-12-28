import type { Metadata } from 'next';
import Link from 'next/link';
import { loadAllEditions, loadEditionIndex } from '@/lib/edition-store';
import { formatKoreanDate } from '@/lib/genrank-api';
import SourceBadge from '@/components/SourceBadge';
import RankingNotice from '@/components/RankingNotice';

export const metadata: Metadata = {
  title: '주간 아카이브 — 지난 주차 AI 추천 모의고사 시험지',
  description:
    'GenRank.com 한국 지수는 매주 일요일 00:00(KST) 새 에디션을 발표합니다. 주차별 AI 추천 모의고사 시험지(5문항 90초)와 카테고리별 순위를 모아 봅니다. 출처: GenRank.com',
  alternates: { canonical: '/archive/' },
  openGraph: {
    title: '주간 아카이브 — 지난 주차 AI 추천 모의고사 시험지',
    description: '주차별 시험지와 측정 주별 카테고리 1위를 다시 봅니다. 매주 일요일 새 시험지. 출처: GenRank.com',
    url: '/archive/',
    images: [{ url: '/og/og-cover.png', width: 1200, height: 630, alt: 'AI 추천 모의고사 주간 아카이브' }],
  },
};

export default function ArchivePage() {
  const index = loadEditionIndex();
  const editions = loadAllEditions();

  return (
    <div className="container archive-page">
      <header className="page-head">
        <p className="kicker">주간 아카이브 · 매주 일요일 새 시험지</p>
        <h1 className="page-title">지난 주차 시험지</h1>
        <p className="page-lead">
          GenRank.com은 매주 일요일 00:00(KST)에 한국 지수의 새 에디션을 발표합니다. 에디션이 나올 때마다 이 모의고사도 새 5문항으로
          출제됩니다. 지난 주차 시험지를 다시 풀고, 카테고리별로 이번 주 1위가 어떻게 바뀌었는지 확인해 보세요.
        </p>
        <div className="page-meta">
          <SourceBadge /> <span>측정 주는 일요일(KST) 시작일로 표기합니다.</span>
        </div>
      </header>

      {editions.length === 0 ? (
        <div className="paper archive-empty">
          <h2>아직 보관된 에디션이 없습니다</h2>
          <p>첫 에디션이 생성되면 이곳에 주차별로 쌓입니다.</p>
          <Link href="/" className="btn-ink">
            이번 주 시험지 보기
          </Link>
        </div>
      ) : (
        <ol className="edition-list">
          {editions.map((edition) => {
            const entry = index?.editions.find((e) => e.slug === edition.slug);
            const isCurrent = editions[0]?.slug === edition.slug;
            return (
              <li key={edition.slug} className="edition-card paper">
                <div className="edition-card-head">
                  <div>
                    <p className="edition-no">
                      제 {edition.editionId}회
                      {isCurrent && <span className="chip chip--current">이번 주 시험지</span>}
                      {edition.isDemo && <span className="chip chip--demo">시드 에디션 · 샘플 보기 포함</span>}
                    </p>
                    <h2 className="edition-title">
                      {edition.koreanWeekLabel} · 측정 주 {formatKoreanDate(edition.weekStart)} ~ {formatKoreanDate(edition.weekEnd)}
                    </h2>
                    <p className="edition-sub">
                      {edition.questions.length}문항 · 각 20점 · 90초 · 방법론 {edition.methodologyVersion} ·{' '}
                      {edition.dataSource === 'live' ? 'GenRank API 실데이터' : '검증된 시드 에디션'}
                    </p>
                  </div>
                  <div className="edition-actions">
                    <Link href={`/exam/${edition.slug}/`} className="btn-ink">
                      응시하기 →
                    </Link>
                  </div>
                </div>

                {entry?.headline && <p className="edition-headline">{entry.headline}</p>}

                <div className="edition-cats">
                  <span className="edition-cats-label">출제 범위</span>
                  <ul>
                    {edition.questions.map((q) => (
                      <li key={q.id}>
                        <Link href={`/category/${q.categoryKey}/`} className="edition-cat-chip">
                          {q.number}. {q.categoryName}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <div className="archive-note paper">
        <h2 className="section-title">아카이브 읽는 법</h2>
        <ul className="archive-rules">
          <li>
            <strong>측정 주</strong>는 그 에디션의 GenRank.com 주간 측정이 시작된 일요일(KST) 날짜입니다. (예: 2026-12-27 에디션 = 2026-53주)
          </li>
          <li>
            <strong>주차 번호</strong>는 일요일 시작 주 기준이며, 1월 1일이 들어 있는 주가 1주차입니다.
          </li>
          <li>한 번 발표된 에디션의 숫자는 바뀌지 않습니다. 새 에디션이 나오면 새 시험지가 추가됩니다.</li>
          <li>모든 순위는 품질/판매 순위가 아닌 AI 추천 빈도 기준입니다.</li>
        </ul>
        <RankingNotice />
      </div>
    </div>
  );
}
