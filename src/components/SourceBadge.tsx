import { GENRANK_ATTRIBUTION, GENRANK_SITE_URL } from '@/lib/genrank-api';

/**
 * Required attribution: the exact string "출처: GenRank.com".
 * Every page carries it (header / footer / result card).
 */
export default function SourceBadge({
  className = '',
  linkTo = GENRANK_SITE_URL,
}: {
  className?: string;
  linkTo?: string | null;
}) {
  const label = GENRANK_ATTRIBUTION;
  if (!linkTo) {
    return <span className={`source-badge ${className}`.trim()}>{label}</span>;
  }
  return (
    <a className={`source-badge ${className}`.trim()} href={linkTo} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  );
}
