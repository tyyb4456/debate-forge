import { Link } from 'react-router-dom';
import { SCORE_PARTS } from '../specialists';
import { parseOutput, scoreOf } from '../services/insights';
import ScoreBars from './ScoreBars';
import Dialog from './Dialog';

const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;

/** Average, best turn and weakest part, worked out from the scored turns. */
function summarise(replies) {
  const scored = replies
    .map((m, i) => ({
      turn: i + 1,
      score: scoreOf(m.insights),
      parts: parseOutput(m.insights?.analyzer)?.argument_strength,
    }))
    .filter((t) => t.score !== null);
  if (scored.length === 0) return null;

  const parts = {};
  for (const [key] of SCORE_PARTS) {
    const values = scored.map((t) => t.parts[key]).filter(Number.isFinite);
    if (values.length > 0) parts[key] = mean(values);
  }
  const ranked = SCORE_PARTS.filter(([key]) => key in parts).sort(
    ([a], [b]) => parts[a] - parts[b]
  );
  return {
    average: mean(scored.map((t) => t.score)),
    best: scored.reduce((a, b) => (b.score > a.score ? b : a)),
    count: scored.length,
    parts,
    weakest: ranked.length > 1 ? ranked[0][1].toLowerCase() : null,
  };
}

function FeedbackList({ title, children }) {
  return (
    <section className="mt-7">
      <h3 className="text-xl">{title}</h3>
      <ul className="mt-2 grid list-disc gap-1.5 pl-5">{children}</ul>
    </section>
  );
}

/** How a finished debate went. `growth` is the backend's own feedback, if any. */
export default function DebateResult({ isOpen, onClose, replies, growth }) {
  const result = isOpen ? summarise(replies) : null;
  const wentWell = growth?.what_went_well ?? [];
  const toImprove = growth?.areas_for_improvement ?? [];

  return (
    <Dialog isOpen={isOpen} onClose={onClose} labelledBy="result-title" maxWidth="36rem">
      <h2 id="result-title" className="text-3xl sm:text-4xl">
        {result
          ? `Your argument averaged ${result.average.toFixed(1)} out of 10`
          : 'Debate finished'}
      </h2>
      {result ? (
        <>
          <p className="mt-4 text-lg text-ink-soft">
            {result.count > 1 &&
              `Turn ${result.best.turn} was your strongest, at ${result.best.score.toFixed(1)}. `}
            {result.weakest && `Work on ${result.weakest} next: it was your lowest part.`}
          </p>
          <div className="mt-6">
            <ScoreBars strength={result.parts} />
          </div>
        </>
      ) : (
        <p className="mt-4 text-lg text-ink-soft">
          None of your turns was scored, so there is no average for this one.
        </p>
      )}
      {wentWell.length > 0 && (
        <FeedbackList title="What held up">
          {wentWell.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </FeedbackList>
      )}
      {toImprove.length > 0 && (
        <FeedbackList title="What to work on">
          {toImprove.map((a, i) => (
            <li key={i}>
              {a.area && <strong>{a.area}. </strong>}
              {a.suggestion || a.issue || (typeof a === 'string' ? a : '')}
            </li>
          ))}
        </FeedbackList>
      )}
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Link to="/" className="btn">
          Start another debate
        </Link>
        <button type="button" className="link" onClick={onClose}>
          Read it back
        </button>
      </div>
    </Dialog>
  );
}
