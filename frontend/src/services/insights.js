/** Agent output arrives as an object when streamed and may be stored as JSON text. */
export function parseOutput(output) {
  if (typeof output !== 'string') return output ?? null;
  try {
    return JSON.parse(output);
  } catch {
    return null;
  }
}

/** Overall argument score (0-10) for a turn, or null when it was not scored. */
export function scoreOf(insights) {
  const score = parseOutput(insights?.analyzer)?.argument_strength?.overall_score;
  return Number.isFinite(score) ? score : null;
}
