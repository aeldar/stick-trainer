// Run history and best-score logic, kept free of the DOM so it can be tested.
export const MAX_RUNS = 60;

// Entries saved before the mouse option existed have no `src`; they were all stick runs.
export const srcOf = entry => entry.src ?? 'stick';
export const scoresFor = (entries, src) => entries.filter(e => srcOf(e) === src).map(e => e.score);

// dir: -1 when lower is better (times), 1 when higher is better (percent).
export const bestOf = (scores, dir) => scores.length ? (dir < 0 ? Math.min(...scores) : Math.max(...scores)) : null;

// Returns a new history so callers never share mutable arrays. prevBest is read before the new run is added.
export const recordRun = (history, id, entry, dir) => {
  const all = history[id] ?? [];
  const prevBest = bestOf(scoresFor(all, entry.src), dir);
  return { history: { ...history, [id]: [...all, entry].slice(-MAX_RUNS) }, prevBest };
};

// a and b are { name, best }. Says who leads and by how much, or '' if one side has no runs.
export const compareBests = (a, b, dir) => {
  if (a.best === null || b.best === null) return '';
  const lead = (dir < 0 ? a.best <= b.best : a.best >= b.best) ? a : b, other = lead === a ? b : a;
  const pct = Math.abs(a.best - b.best) / Math.max(Math.abs(other.best), 1e-9) * 100;
  return pct < 0.5 ? 'tied' : `${lead.name} ahead ${pct.toFixed(0)}%`;
};
