import { formatScore, type EditionData } from './genrank-api';
import type { ExamResult } from './grading';

export const RESULT_CARD_WIDTH = 1080;
export const RESULT_CARD_HEIGHT = 1350;

const INK = '#1c1b17';
const INK_SOFT = '#4a463a';
const INK_FAINT = '#7c7562';
const RED = '#c1262c';
const RULE = '#c8bea4';
const PAPER = '#fbf7ec';
const SERIF = '"Nanum Myeongjo", "Noto Serif CJK KR", serif';
const SANS = '"Nanum Gothic", "Noto Sans CJK KR", sans-serif';
const HAND = '"Nanum Pen Script", "Nanum Myeongjo", cursive';

export interface ResultCardInput {
  edition: EditionData;
  result: ExamResult;
  nickname: string;
  examNo: string;
  elapsedSec: number;
  timedOut: boolean;
  /** 공유 링크로 채점한 경우 (시험 시간·응시번호 없음) */
  isShared?: boolean;
}

interface TextOpts {
  font: string;
  fill?: string;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  letterSpacing?: number;
}

function drawText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, opts: TextOpts): void {
  ctx.save();
  ctx.font = opts.font;
  ctx.fillStyle = opts.fill ?? INK;
  ctx.textAlign = opts.align ?? 'left';
  ctx.textBaseline = opts.baseline ?? 'alphabetic';
  const ctxWithSpacing = ctx as unknown as { letterSpacing?: string };
  if (opts.letterSpacing !== undefined && ctxWithSpacing.letterSpacing !== undefined) {
    ctxWithSpacing.letterSpacing = `${opts.letterSpacing}px`;
  }
  ctx.fillText(text, x, y);
  ctx.restore();
}

function line(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string, width: number): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width <= maxWidth || !cur) {
      cur = next;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/** 손으로 그린 빨간 동그라미 (정답 O) */
function drawHandCircle(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number): void {
  ctx.save();
  ctx.strokeStyle = RED;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, -0.14, Math.PI * 0.44, Math.PI * 0.44 + Math.PI * 2.08);
  ctx.stroke();
  ctx.restore();
}

/** 빨간 빗금 (오답) — 두 줄 */
function drawSlash(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.save();
  ctx.strokeStyle = RED;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 28, cy - 40);
  ctx.lineTo(cx + 30, cy + 40);
  ctx.stroke();
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx + 26, cy - 42);
  ctx.lineTo(cx - 30, cy + 38);
  ctx.stroke();
  ctx.restore();
}

