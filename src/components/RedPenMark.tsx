'use client';

/**
 * 빨간 펜 채점 표시.
 *  - variant="circle": 정답 O (손으로 그린 듯 살짝 기울어진 동그라미, 한 번에 그어지듯 애니메이션)
 *  - variant="slash": 오답 빗금 (두 줄 빗금)
 *  - variant="dot": 채점 전 검은 점
 */
export default function RedPenMark({
  variant,
  size = 44,
  delayMs = 0,
  animate = true,
  label,
}: {
  variant: 'circle' | 'slash' | 'dot';
  size?: number;
  delayMs?: number;
  animate?: boolean;
  label?: string;
}) {
  const style = { width: size, height: size, animationDelay: `${delayMs}ms` } as React.CSSProperties;
  if (variant === 'dot') {
    return (
      <span className="redpen redpen--dot" style={{ width: size, height: size }} aria-hidden="true">
        <svg viewBox="0 0 44 44" role="presentation">
          <circle cx="22" cy="22" r="4.5" fill="currentColor" />
        </svg>
      </span>
    );
  }
  if (variant === 'circle') {
    return (
      <span
        className={`redpen redpen--circle ${animate ? 'redpen--animate' : ''}`}
        style={style}
        role={label ? 'img' : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
      >
        <svg viewBox="0 0 44 44" role="presentation">
          {/* 손으로 그린 동그라미: 12시 방향에서 시작해 시계 방향, 끝이 살짝 겹친다 */}
          <path
            className="redpen-stroke"
            d="M25.5 5.6 C14.8 3.9 5.6 11.4 5.2 21.8 C4.8 32.6 13.4 39.4 23.4 39.1 C33.8 38.8 40.1 30.6 38.7 21.6 C37.5 13.6 31.4 8.2 23.2 7.6"
            pathLength={1}
            fill="none"
            stroke="currentColor"
            strokeWidth="3.1"
            strokeLinecap="round"
          />
        </svg>
      </span>
    );
  }
  return (
    <span
      className={`redpen redpen--slash ${animate ? 'redpen--animate' : ''}`}
      style={style}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <svg viewBox="0 0 44 44" role="presentation">
        <path className="redpen-stroke redpen-stroke--a" d="M9.5 8.2 C16.4 16.4 28.6 29.2 35.2 36.6" pathLength={1} fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
        <path className="redpen-stroke redpen-stroke--b" d="M28.4 7.2 C22.4 14.8 13.6 27.8 8.8 36.2" pathLength={1} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </span>
  );
}
