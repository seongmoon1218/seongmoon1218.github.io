import type { Metadata } from 'next';
import Link from 'next/link';
import { loadLatestEdition } from '@/lib/edition-store';
import { formatNumber } from '@/lib/genrank-api';
import SourceBadge from '@/components/SourceBadge';
import RankingNotice from '@/components/RankingNotice';
import MyLastResult from '@/components/MyLastResult';
import EditionFreshness from '@/components/EditionFreshness';
import EditionUnavailable from '@/components/EditionUnavailable';

export async function generateMetadata(): Promise<Metadata> {
  const edition = loadLatestEdition();
  if (!edition) {
    return { title: { absolute: 'AI 추천 모의고사 | 출처: GenRank.com' } };
  }
  const title = `제 ${edition.editionId}회 AI 추천 모의고사 — 이번 주 AI 6곳이 가장 많이 추천한 브랜드는? | 출처: GenRank.com`;
  const description = `이번 주(${edition.koreanWeekLabel}, 측정 주 ${edition.weekStart}) GenRank.com 한국 지수로 출제한 5문항 90초 4지선다 AI 눈치 모의고사. OMR 답안지에 마킹하고 빨간 펜 채점·성적표·해설을 받아 보세요. 출처: GenRank.com`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: '/' },
    openGraph: {
      title,
      description,
      url: '/',
      images: [{ url: '/og/og-cover.png', width: 1200, height: 630, alt: `제 ${edition.editionId}회 AI 추천 모의고사 수험표` }],
    },
  };
}

