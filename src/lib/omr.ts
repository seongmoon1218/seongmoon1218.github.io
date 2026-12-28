/** OMR 답안지 state machine — 컴퓨터용 사인펜 마킹 UI의 순수 로직. */

export interface OmrState {
  questionIds: string[];
  answers: Record<string, string | null>;
  currentIndex: number;
}

export type OmrAction =
  | { type: 'select'; questionId: string; optionId: string }
  | { type: 'clear'; questionId: string }
  | { type: 'goTo'; index: number }
  | { type: 'next' }
  | { type: 'prev' };

export function createOmrState(questionIds: string[], initial?: Record<string, string | null | undefined>): OmrState {
  const answers: Record<string, string | null> = {};
  for (const id of questionIds) {
    const v = initial?.[id];
    answers[id] = typeof v === 'string' ? v : null;
  }
  return { questionIds: questionIds.slice(), answers, currentIndex: 0 };
}

function clampIndex(index: number, length: number): number {
  if (length <= 0) return 0;
  return Math.max(0, Math.min(length - 1, index));
}

export function omrReducer(state: OmrState, action: OmrAction): OmrState {
  switch (action.type) {
    case 'select': {
      if (!(action.questionId in state.answers)) return state;
      return {
        ...state,
        answers: { ...state.answers, [action.questionId]: action.optionId },
      };
    }
    case 'clear': {
      if (!(action.questionId in state.answers)) return state;
      if (state.answers[action.questionId] === null) return state;
      return {
        ...state,
        answers: { ...state.answers, [action.questionId]: null },
      };
    }
    case 'goTo': {
      const next = clampIndex(action.index, state.questionIds.length);
      if (next === state.currentIndex) return state;
      return { ...state, currentIndex: next };
    }
    case 'next': {
      const next = clampIndex(state.currentIndex + 1, state.questionIds.length);
      if (next === state.currentIndex) return state;
      return { ...state, currentIndex: next };
    }
    case 'prev': {
      const next = clampIndex(state.currentIndex - 1, state.questionIds.length);
      if (next === state.currentIndex) return state;
      return { ...state, currentIndex: next };
    }
    default:
      return state;
  }
}

export function currentQuestionId(state: OmrState): string | null {
  return state.questionIds[state.currentIndex] ?? null;
}

export function answeredCount(state: OmrState): number {
  return state.questionIds.reduce((n, id) => (state.answers[id] ? n + 1 : n), 0);
}

export function isComplete(state: OmrState): boolean {
  return state.questionIds.length > 0 && answeredCount(state) === state.questionIds.length;
}

/** First unanswered index at or after `fromIndex`; -1 when everything is answered. */
export function nextUnansweredIndex(state: OmrState, fromIndex = 0): number {
  for (let i = fromIndex; i < state.questionIds.length; i++) {
    if (!state.answers[state.questionIds[i]]) return i;
  }
  for (let i = 0; i < Math.min(fromIndex, state.questionIds.length); i++) {
    if (!state.answers[state.questionIds[i]]) return i;
  }
  return -1;
}

export function toAnswerMap(state: OmrState): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (const id of state.questionIds) out[id] = state.answers[id] ?? null;
  return out;
}

export function markedIds(state: OmrState, optionId: string): string[] {
  return state.questionIds.filter((id) => state.answers[id] === optionId);
}