export function drawResultCard(ctx: CanvasRenderingContext2D, input: ResultCardInput): void {
  const { edition, result, nickname, examNo, elapsedSec, timedOut, isShared } = input;
  const W = RESULT_CARD_WIDTH;
  const H = RESULT_CARD_HEIGHT;

  // 종이 바탕
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(70, 58, 34, 0.05)';
  for (let i = 0; i < 1100; i++) {
    const x = (i * 197 + 13) % W;
    const y = (i * 331 + (i % 7) * 13) % H;
    ctx.fillRect(x, y, 2, 2);
  }

  // 이중 테두리 (시험지 느낌)
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.strokeRect(34, 34, W - 68, H - 68);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(50, 50, W - 100, H - 100);

  // 머리글
  drawText(ctx, 'AI 추천 모의고사', W / 2, 112, { font: `700 28px ${SANS}`, align: 'center', letterSpacing: 10 });
  drawText(ctx, '성 적 표', W / 2, 212, { font: `800 84px ${SERIF}`, align: 'center', letterSpacing: 16 });
  drawText(
    ctx,
    `제 ${edition.editionId}회 · ${edition.koreanWeekLabel} · 측정 주 ${edition.weekStart} 에디션 · ${edition.methodologyVersion}`,
    W / 2,
    258,
    { font: `400 24px ${SERIF}`, fill: INK_SOFT, align: 'center' },
  );
  line(ctx, 92, 286, W - 92, 286, INK, 3);
  line(ctx, 92, 293, W - 92, 293, INK, 1);

  // 응시 정보
  const fields: [string, string][] = [
    ['응시번호', isShared ? '—' : examNo || '—'],
    ['성명', nickname || '수험생'],
    ['시험 시간', isShared ? '공유 답안' : timedOut ? '시간 종료' : `${elapsedSec}초`],
    ['측정 주', edition.weekStart],
  ];
  fields.forEach(([label, value], i) => {
    const fx = 100 + i * 232;
    drawText(ctx, label, fx, 342, { font: `400 20px ${SANS}`, fill: INK_FAINT });
    drawText(ctx, value, fx, 384, { font: `700 30px ${SERIF}` });
  });
  line(ctx, 92, 414, W - 92, 414, RULE, 1.5);

  // 빨간 손글씨 점수
  drawText(ctx, `${result.correctCount} / ${result.totalQuestions}`, 92, 608, { font: `400 196px ${HAND}`, fill: RED });
  drawText(ctx, `${result.score}점 / ${result.maxScore}점`, 104, 664, { font: `700 40px ${SERIF}` });
  drawText(ctx, `${result.correctCount}문항 정답 · ${result.totalQuestions - result.correctCount}문항 오답`, 104, 708, {
    font: `400 24px ${SANS}`,
    fill: INK_SOFT,
  });

  // 등급 인장 (살짝 기울인 빨간 도장)
  ctx.save();
  ctx.translate(806, 528);
  ctx.rotate(-0.045);
  ctx.strokeStyle = RED;
  ctx.lineWidth = 4;
  ctx.strokeRect(-212, -98, 424, 196);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-200, -86, 400, 172);
  drawText(ctx, 'AI 눈치 등급', 0, -46, { font: `700 22px ${SANS}`, fill: RED, align: 'center', letterSpacing: 6 });
  drawText(ctx, `${result.grade.rank}등급`, 0, 18, { font: `800 62px ${SERIF}`, fill: RED, align: 'center' });
  drawText(ctx, result.grade.title, 0, 68, { font: `400 44px ${HAND}`, fill: RED, align: 'center' });
  ctx.restore();

  line(ctx, 92, 758, W - 92, 758, INK, 2);

  // 문항별 채점 (빨간 O / 빗금)
  const n = result.items.length;
  const slotW = (W - 184) / n;
  result.items.forEach((item, i) => {
    const cx = 92 + slotW * i + slotW / 2;
    drawText(ctx, `${item.number}번`, cx, 806, { font: `700 24px ${SANS}`, fill: INK_SOFT, align: 'center' });
    if (item.isCorrect) drawHandCircle(ctx, cx, 884, 38, 34);
    else drawSlash(ctx, cx, 884);
    const brand = item.correctOption.brand.length > 9 ? `${item.correctOption.brand.slice(0, 8)}…` : item.correctOption.brand;
    drawText(ctx, brand, cx, 962, { font: `700 22px ${SERIF}`, align: 'center' });
    const scoreLabel = item.correctOption.score !== null ? formatScore(item.correctOption.score) : '';
    if (scoreLabel) drawText(ctx, scoreLabel, cx, 992, { font: `400 18px ${SANS}`, fill: INK_FAINT, align: 'center' });
  });

  line(ctx, 92, 1020, W - 92, 1020, RULE, 1.5);

  // 한 줄 평
  ctx.font = `400 30px ${SERIF}`;
  const commentLines = wrapText(ctx, result.grade.comment, W - 200).slice(0, 2);
  commentLines.forEach((ln, i) => drawText(ctx, ln, W / 2, 1072 + i * 42, { font: `400 30px ${SERIF}`, align: 'center' }));

  // 꼬리말
  line(ctx, 92, 1150, W - 92, 1150, RULE, 1.5);
  drawText(ctx, '품질/판매 순위가 아닌 AI 추천 빈도 기준', W / 2, 1194, { font: `700 24px ${SANS}`, fill: INK_SOFT, align: 'center' });
  drawText(ctx, edition.source.attribution, W / 2, 1254, { font: `800 44px ${SERIF}`, align: 'center' });
  drawText(ctx, 'AI 추천 모의고사 · 매주 일요일 새 시험지', W / 2, 1288, { font: `400 19px ${SANS}`, fill: INK_FAINT, align: 'center' });
}

async function ensureFonts(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  const sample = '성적표 0123456789 AI 눈치';
  try {
    await Promise.all([
      document.fonts.load(`400 40px "Nanum Myeongjo"`, sample),
      document.fonts.load(`700 40px "Nanum Myeongjo"`, sample),
      document.fonts.load(`800 40px "Nanum Myeongjo"`, sample),
      document.fonts.load(`400 40px "Nanum Gothic"`, sample),
      document.fonts.load(`700 40px "Nanum Gothic"`, sample),
      document.fonts.load(`400 80px "Nanum Pen Script"`, sample),
    ]);
  } catch {
    /* 글꼴 로드가 실패해도 브라우저 기본 글꼴로 그린다 */
  }
}

/** 성적표 카드 PNG(1080×1350)를 만들어 Blob으로 돌려준다 */
export async function renderResultCardPng(input: ResultCardInput): Promise<Blob> {
  await ensureFonts();
  const canvas = document.createElement('canvas');
  canvas.width = RESULT_CARD_WIDTH;
  canvas.height = RESULT_CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas 2d 컨텍스트를 만들 수 없습니다');
  drawResultCard(ctx, input);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('PNG 변환에 실패했습니다'));
    }, 'image/png');
  });
}
