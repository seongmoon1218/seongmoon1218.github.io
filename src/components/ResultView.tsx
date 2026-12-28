'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { formatScore, type EditionData } from '@/lib/genrank-api';
import { gradeExam, gradeLadder, type ExamResult } from '@/lib/grading';
import { encodeAnswers, decodeAnswers, buildResultShareUrl, buildExamUrl, parseResultShareParams } from '@/lib/share';
import { loadResult } from '@/lib/client-storage';
import { renderResultCardPng } from '@/lib/result-card-image';
import RedPenMark from './RedPenMark';
import SourceBadge from './SourceBadge';
import RankingNotice from './RankingNotice';
import { CIRCLED } from './OmrSheet';

interface ReadyData {
  edition: EditionData;
  answers: Record<string, string | null>;
  nickname: string;
  examNo: string;
  elapsedSec: number;
  timedOut: boolean;
  mode: 'mine' | 'shared';
}

type State = { status: 'loading' } | { status: 'empty' } | { status: 'ready'; data: ReadyData };

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    /* clipboard API가 막힌 환경 → textarea 방식 */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', 'true');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export default function ResultView({ editions, latestSlug }: { editions: EditionData[]; latestSlug: string }) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toastTimer = useRef<number | null>(null);

  useEffect(() => {
    const params = parseResultShareParams(window.location.search);
    const stored = loadResult();
    const slug = params.week ?? stored?.editionSlug ?? latestSlug;
    const edition = editions.find((e) => e.slug === slug) ?? editions.find((e) => e.slug === latestSlug) ?? null;
    if (!edition) {
      setState({ status: 'empty' });
      return;
    }
    const ids = edition.questions.map((q) => q.id);

    if (params.code) {
      const decoded = decodeAnswers(ids, params.code);
      if (decoded) {
        setState({
          status: 'ready',
          data: { edition, answers: decoded, nickname: '공유된 답안', examNo: '————', elapsedSec: 0, timedOut: false, mode: 'shared' },
        });
        return;
      }
    }
    if (stored && stored.editionSlug === edition.slug) {
      setState({
        status: 'ready',
        data: {
          edition,
          answers: stored.answers,
          nickname: stored.nickname || '수험생',
          examNo: stored.examNo || '0000',
          elapsedSec: stored.elapsedSec,
          timedOut: stored.timedOut,
          mode: 'mine',
        },
      });
      return;
    }
    setState({ status: 'empty' });
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, [editions, latestSlug]);

  const result: ExamResult | null = useMemo(
    () => (state.status === 'ready' ? gradeExam(state.data.edition, state.data.answers) : null),
    [state],
  );

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3400);
  };

  if (state.status === 'loading') {
    return (
      <div className="container result-loading">
        <p className="result-loading-text">빨간 펜을 꺼내는 중…</p>
      </div>
    );
  }

  if (state.status === 'empty' || !result) {
    return (
      <div className="container result-empty">
        <div className="paper result-empty-card">
          <p className="kicker">채점 결과 없음</p>
          <h1 className="result-empty-title">아직 채점할 답안이 없습니다</h1>
          <p className="result-empty-body">
            이번 주 시험지(5문항 · 90초)를 풀고 오면 빨간 펜으로 채점한 성적표와 해설을 보여 드립니다. 이미 보신 시험의 결과는 같은
            브라우저 탭에서만 이어집니다.
          </p>
          <div className="result-empty-actions">
            <Link href="/exam/" className="btn-ink btn-big">
              이번 주 시험 보기 →
            </Link>
            <Link href="/archive/" className="btn-paper">
              주간 아카이브
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { edition, answers, nickname, examNo, elapsedSec, timedOut, mode } = state.data;
  const isShared = mode === 'shared';
  const ids = edition.questions.map((q) => q.id);
  const code = encodeAnswers(ids, answers);
  const ladder = gradeLadder(result.totalQuestions);
  const answerOptionOf = (questionId: string, optionId: string) => {
    const q = edition.questions.find((x) => x.id === questionId);
    return q?.options.find((o) => o.id === optionId) ?? null;
  };

  const handleSaveImage = async () => {
    setBusy(true);
    try {
      const blob = await renderResultCardPng({ edition, result, nickname, examNo, elapsedSec, timedOut, isShared });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `genrank-mock-exam-${edition.editionId}-${result.correctCount}of${result.totalQuestions}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      showToast('성적표 이미지(PNG)를 저장했습니다.');
    } catch {
      showToast('이미지 저장에 실패했습니다. 화면을 캡처해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyResultLink = async () => {
    const url = buildResultShareUrl(window.location.origin, edition.slug, code);
    const ok = await copyText(url);
    showToast(ok ? '결과 링크를 복사했습니다. 친구에게 붙여넣어 보세요.' : `복사가 막혔습니다 — 이 주소를 복사해 주세요: ${url}`);
  };

  const handleCopyExamLink = async () => {
    const url = buildExamUrl(window.location.origin);
    const ok = await copyText(url);
    showToast(ok ? '시험지 링크를 복사했습니다.' : `복사가 막혔습니다 — 이 주소를 복사해 주세요: ${url}`);
  };

  return (
    <div className="container result-page" id="result-ready">
      <header className="result-top">
        <p className="kicker">
          제 {edition.editionId}회 AI 추천 모의고사 · {edition.koreanWeekLabel} · 측정 주 {edition.weekStart} · {edition.methodologyVersion}
        </p>
        <h1 className="result-title">빨간 펜 채점이 끝났습니다</h1>
        {mode === 'shared' && (
          <p className="shared-banner">
            친구가 보낸 답안 링크입니다 — 링크에 담긴 마킹을 그대로 채점했습니다. <Link href="/exam/">나도 시험 보기 →</Link>
          </p>
        )}
      </header>

      <div className="result-grid">
        <div className="result-left">
          <section className="score-card paper" aria-label="성적표">
            <header className="score-card-head">
              <span className="score-card-org">AI 추천 모의고사</span>
              <h2 className="score-card-title">성 적 표</h2>
              <span className="score-card-sub">
                제 {edition.editionId}회 · {edition.koreanWeekLabel} · 측정 주 {edition.weekStart} 에디션
              </span>
            </header>

            <dl className="score-fields">
              <div>
                <dt>응시번호</dt>
                <dd>{examNo || '0000'}</dd>
              </div>
              <div>
                <dt>성명</dt>
                <dd>{nickname}</dd>
              </div>
              <div>
                <dt>시험 시간</dt>
                <dd>{isShared ? '공유 답안' : timedOut ? '시간 종료' : `${elapsedSec}초`}</dd>
              </div>
              <div>
                <dt>방법론</dt>
                <dd>{edition.methodologyVersion}</dd>
              </div>
            </dl>

            <div className="score-hero">
              <div className="score-hand" aria-label={`${result.totalQuestions}문항 중 ${result.correctCount}문항 정답`}>
                <span className="score-hand-num">{result.correctCount}</span>
                <span className="score-hand-slash">/</span>
                <span className="score-hand-total">{result.totalQuestions}</span>
              </div>
              <div className="score-side">
                <p className="score-points">
                  <strong>{result.score}</strong> / {result.maxScore}점
                </p>
                <div className="grade-stamp">
                  <span className="grade-stamp-label">AI 눈치 등급</span>
                  <span className="grade-stamp-rank">{result.grade.rank}등급</span>
                  <span className="grade-stamp-title">{result.grade.title}</span>
                </div>
              </div>
            </div>

            <table className="score-table">
              <thead>
                <tr>
                  <th scope="col">문항</th>
                  <th scope="col">정답</th>
                  <th scope="col">내 답</th>
                  <th scope="col">채점</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((item, i) => (
                  <tr key={item.questionId}>
                    <td className="score-table-no">{item.number}</td>
                    <td>
                      <span className="circled">{CIRCLED[item.correctOptionId]}</span> {item.correctOption.brand}
                    </td>
                    <td>
                      {item.selectedOptionId && item.selectedOption ? (
                        <>
                          <span className="circled">{CIRCLED[item.selectedOptionId]}</span> {item.selectedOption.brand}
                        </>
                      ) : (
                        <span className="blank-answer">빈칸</span>
                      )}
                    </td>
                    <td className="score-mark-cell">
                      {item.isCorrect ? (
                        <RedPenMark variant="circle" size={40} delayMs={i * 150} label="정답" />
                      ) : (
                        <RedPenMark variant="slash" size={40} delayMs={i * 150} label="오답" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <p className="score-comment">
              <span className="score-comment-quote" aria-hidden="true">
                “
              </span>
              {result.grade.comment}
              <span className="score-comment-quote" aria-hidden="true">
                ”
              </span>
            </p>

            <footer className="score-foot">
              <span>{edition.source.attribution}</span>
              <span>품질/판매 순위가 아닌 AI 추천 빈도 기준</span>
            </footer>
          </section>

          <div className="result-actions" role="group" aria-label="성적표 저장과 공유">
            <button type="button" className="btn-red btn-big" onClick={handleSaveImage} disabled={busy}>
              {busy ? '성적표 그리는 중…' : '성적표 이미지 저장 (PNG)'}
            </button>
            <button type="button" className="btn-ink" onClick={handleCopyResultLink}>
              결과 링크 복사
            </button>
            <button type="button" className="btn-paper" onClick={handleCopyExamLink}>
              시험지 링크 복사
            </button>
            <Link href={`/exam/${edition.slug}/`} className="btn-paper">
              다시 풀기
            </Link>
          </div>

          <section className="grade-ladder paper" aria-label="AI 눈치 등급표">
            <h2 className="ladder-title">AI 눈치 등급표</h2>
            <table>
              <thead>
                <tr>
                  <th scope="col">등급</th>
                  <th scope="col">이름</th>
                  <th scope="col">정답 수</th>
                </tr>
              </thead>
              <tbody>
                {ladder.map((l) => (
                  <tr key={l.rank} className={l.rank === result.grade.rank ? 'is-mine' : ''}>
                    <td>{l.rank}등급</td>
                    <td>{l.title}</td>
                    <td>{l.rangeLabel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="ladder-note">수능처럼 1등급이 가장 높습니다. 5문항 · 각 20점 · 100점 만점.</p>
          </section>

          <div className="result-next paper">
            <h2 className="result-next-title">결과를 보고 바로 할 일</h2>
            <ol>
              <li>
                <Link href={`/exam/${edition.slug}/`}>같은 시험지 다시 풀기</Link> — 오답 문항 번호만 기억해 두고 재도전
              </li>
              <li>
                <button type="button" className="text-btn" onClick={handleCopyResultLink}>
                  결과 링크 복사
                </button>{' '}
                또는 <button type="button" className="text-btn" onClick={handleCopyExamLink}>시험지 링크 복사</button>로 친구와 점수 비교
              </li>
              <li>
                아래 해설에서{' '}
                <a href={edition.source.siteUrl} target="_blank" rel="noopener noreferrer">
                  GenRank.com
                </a>{' '}
                전체 순위 확인 — 매주 일요일 새 시험지가 나옵니다
              </li>
            </ol>
          </div>
        </div>

        <div className="result-right">
          <section className="explain-intro paper" aria-label="해설 안내">
            <h2 className="explain-intro-title">해설 · 오답노트</h2>
            <p className="explain-intro-lead">
              이번 주 GenRank.com 한국 지수(측정 주 {edition.weekStart}, {edition.methodologyVersion})로 출제한 5문항입니다. AI 서비스{' '}
              {edition.stats.aiServices.length}곳 — {edition.stats.aiServices.join(' · ')} — 의 답변에서 브랜드 이름이 얼마나 자주
              언급·추천됐는지를 기준으로 한 순위입니다.
            </p>
            <RankingNotice />
            <div className="explain-intro-meta">
              <SourceBadge /> <span>측정 주 {edition.weekStart} 에디션</span> <span>· {edition.methodologyVersion}</span>
              {edition.isDemo && <span className="chip chip--demo">시드 에디션 · 샘플 보기 포함</span>}
            </div>
          </section>

          {edition.questions.map((q, idx) => {
            const item = result.items[idx];
            const sampleNames = q.options.filter((o) => o.isSample).map((o) => o.brand);
            const ranked = q.options.filter((o) => o.rank !== null).sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
            const unranked = q.options.filter((o) => o.rank === null);
            return (
              <article key={q.id} className="explain-card paper" id={q.id}>
                <header className="explain-head">
                  <span className="explain-no" aria-hidden="true">
                    {q.number}
                  </span>
                  <div className="explain-head-text">
                    <h3 className="explain-cat">{q.categoryName}</h3>
                    <p className="explain-prompt">{q.prompt}</p>
                  </div>
                  <span className={`verdict ${item.isCorrect ? 'is-o' : 'is-x'}`}>
                    {item.isCorrect ? '정답 O' : item.selectedOptionId ? '빗금 오답' : '빈칸 오답'}
                  </span>
                </header>

                <div className="explain-answers">
                  <p>
                    <span className="label">정답</span>
                    <span className="circled">{CIRCLED[item.correctOptionId]}</span> <strong>{item.correctOption.brand}</strong>
                    <span className="answer-meta">
                      {item.correctOption.score !== null
                        ? `GenRank 점수 ${formatScore(item.correctOption.score)} · ${item.correctOption.rank}위`
                        : item.correctOption.rank !== null
                          ? `${item.correctOption.rank}위 (점수 미확인)`
                          : ''}
                    </span>
                  </p>
                  <p>
                    <span className="label">내 답</span>
                    {item.selectedOptionId && item.selectedOption ? (
                      <>
                        <span className="circled">{CIRCLED[item.selectedOptionId]}</span> {item.selectedOption.brand}
                      </>
                    ) : (
                      <span className="blank-answer">빈칸</span>
                    )}
                  </p>
                </div>

                <div className="explain-ranking">
                  <h4 className="explain-sub">이번 주 순위 (확인된 값)</h4>
                  <ol className="rank-list">
                    {ranked.map((o) => (
                      <li key={o.id} className={o.id === q.answerOptionId ? 'is-answer' : ''}>
                        <span className="rank-no">{o.rank}위</span>
                        <strong className="rank-brand">{o.brand}</strong>
                        <span className="rank-score">{o.score !== null ? formatScore(o.score) : '점수 미확인'}</span>
                        {o.isSample && <span className="chip chip--sample">샘플 보기</span>}
                      </li>
                    ))}
                    {unranked.map((o) => (
                      <li key={o.id} className="is-sample-row">
                        <span className="rank-no">—</span>
                        <strong className="rank-brand">{o.brand}</strong>
                        <span className="rank-score">순위 미확인</span>
                        <span className="chip chip--sample">샘플 보기</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <dl className="explain-meta">
                  <div>
                    <dt>인용 출처</dt>
                    <dd>
                      {q.citation ? (
                        <>
                          <strong>{q.citation.domain}</strong> · 답변 {q.citation.responses}개가 이 도메인을 인용
                          {q.citation.isSample && <span className="chip chip--sample">샘플 예시</span>}
                        </>
                      ) : (
                        '이번 주 인용 데이터 없음'
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>측정 주</dt>
                    <dd>
                      {q.weekStart} 에디션 ({edition.editionId}주) · 방법론 {q.methodologyVersion}
                    </dd>
                  </div>
                </dl>

                {q.hasSampleOptions && (
                  <p className="sample-note">
                    ※ 이 문항에는 확인되지 않은 샘플 보기가 포함되어 있습니다: {sampleNames.join(', ')} — 샘플 보기에는 순위·점수를 매기지
                    않았습니다.
                  </p>
                )}
                {q.citation?.isSample && (
                  <p className="sample-note">※ 시드 에디션의 인용 출처는 형식 예시(샘플)입니다. API로 생성한 에디션에서는 실제 인용 도메인이 표시됩니다.</p>
                )}

                <div className="explain-links">
                  {q.categoryKey && (
                    <Link href={`/category/${q.categoryKey}/`} className="explain-link">
                      이 카테고리 페이지 →
                    </Link>
                  )}
                  {q.categoryUrl ? (
                    <a href={q.categoryUrl} target="_blank" rel="noopener noreferrer" className="explain-link explain-link--ext">
                      GenRank.com에서 전체 순위 보기 →
                    </a>
                  ) : (
                    <a href={edition.source.siteUrl} target="_blank" rel="noopener noreferrer" className="explain-link explain-link--ext">
                      GenRank.com에서 순위 보기 →
                    </a>
                  )}
                </div>
                <RankingNotice compact />
              </article>
            );
          })}

          <section className="result-final paper">
            <h2 className="result-final-title">이번 주 시험지는 여기까지</h2>
            <p>
              GenRank.com은 매주 일요일 00:00(KST)에 새 에디션을 발표합니다. 새 에디션이 나오면 이 시험지도 새 5문항으로 바뀝니다.
              아카이브에서 지난 주차를 다시 풀 수 있습니다.
            </p>
            <div className="result-final-actions">
              <Link href="/exam/" className="btn-ink">
                이번 주 시험 다시 보기
              </Link>
              <Link href="/archive/" className="btn-paper">
                주간 아카이브
              </Link>
              <a href={edition.source.contestUrl} target="_blank" rel="noopener noreferrer" className="btn-paper">
                GenRank.com 공모전 ↗
              </a>
            </div>
          </section>
        </div>
      </div>

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}

      {/* 접근성: 해설 카드의 내 답 확인용 (화면에는 안 보이지만 검색·스크린리더가 읽음) */}
      <p className="sr-only">
        {result.items
          .map((i) => `${i.number}번 정답 ${i.correctOption.brand}, 내 답 ${answerOptionOf(i.questionId, i.selectedOptionId ?? '')?.brand ?? '빈칸'}`)
          .join('. ')}
      </p>
    </div>
  );
}
