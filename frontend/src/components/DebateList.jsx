import { Link } from 'react-router-dom';

const formatDate = (value) => {
  const date = new Date(value);
  if (!value || isNaN(date.getTime())) return '';
  const days = Math.floor((Date.now() - date) / 86400000);
  if (days < 1) return 'Today';
  if (days < 2) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
  });
};

/** Past and open debates, newest first. The whole row opens the debate. */
export default function DebateList({ debates, onOpen }) {
  return (
    <ul className="divide-y divide-chalk-line">
      {debates.map((d) => {
        // Only finished debates have a saved turn count.
        const turns = d.total_turns;
        const details = [
          formatDate(d.started_at),
          turns != null && `${turns} ${turns === 1 ? 'turn' : 'turns'}`,
          `${d.difficulty || 'standard'} difficulty`,
        ].filter(Boolean);
        return (
          <li key={d.session_id}>
            <Link
              to={`/debate/${d.session_id}`}
              state={{ topic: d.topic, difficulty: d.difficulty, isResume: true }}
              onClick={onOpen}
              className="group -mx-3 flex items-center gap-4 rounded-md px-3 py-4 hover:bg-chalk-2"
            >
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-lg font-bold leading-snug group-hover:underline">
                  {d.topic}
                </span>
                <span className="mt-1 block text-base text-ink-soft">{details.join(', ')}</span>
              </span>
              {!d.ended_at ? (
                <span className="shrink-0 rounded-[4px] bg-butter px-2 py-0.5 text-base font-bold">
                  Still open
                </span>
              ) : d.avg_argument_strength != null ? (
                <span className="shrink-0 font-display text-2xl font-extrabold tabular-nums">
                  {d.avg_argument_strength.toFixed(1)}
                  <span className="sr-only"> out of 10</span>
                </span>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
