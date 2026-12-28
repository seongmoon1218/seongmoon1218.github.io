import Link from 'next/link';
import SourceBadge from './SourceBadge';

export default function SiteHeader() {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="brand" aria-label="AI 추천 모의고사 홈">
          <span className="brand-seal" aria-hidden="true">
            試
          </span>
          <span className="brand-text">
            AI 추천 모의고사
            <small>매주 일요일, 새 시험지</small>
          </span>
        </Link>
        <nav className="site-nav" aria-label="주요 메뉴">
          <Link href="/exam/">이번 주 시험</Link>
          <Link href="/archive/">주간 아카이브</Link>
          <a href="https://www.genrank.com/ko-kr/contest" target="_blank" rel="noopener noreferrer" className="nav-ext">
            GenRank.com 공모전 ↗
          </a>
        </nav>
        <SourceBadge className="header-source" />
      </div>
    </header>
  );
}
