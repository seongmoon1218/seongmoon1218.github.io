import Link from 'next/link';
import SourceBadge from './SourceBadge';
import { GENRANK_API_DOCS_URL, GENRANK_CONTEST_URL, GENRANK_SITE_URL, GENRANK_TERMS_URL } from '@/lib/genrank-api';

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-about">
          <p className="footer-title">
            AI 추천 모의고사 <SourceBadge />
          </p>
          <p className="footer-note">
            이번 주 GenRank.com 한국 지수의 카테고리별 1위 브랜드를 맞히는 5문항 90초 모의고사입니다. 모든 순위는{' '}
            <strong>품질/판매 순위가 아닌 AI 추천 빈도 기준</strong>이며, GenRank.com은 어떤 브랜드도 보증하지 않습니다.
          </p>
        </div>
        <nav className="footer-links" aria-label="바깥 링크와 안내">
          <Link href="/archive/">주간 아카이브</Link>
          <a href={GENRANK_SITE_URL} target="_blank" rel="noopener noreferrer">
            GenRank.com
          </a>
          <a href={GENRANK_CONTEST_URL} target="_blank" rel="noopener noreferrer">
            개발·영상 공모전 2027
          </a>
          <a href={GENRANK_API_DOCS_URL} target="_blank" rel="noopener noreferrer">
            API v2 문서
          </a>
          <a href={GENRANK_TERMS_URL} target="_blank" rel="noopener noreferrer">
            데이터 이용 약관
          </a>
        </nav>
      </div>
      <div className="container footer-fine">
        <span>© 2026 AI 추천 모의고사 · MIT License · 제출물 아님 · 협찬·광고 없음</span>
        <span>글꼴: 나눔명조·나눔고딕·나눔손글씨 펜 (SIL OFL) · 아이콘 없이 활자와 선으로만 그렸습니다</span>
      </div>
    </footer>
  );
}
