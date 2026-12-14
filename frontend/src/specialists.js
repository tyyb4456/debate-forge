// The four specialists, in the order a case usually meets them.
// Keys match the agent names the backend streams.
export const SPECIALISTS = {
  analyzer: {
    name: 'Argument Analyzer',
    color: 'var(--color-lilac)',
  },
  researcher: {
    name: 'Evidence Researcher',
    color: 'var(--color-sky)',
  },
  socratic_questioner: {
    name: 'Socratic Questioner',
    color: 'var(--color-rose)',
  },
  devils_advocate: {
    name: "Devil's Advocate",
    color: 'var(--color-brick)',
    // Dark enough to carry white text.
    bubble: 'var(--color-brick-deep)',
  },
};

export const AGENTS = Object.keys(SPECIALISTS);

export const SCORE_PARTS = [
  ['logic_score', 'Logic'],
  ['evidence_score', 'Evidence'],
  ['clarity_score', 'Clarity'],
  ['nuance_score', 'Nuance'],
];
