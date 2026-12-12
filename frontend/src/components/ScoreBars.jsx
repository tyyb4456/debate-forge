import { SCORE_PARTS } from '../specialists';

/** Logic, evidence, clarity and nuance for one turn, each out of ten. */
export default function ScoreBars({ strength }) {
  const rows = SCORE_PARTS.filter(([key]) => Number.isFinite(strength?.[key]));
  if (rows.length === 0) return null;
  return (
    <dl className="grid gap-2.5">
      {rows.map(([key, label]) => {
        const value = strength[key];
        return (
          <div key={key} className="grid grid-cols-[5.5rem_1fr_2.25rem] items-center gap-3">
            <dt>{label}</dt>
            <dd className="contents">
              <span className="h-4 rounded-[3px] bg-ink/10" aria-hidden="true">
                <span
                  className={`block h-full rounded-[3px] ${value < 5 ? 'bg-brick' : 'bg-ink'}`}
                  style={{ width: `${Math.min(Math.max(value, 0), 10) * 10}%` }}
                />
              </span>
              <span className="text-right font-bold tabular-nums">{value.toFixed(1)}</span>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