export default function HomePage() {
  const edition = loadLatestEdition();
  if (!edition) return <EditionUnavailable />;

  const examNo = `${edition.editionId.replace('-', '')}-0001`;

  return (
    <div className="home">
      <section className="container hero" aria-label="제 2026-53회 AI 추천 모의고사 표지">
        <div className="admission-ticket paper" aria-label="수험표">
          <div className="ticket-main">
            <div className="ticket-kicker">
              <span>수험표</span>
              <span className="ticket-kicker-en">ADMISSION TICKET</span>
            </div>
            <p className="ticket-edition">제 {edition.editionId}회</p>
            <h2 className="ticket-title">
              AI 추천
              <br />
              모의고사
            </h2>
            <dl className="ticket-fields">
              <div>
                <dt>응시 영역</dt>
                <dd>AI 추천 영역</dd>
              </div>
              <div>
                <dt>시험 시간</dt>
                <dd>90초</dd>
              </div>
              <div>
                <dt>문항</dt>
                <dd>5문항 (각 20점)</dd>
              </div>
              <div>
                <dt>측정 주</dt>
                <dd>
                  {edition.weekStart} 에디션 ({edition.editionId}주)
                </dd>
              </div>
            </dl>
            <div className="ticket-photo" aria-hidden="true">
              <span>사진</span>
              <small>3 × 4</small>
            </div>
          </div>
          <div className="ticket-stub" aria-hidden="true">
            <span className="stub-notch stub-notch--top" />
            <span className="stub-notch stub-notch--bottom" />
            <span className="stub-label">수험번호</span>
            <strong className="stub-no">{examNo}</strong>
            <div className="barcode" />
            <span className="stub-note">이 수험표와 컴퓨터용 사인펜을 준비하십시오.</span>
          </div>
        </div>

        <div className="hero-cover">
          <p className="kicker">
            매주 일요일 새 시험지 · {edition.koreanWeekLabel} · 측정 주 {edition.weekStart}
          </p>
          <h1 className="hero-title">
            이번 주, AI 6곳이
            <br />
            가장 많이 추천한 브랜드는?
          </h1>
          <p className="hero-sub">
            GenRank.com 한국 지수로 매주 새로 출제되는 5문항 · 90초 AI 눈치 모의고사.
            <br className="hide-mobile" /> 4지선다를 OMR 답안지에 마킹하면 빨간 펜 채점과 성적표가 나옵니다.
          </p>
          <ul className="hero-specs">
            <li>
              <strong>5문항</strong>
              <span>각 20점 · 100점 만점</span>
            </li>
            <li>
              <strong>90초</strong>
              <span>시간이 끝나면 자동 제출</span>
            </li>
            <li>
              <strong>4지선다</strong>
              <span>OMR 답안지 마킹</span>
            </li>
          </ul>
          <div className="hero-cta">
            <Link href="/exam/" className="btn-ink btn-xl">
              응시 시작 →
            </Link>
            <Link href="/archive/" className="btn-paper">
              지난 주차 아카이브
            </Link>
          </div>
          <EditionFreshness weekStart={edition.weekStart} />
          <MyLastResult />
        </div>
      </section>

      <section className="container finding-strip paper" aria-label="이번 주 한 줄 발견">
        <span className="finding-label">이번 주 한 줄 발견</span>
        <p className="finding-text">{edition.findings[0]?.text ?? '이번 주 GenRank.com 한국 지수로 출제한 5문항입니다.'}</p>
        <div className="finding-meta">
          <SourceBadge />
          <span>
            측정 주 {edition.weekStart} · {edition.methodologyVersion}
          </span>
          {edition.isDemo && <span className="chip chip--demo">시드 에디션 · 샘플 보기 포함</span>}
        </div>
      </section>

      <section className="container home-columns">
        <div className="home-paper paper">
          <h2 className="section-title">시험 안내</h2>
          <ol className="exam-rules">
            <li>문항은 5문항, 배점은 각 20점입니다. (100점 만점)</li>
            <li>제한 시간은 90초입니다. 시간이 끝나면 지금까지 마킹한 답안으로 자동 제출됩니다.</li>
            <li>보기를 고르면 OMR 답안지에 자동으로 마킹됩니다. 문항 이동과 수정은 언제든 가능합니다.</li>
            <li>
              각 문항의 정답은 이번 주 GenRank.com 한국 지수에서 해당 카테고리에 가장 많이 이름을 올린 브랜드(1위)입니다.
            </li>
            <li>순위는 품질·판매 순위가 아닌 AI 추천 빈도 기준입니다. GenRank.com은 어떤 브랜드도 보증하지 않습니다.</li>
          </ol>

          <h3 className="subsection-title">이번 주 출제 범위</h3>
          <ul className="cat-list">
            {edition.questions.map((q) => (
              <li key={q.id}>
                <Link href={`/category/${q.categoryKey}/`} className="cat-row">
                  <span className="cat-no">{q.number}</span>
                  <span className="cat-name">{q.categoryName}</span>
                  <span className="cat-kind">{q.kind === 'question' ? '질문형' : '카테고리형'}</span>
                  <span className="cat-go">카테고리 →</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="home-side">
          <div className="home-stats paper">
            <h2 className="section-title">이번 주 GenRank 지수</h2>
            <dl className="stat-grid">
              <div>
                <dt>AI 서비스</dt>
                <dd>{edition.stats.aiServices.length}곳</dd>
              </div>
              <div>
                <dt>카테고리</dt>
                <dd>{formatNumber(edition.stats.categoryCount ?? 0)}개</dd>
              </div>
              <div>
                <dt>질문</dt>
                <dd>{formatNumber(edition.stats.questionCount ?? 0)}개</dd>
              </div>
              <div>
                <dt>이번 주 답변</dt>
                <dd>{formatNumber(edition.stats.answerCount ?? 0)}건</dd>
              </div>
            </dl>
            <p className="stat-services">{edition.stats.aiServices.join(' · ')}</p>
            <RankingNotice />
          </div>

          <div className="home-findings paper">
            <h2 className="section-title">이번 주 발견</h2>
            <ul>
              {edition.findings.map((f) => (
                <li key={f.id}>
                  <span className="finding-mark" aria-hidden="true">
                    ※
                  </span>
                  {f.text}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
