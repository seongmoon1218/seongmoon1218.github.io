'use client';

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import type { EditionData } from '@/lib/genrank-api';
import { createOmrState, omrReducer, answeredCount, isComplete, toAnswerMap, currentQuestionId } from '@/lib/omr';
import { EXAM_DURATION_MS, remainingMs, formatClock, remainingRatio, isTimeUp, isHurry, elapsedSeconds } from '@/lib/timer';
import { loadNickname, newExamNo, saveResult } from '@/lib/client-storage';
import { gradeExam } from '@/lib/grading';
import SourceBadge from './SourceBadge';
import OmrSheet, { CIRCLED } from './OmrSheet';

export default function ExamRunner({ edition }: { edition: EditionData }) {
  const router = useRouter();
  const ids = useMemo(() => edition.questions.map((q) => q.id), [edition]);
  const [omr, dispatch] = useReducer(omrReducer, ids, (qids) => createOmrState(qids));

  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const [status, setStatus] = useState<'taking' | 'done'>('taking');
  const [examNo, setExamNo] = useState('');
  const [nickname, setNickname] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [omrOpen, setOmrOpen] = useState(true);

  const omrRef = useRef(omr);
  omrRef.current = omr;
  const startedAtRef = useRef<number | null>(null);
  const nicknameRef = useRef(nickname);
  nicknameRef.current = nickname;
  const examNoRef = useRef(examNo);
  examNoRef.current = examNo;
  const advanceRef = useRef<number | null>(null);
  const submittedRef = useRef(false);

  // 시작: 응시번호 발급, 지난 닉네임 복원, 타이머 시작, #q3 앵커 이동
  useEffect(() => {
    setExamNo(newExamNo());
    setNickname(loadNickname());
    const t0 = Date.now();
    startedAtRef.current = t0;
    setStartedAt(t0);
    setNow(t0);
    const hash = decodeURIComponent(window.location.hash.replace(/^#/, ''));
    const idx = ids.indexOf(hash);
    if (idx >= 0) dispatch({ type: 'goTo', index: idx });
    return () => {
      if (advanceRef.current !== null) window.clearTimeout(advanceRef.current);
    };
  }, [ids]);

  // 200ms 마다 남은 시간 갱신
  useEffect(() => {
    if (startedAt === null || status === 'done') return;
    const tick = () => setNow(Date.now());
    tick();
    const handle = window.setInterval(tick, 200);
    return () => window.clearInterval(handle);
  }, [startedAt, status]);

  const submit = useCallback(
    (timedOut: boolean) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      if (advanceRef.current !== null) window.clearTimeout(advanceRef.current);
      const t0 = startedAtRef.current ?? Date.now();
      const nowMs = Date.now();
      const answers = toAnswerMap(omrRef.current);
      const nick = (nicknameRef.current || '수험생').trim().slice(0, 12) || '수험생';
      const graded = gradeExam(edition, answers);
      saveResult({
        v: 1,
        editionSlug: edition.slug,
        editionId: edition.editionId,
        weekStart: edition.weekStart,
        answers,
        submittedAt: new Date(nowMs).toISOString(),
        elapsedSec: elapsedSeconds(t0, nowMs, EXAM_DURATION_MS),
        timedOut,
        nickname: nick,
        examNo: examNoRef.current || '0000',
        correctCount: graded.correctCount,
        totalQuestions: graded.totalQuestions,
        score: graded.score,
        gradeRank: graded.grade.rank,
        gradeTitle: graded.grade.title,
      });
      setStatus('done');
      router.push(`/result/?w=${edition.slug}`);
    },
    [edition, router],
  );

  // 시간 종료 → 자동 제출
  useEffect(() => {
    if (startedAt === null || now === null || status === 'done') return;
    if (isTimeUp(startedAt, now, EXAM_DURATION_MS)) submit(true);
  }, [now, startedAt, status, submit]);

  const clearAdvance = () => {
    if (advanceRef.current !== null) {
      window.clearTimeout(advanceRef.current);
      advanceRef.current = null;
    }
  };

  const handleSelect = useCallback(
    (questionId: string, optionId: string) => {
      if (submittedRef.current) return;
      const prev = omrRef.current;
      const wasAnswered = prev.answers[questionId] != null;
      const isCurrent = currentQuestionId(prev) === questionId;
      clearAdvance();
      dispatch({ type: 'select', questionId, optionId });
      if (!wasAnswered && isCurrent) {
        const idx = prev.questionIds.indexOf(questionId);
        if (idx >= 0 && idx < prev.questionIds.length - 1) {
          advanceRef.current = window.setTimeout(() => {
            advanceRef.current = null;
            dispatch({ type: 'goTo', index: idx + 1 });
          }, 380);
        }
      }
    },
    [],
  );

  const handleClear = useCallback((questionId: string) => {
    clearAdvance();
    dispatch({ type: 'clear', questionId });
  }, []);

  const handleGoTo = useCallback((index: number) => {
    clearAdvance();
    dispatch({ type: 'goTo', index });
  }, []);

  const requestSubmit = useCallback(() => {
    if (submittedRef.current) return;
    if (isComplete(omrRef.current)) submit(false);
    else setConfirmOpen(true);
  }, [submit]);

  // 키보드: 1~4 마킹, ←/→ 이동, Enter 제출
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (confirmOpen) return;
      if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
        const qid = currentQuestionId(omrRef.current);
        if (qid) handleSelect(qid, e.key);
      } else if (e.key === 'ArrowRight') {
        handleGoTo(Math.min(ids.length - 1, omrRef.current.currentIndex + 1));
      } else if (e.key === 'ArrowLeft') {
        handleGoTo(Math.max(0, omrRef.current.currentIndex - 1));
      } else if (e.key === 'Enter') {
        requestSubmit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmOpen, handleGoTo, handleSelect, ids.length, requestSubmit]);

  const remaining = startedAt !== null && now !== null ? remainingMs(startedAt, now, EXAM_DURATION_MS) : EXAM_DURATION_MS;
  const ratio = startedAt !== null && now !== null ? remainingRatio(startedAt, now, EXAM_DURATION_MS) : 1;
  const hurry = isHurry(remaining);
  const currentIndex = omr.currentIndex;
  const question = edition.questions[currentIndex];
  const selected = omr.answers[question.id] ?? null;
  const answered = answeredCount(omr);
  const unanswered = edition.questions.length - answered;

  return (
    <div className="exam-page">
      <div className="exam-topbar">
        <div className="container exam-topbar-inner">
          <div className="exam-id">
            <span className="exam-id-edition">제 {edition.editionId}회</span>
            <span className="exam-id-title">AI 추천 모의고사</span>
            <span className="exam-id-meta">5문항 · 90초 · 4지선다</span>
          </div>
          <div className={`exam-timer ${hurry ? 'is-hurry' : ''}`} role="timer" aria-label={`남은 시간 ${formatClock(remaining)}`}>
            <span className="timer-label">남은 시간</span>
            <strong className="timer-clock">{formatClock(remaining)}</strong>
            <div className="timer-bar" aria-hidden="true">
              <span style={{ width: `${Math.round(ratio * 1000) / 10}%` }} />
            </div>
          </div>
          <button type="button" className="btn-ink btn-submit" onClick={requestSubmit} disabled={status === 'done'}>
            답안 제출
          </button>
        </div>
      </div>

      <div className="container exam-layout">
        <section className="exam-paper paper" aria-label="문제지">
          <div className="paper-head">
            <span className="paper-head-title">문제지</span>
            <span className="paper-head-meta">
              제 {edition.editionId}회 · AI 추천 영역 · 각 {question.points}점
            </span>
            <span className="paper-head-page">
              {currentIndex + 1} / {edition.questions.length}
            </span>
          </div>
          <div className="paper-rule" aria-hidden="true" />

          <article className="question-block" key={question.id}>
            <div className="question-meta">
              <span className="qnum" aria-hidden="true">
                {question.number}
              </span>
              <span className="qcat">{question.categoryName}</span>
              <span className="qpoints">[{question.points}점]</span>
            </div>
            {question.questionText && <p className="qtext-quote">“{question.questionText}”</p>}
            <h1 className="qprompt">{question.prompt}</h1>

            <div className="options" role="radiogroup" aria-label={`${question.number}번 문항 보기`}>
              {question.options.map((o) => {
                const isPicked = selected === o.id;
                return (
                  <button
                    key={o.id}
                    type="button"
                    role="radio"
                    aria-checked={isPicked}
                    className={`option ${isPicked ? 'is-selected' : ''}`}
                    onClick={() => handleSelect(question.id, o.id)}
                  >
                    <span className="option-num" aria-hidden="true">
                      {CIRCLED[o.id]}
                    </span>
                    <span className="option-brand">{o.brand}</span>
                    <span className="option-mark" aria-hidden="true">
                      {isPicked ? '● 마킹됨' : ''}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="question-foot">
              <button type="button" className="text-btn" onClick={() => handleClear(question.id)} disabled={!selected}>
                이 문항 지우기
              </button>
              <span className="question-source">
                측정 주 {edition.weekStart} 에디션 · {edition.methodologyVersion} · <SourceBadge linkTo={null} />
              </span>
            </div>
          </article>

          <div className="paper-nav">
            <button
              type="button"
              className="btn-paper"
              onClick={() => handleGoTo(Math.max(0, currentIndex - 1))}
              disabled={currentIndex === 0}
            >
              ← 이전 문항
            </button>
            <div className="qnumbers" role="group" aria-label="문항 번호">
              {edition.questions.map((q, idx) => (
                <button
                  key={q.id}
                  type="button"
                  className={`qchip ${idx === currentIndex ? 'is-current' : ''} ${omr.answers[q.id] ? 'is-answered' : ''}`}
                  onClick={() => handleGoTo(idx)}
                  aria-label={`${q.number}번 문항${omr.answers[q.id] ? ' (마킹됨)' : ''}`}
                  aria-current={idx === currentIndex ? 'true' : undefined}
                >
                  {q.number}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn-paper"
              onClick={() => handleGoTo(Math.min(edition.questions.length - 1, currentIndex + 1))}
              disabled={currentIndex === edition.questions.length - 1}
            >
              다음 문항 →
            </button>
          </div>
        </section>

        <aside className={`exam-omr-wrap ${omrOpen ? '' : 'is-collapsed'}`} aria-label="OMR 답안지 영역">
          <button
            type="button"
            className="omr-toggle"
            onClick={() => setOmrOpen((v) => !v)}
            aria-expanded={omrOpen}
            aria-controls="omr-sheet"
          >
            {omrOpen ? '답안지 접기 ▾' : `답안지 펼치기 ▴ (${answered}/${edition.questions.length} 마킹)`}
          </button>
          <div id="omr-sheet">
            <OmrSheet
              questions={edition.questions.map((q) => ({ id: q.id, number: q.number }))}
              answers={omr.answers}
              currentIndex={currentIndex}
              onSelect={handleSelect}
              onGoTo={handleGoTo}
              examNo={examNo}
              nickname={nickname}
              onNicknameChange={(v) => setNickname(v.slice(0, 12))}
              disabled={status === 'done'}
            />
          </div>
        </aside>
      </div>

      <div className="container exam-foot">
        <span>
          <SourceBadge /> · 품질/판매 순위가 아닌 AI 추천 빈도 기준 ·{' '}
          <Link href="/archive/">지난 주차 아카이브</Link>
        </span>
      </div>

      {confirmOpen && (
        <div className="modal-backdrop" role="presentation" onClick={() => setConfirmOpen(false)}>
          <div
            className="modal paper"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="modal-kicker">제출 확인</p>
            <h2 id="confirm-title" className="modal-title">
              답안을 제출할까요?
            </h2>
            <p className="modal-body">
              아직 <strong>{unanswered}문항</strong>이 비어 있습니다. 빈칸은 오답으로 채점됩니다.
            </p>
            <div className="modal-actions">
              <button type="button" className="btn-paper" onClick={() => setConfirmOpen(false)}>
                계속 풀기
              </button>
              <button
                type="button"
                className="btn-red"
                onClick={() => {
                  setConfirmOpen(false);
                  submit(false);
                }}
              >
                그대로 제출
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
