import { Link } from 'react-router-dom';

/** Three stacked blocks, the middle one knocked out of line. */
export default function Logo({ markOnly = false }) {
  return (
    <Link
      to="/"
      className="inline-flex items-center gap-2.5 font-display text-xl font-extrabold"
      aria-label="DebateAI home"
    >
      <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" aria-hidden="true">
        <rect x="6" y="3" width="20" height="8" rx="1.5" fill="#f6c63c" />
        <rect x="10" y="12" width="20" height="8" rx="1.5" fill="#f3a0bd" />
        <rect x="6" y="21" width="20" height="8" rx="1.5" fill="#86bdf0" />
      </svg>
      {!markOnly && <span>DebateAI</span>}
    </Link>
  );
}
