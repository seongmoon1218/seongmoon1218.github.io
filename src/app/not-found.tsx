import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="container nab-wrap">
      <div className="paper nab-card">
        <p className="kicker">404 · 없는 시험지</p>
        <h1 className="nab-title">찾으시는 페이지가 없습니다</h1>
        <p className="nab-body">
          주소가 바뀌었거나, 아직 출제되지 않은 회차일 수 있습니다. 이번 주 시험지와 주간 아카이브에서 다시 찾아보세요.
        </p>
        <div className="nab-actions">
          <Link href="/" className="btn-ink">
            이번 주 시험지
          </Link>
          <Link href="/archive/" className="btn-paper">
            주간 아카이브
          </Link>
        </div>
      </div>
    </div>
  );
}
