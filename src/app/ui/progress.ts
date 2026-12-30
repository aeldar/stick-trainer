// Progress card: per drill, best and last score for stick and mouse, a sparkline, and who is ahead.
import { html, render } from 'lit-html';
import { DRILLS, ORDER } from '../drills/index.ts';
import { bestOf, compareBests, scoresFor } from '../history.ts';
import type { Colors } from '../render/canvas.ts';
import type { Direction, InputKind, RunHistory } from '../types.ts';
import styles from './progress.module.css';

const SOURCES: readonly [InputKind, string][] = [
  ['stick', 'Stick'],
  ['mouse', 'Mouse'],
];

// Line of recent scores: amber dot is the latest, teal dot is the best.
const spark = (vals: readonly number[], dir: Direction, C: Colors) => {
  if (vals.length < 2) return html`<svg viewBox="0 0 100 26" aria-hidden="true"></svg>`;
  const lo = Math.min(...vals),
    hi = Math.max(...vals),
    span = hi - lo || 1;
  const pts = vals.map((v, i) => [
    (i / (vals.length - 1)) * 98 + 1,
    24 - ((v - lo) / span) * 22 - 1,
  ]);
  const best = pts[vals.indexOf(dir < 0 ? lo : hi)],
    [lx, ly] = pts.at(-1)!;
  return html`<svg viewBox="0 0 100 26" aria-hidden="true">
    <polyline
      fill="none"
      stroke=${C.mute}
      stroke-width="1.5"
      points=${pts.map((q) => q.join(',')).join(' ')}
    />
    <circle cx=${lx} cy=${ly} r="3" fill=${C.amber} />
    <circle cx=${best[0]} cy=${best[1]} r="2.5" fill=${C.teal} />
  </svg>`;
};

export const progressView = (history: RunHistory, C: Colors) =>
  ORDER.map((id) => {
    const d = DRILLS[id],
      all = history[id] ?? [];
    const per = SOURCES.map(([src, name]) => {
      const v = scoresFor(all, src).slice(-20);
      return { name, v, best: bestOf(v, d.dir) };
    });
    const rows = per.map((r) => {
      const scores =
        r.best === null ? 'no runs yet' : `best ${d.fmt(r.best)} · last ${d.fmt(r.v.at(-1)!)}`;
      return html`<div class=${styles.run}>
        <span>${r.name}</span><small>${scores}</small>${spark(r.v, d.dir, C)}
      </div>`;
    });
    return html`<div>
      <div class=${styles.head}>
        <b>${d.label}</b><em>${compareBests(per[0], per[1], d.dir)}</em>
      </div>
      ${rows}
    </div>`;
  });

export const renderProgress = (el: Element, history: RunHistory, C: Colors) => {
  el.classList.add(styles.list);
  // render() wants an HTMLElement; the public signature keeps the wider Element.
  render(progressView(history, C), el as HTMLElement);
};
