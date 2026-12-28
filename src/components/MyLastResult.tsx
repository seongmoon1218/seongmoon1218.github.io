'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { loadHistory, type StoredResult } from '@/lib/client-storage';
import { encodeAnswers } from '@/lib/share';

const IDS = ['q1', 'q2', 'q3', 'q4', 'q5'];

/** 내 브라우저에 남아 있는 지난 응시 기록 (서버로 보내지 않음) */
export default function MyLastResult() {
  const [last, setLast] = useState<StoredResult | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const history = loadHistory();
    setLast(history[0] ?? null);
    setReady(true);
  }, []);

  if (!ready || !last) return null;

  const code = encodeAnswers(IDS, last.answers);
  const hasScore = typeof last.correctCount === 'number' && typeof last.totalQuestions === 'number';

  return (
    <div className="last-result">
      <span className="last-result-label">내 지난 응시</span>
      <span className="last-result-body">
        제 {last.editionId}회{hasScore ? ` · ${last.correctCount}/${last.totalQuestions} · ${last.score}점 · AI 눈치 ${last.gradeRank}등급 (${last.gradeTitle})` : ''}
      </span>
      <Link href={`/result/?w=${last.editionSlug}&a=${code}`} className="last-result-link">
        성적표 다시 보기 →
      </Link>
    </div>
  );
}
