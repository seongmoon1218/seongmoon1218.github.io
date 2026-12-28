'use client';

import { useEffect, useState } from 'react';
import { weekStartForDate, formatKoreanDate, formatKoreanDateShort } from '@/lib/genrank-api';

/**
 * 오늘(KST) 기준 새 주차 에디션이 아직 반영되지 않았을 때 알린다.
 * (GenRank는 일요일 00:00 KST에 새 주간 에디션을 발행 — 갱신이 늦어지면 솔직하게 표시)
 */
export default function EditionFreshness({ weekStart }: { weekStart: string }) {
  const [currentWeek, setCurrentWeek] = useState<string | null>(null);

  useEffect(() => {
    setCurrentWeek(weekStartForDate(new Date()));
  }, []);

  if (!currentWeek || currentWeek === weekStart) return null;

  return (
    <p className="freshness-note" role="status">
      이번 주({formatKoreanDateShort(currentWeek)}, 측정 주 {currentWeek}) 새 에디션이 아직 반영되지 않았습니다. 지금 보시는 시험지는{' '}
      {formatKoreanDate(weekStart)} 에디션입니다 — 새 에디션이 나오면 이 시험지가 바뀝니다.
    </p>
  );
}
