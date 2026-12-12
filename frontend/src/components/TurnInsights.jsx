import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { AGENTS, SPECIALISTS } from '../specialists';
import { parseOutput } from '../services/insights';
import ScoreBars from './ScoreBars';

const readable = (value) => {
  const text = value?.replace(/_/g, ' ') ?? '';
  return text.charAt(0).toUpperCase() + text.slice(1);
};

function Section({ title, children }) {
  return (
    <section className="mt-6 first:mt-0">
      <h4 className="mb-2 text-lg">{title}</h4>
      {children}
    </section>
  );
}

function AnalyzerDetail({ data }) {
  const strength = data.argument_strength;
  const fallacies = data.fallacies_detected ?? [];
  const assumptions = data.implicit_assumptions ?? [];
  return (
    <>
      {strength && (
        <Section title={`Argument strength: ${strength.overall_score} out of 10`}>
          <ScoreBars strength={strength} />
          {strength.breakdown && <p className="mt-3">{strength.breakdown}</p>}
        </Section>
      )}
      {fallacies.length > 0 && (
        <Section title="Fallacies">
          <ul className="grid gap-3">
            {fallacies.map((f, i) => (
              <li key={i}>
                <strong>{readable(f.type)}.</strong> {f.explanation}
              </li>
            ))}
          </ul>
        </Section>
      )}
      {assumptions.length > 0 && (
        <Section title="What you are assuming">
          <ul className="list-disc pl-5">
            {assumptions.slice(0, 3).map((a, i) => (
              <li key={i}>{a.assumption || String(a)}</li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}

const VERDICTS = {
  strong_support: 'The evidence mostly supports you',
  mixed: 'The evidence is mixed',
  strong_opposition: 'The evidence is mostly against you',
};

function SourceList({ items }) {
  return (
    <ul className="grid gap-3">
      {items.slice(0, 3).map((item, i) => (
        <li key={i}>
          {/^https?:\/\//.test(item.url || '') ? (
            <a className="link font-bold" href={item.url} target="_blank" rel="noreferrer">
              {item.source_name}
            </a>
          ) : (
            <strong>{item.source_name}</strong>
          )}
          {item.key_finding && <p>{item.key_finding}</p>}
        </li>
      ))}
    </ul>
  );
}

function ResearcherDetail({ data }) {
  const supporting = data.supporting_evidence ?? [];
  const opposing = data.opposing_evidence ?? [];
  const count = data.total_sources_found ?? 0;
  const strongest = data.strongest_source?.title || data.strongest_source?.source_name;
  return (
    <>
      <p>
        <strong>{VERDICTS[data.overall_evidence_strength] ?? 'Evidence found'}</strong>, from{' '}
        {count} {count === 1 ? 'source' : 'sources'}.
        {strongest && <> The most credible is {strongest}.</>}
      </p>
      {supporting.length > 0 && (
        <Section title="For you">
          <SourceList items={supporting} />
        </Section>
      )}
      {opposing.length > 0 && (
        <Section title="Against you">
          <SourceList items={opposing} />
        </Section>
      )}
    </>
  );
}

function SocraticDetail({ data }) {
  return (
    <ul className="grid gap-3">
      {(data.questions ?? []).map((q, i) => (
        <li key={i} className="text-lg">
          {q.question_text || String(q)}
        </li>
      ))}
    </ul>
  );
}

function AdvocateDetail({ data }) {
  const position = data.opposing_position;
  return (
    <>
      {position && (
        <Section title="The other side">
          <p>{position.statement || String(position)}</p>
        </Section>
      )}
      {data.counter_arguments?.length > 0 && (
        <Section title="Their arguments">
          <ul className="grid gap-3">
            {data.counter_arguments.slice(0, 3).map((arg, i) => (
              <li key={i}>
                <strong>{readable(arg.type)}.</strong> {arg.argument}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}

const DETAILS = {
  analyzer: AnalyzerDetail,
  researcher: ResearcherDetail,
  socratic_questioner: SocraticDetail,
  devils_advocate: AdvocateDetail,
};

/** What each specialist found on one turn. One opens at a time. */
export default function TurnInsights({ insights }) {
  const [open, setOpen] = useState(null);
  const id = useId();
  const reports = AGENTS.map((agent) => [agent, parseOutput(insights[agent])]).filter(
    ([, data]) => data
  );
  if (reports.length === 0) return null;

  const openData = reports.find(([agent]) => agent === open)?.[1];
  const Detail = DETAILS[open];

  return (
    <div className="mt-5">
      <div className="flex flex-wrap gap-2">
        {reports.map(([agent]) => {
          const isOpen = open === agent;
          return (
            <button
              key={agent}
              type="button"
              aria-expanded={isOpen}
              aria-controls={id}
              onClick={() => setOpen(isOpen ? null : agent)}
              className={`inline-flex min-h-10 items-center gap-2 rounded-md px-3 text-base font-bold ${
                isOpen ? 'bg-ink text-chalk' : 'bg-chalk-2 hover:bg-chalk-line'
              }`}
            >
              <span
                className="h-3.5 w-3.5 rounded-[3px]"
                style={{ backgroundColor: SPECIALISTS[agent].color }}
                aria-hidden="true"
              />
              {SPECIALISTS[agent].name}
              <ChevronDown
                size={17}
                aria-hidden="true"
                className={`transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
              />
            </button>
          );
        })}
      </div>
      <div id={id}>
        {openData && (
          <div
            className="mt-4 max-w-[68ch] border-l-[6px] py-1 pl-5"
            style={{ borderColor: SPECIALISTS[open].color }}
          >
            <Detail data={openData} />
          </div>
        )}
      </div>
    </div>
  );
}
