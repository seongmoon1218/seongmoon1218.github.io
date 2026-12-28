'use client';

export const CIRCLED: Record<string, string> = { '1': '①', '2': '②', '3': '③', '4': '④' };
const OPTION_IDS = ['1', '2', '3', '4'];

export interface OmrSheetProps {
  questions: { id: string; number: number }[];
  answers: Record<string, string | null>;
  currentIndex: number;
  onSelect: (questionId: string, optionId: string) => void;
  onGoTo: (index: number) => void;
  examNo: string;
  nickname: string;
  onNicknameChange: (value: string) => void;
  disabled?: boolean;
  /** compact = 모바일 하단 시트 (헤더·안내문을 줄임) */
  compact?: boolean;
}

/** 한국 시험 OMR 답안지 — 컴퓨터용 사인펜으로 ○를 검게 칠하는 마킹 UI */
export default function OmrSheet({
  questions,
  answers,
  currentIndex,
  onSelect,
  onGoTo,
  examNo,
  nickname,
  onNicknameChange,
  disabled = false,
  compact = false,
}: OmrSheetProps) {
  const marked = questions.reduce((n, q) => (answers[q.id] ? n + 1 : n), 0);

  return (
    <div className={`omr paper ${compact ? 'omr--compact' : ''}`}>
      <div className="omr-head">
        <div className="omr-head-title">
          <span className="omr-title">답안지</span>
          <span className="omr-sub">OMR · AI 추천 모의고사</span>
        </div>
        <span className="omr-count" aria-live="polite">
          마킹 <strong>{marked}</strong> / {questions.length}
        </span>
      </div>

      {!compact && (
        <>
          <div className="omr-fields">
            <label className="omr-field omr-field--name">
              <span className="omr-field-label">성명</span>
              <input
                type="text"
                value={nickname}
                onChange={(e) => onNicknameChange(e.target.value)}
                placeholder="수험생"
                maxLength={12}
                aria-label="성명 (닉네임, 선택 — 성적표에 표시됩니다)"
                disabled={disabled}
                autoComplete="off"
                spellCheck={false}
              />
            </label>
            <div className="omr-field omr-field--no">
              <span className="omr-field-label">응시번호</span>
              <span className="omr-no" aria-label={`응시번호 ${examNo || '발급 중'}`}>
                {(examNo || '----').padStart(4, '0').split('').join(' ')}
              </span>
            </div>
          </div>
          <p className="omr-warning">
            ※ 컴퓨터용 사인펜으로만 표기하십시오. 답을 고칠 때는 반드시 지우개로 지우고 다시 마킹하십시오.
          </p>
        </>
      )}

      <div className="omr-grid" role="group" aria-label="OMR 답안지">
        <div className="omr-row omr-row--head" aria-hidden="true">
          <span className="omr-qno">문항</span>
          {OPTION_IDS.map((n) => (
            <span key={n} className="omr-bubble-head">
              {CIRCLED[n]}
            </span>
          ))}
        </div>
        {questions.map((q, idx) => {
          const picked = answers[q.id] ?? null;
          return (
            <div
              key={q.id}
              className={`omr-row ${idx === currentIndex ? 'is-current' : ''} ${picked ? 'is-answered' : ''}`}
            >
              <button
                type="button"
                className="omr-qno omr-qno--btn"
                onClick={() => onGoTo(idx)}
                aria-label={`${q.number}번 문항으로 이동${picked ? ` (${CIRCLED[picked]} 마킹됨)` : ''}`}
                aria-current={idx === currentIndex ? 'true' : undefined}
              >
                {q.number}
              </button>
              {OPTION_IDS.map((opt) => {
                const filled = picked === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    className={`omr-oval ${filled ? 'is-filled' : ''}`}
                    onClick={() => onSelect(q.id, opt)}
                    disabled={disabled}
                    aria-label={`${q.number}번 문항 ${CIRCLED[opt]} ${opt}번 보기 ${filled ? '마킹 해제' : '마킹'}`}
                    aria-pressed={filled}
                  >
                    <span className="omr-oval-inner" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      {!compact && (
        <p className="omr-hint">
          답을 고치려면 그 문항의 다른 ○를 누르거나 문제지에서 다시 고르세요. 문항 번호를 누르면 그 문항으로 이동합니다.
        </p>
      )}
    </div>
  );
}
