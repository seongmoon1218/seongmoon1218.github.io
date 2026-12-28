import Link from 'next/link';
import SourceBadge from './SourceBadge';

/** 에디션 데이터를 읽지 못했을 때(빈 결과·갱신 중) 화면에 그대로 알린다. */
export default function EditionUnavailable({ reason }: { reason?: string }) {
  return (
    <div className="container unavailable-wrap">
      <div className="paper unavailable-card">
        <p className="kicker">시험지 준비 중</p>
        <h1 className="unavailable-title">이번 주 시험지를 불러오지 못했습니다</h1>
        <p className="unavailable-body">
          {reason ?? '에디션 데이터가 아직 생성되지 않았거나 갱신 중입니다.'} 잠시 뒤에 다시 열어 보세요. 데이터는 매주 일요일
          00:00(KST) 새 에디션으로 바뀝니다.
        </p>
        <div className="unavailable-actions">
          <Link href="/" className="btn-ink">
            다시 시도
          </Link>
          <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener noreferrer" className="btn-paper">
            GenRank.com에서 이번 주 순위 보기 ↗
          </a>
        </div>
        <p className="unavailable-source">
          <SourceBadge /> · 측정 주·방법론은 데이터가 복구되면 함께 표시됩니다.
        </p>
      </div>
    </div>
  );
}
