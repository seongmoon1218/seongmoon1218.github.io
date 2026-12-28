import { GENRANK_ATTRIBUTION } from '@/lib/genrank-api';

/** 규칙 고지: AI가 추천한 순위를 품질·판매 순위처럼 말하지 않는다. */
export default function RankingNotice({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return <p className="ranking-notice ranking-notice--compact">※ 품질/판매 순위가 아닌 AI 추천 빈도 기준입니다. {GENRANK_ATTRIBUTION}</p>;
  }
  return (
    <p className="ranking-notice">
      <strong>품질/판매 순위가 아닌 AI 추천 빈도 기준</strong>입니다 — GenRank.com은 AI 서비스 6곳의 답변에서 브랜드 이름이 얼마나 자주
      언급·추천됐는지를 매주 지수로 정리합니다. 판매량·매출·품질 순위가 아닙니다. {GENRANK_ATTRIBUTION}
    </p>
  );
}
