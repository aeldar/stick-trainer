// Practice card: input source chips, drill chips, drill description and the Start/Stop button.
import { html, render } from 'lit-html';
import { DRILLS, GROUPS } from '../drills/index.ts';
import { $ } from './dom.ts';
import type { DrillId, InputKind, Settings } from '../types.ts';
import styles from './practice.module.css';

// The two inputs a score is kept for, in the order both cards show them.
export const SOURCES: readonly [InputKind, string][] = [
  ['stick', 'Stick'],
  ['mouse', 'Mouse'],
];

export const inputView = (input: InputKind, onInput: (src: InputKind) => void) =>
  SOURCES.map(
    ([src, label]) =>
      html`<button
        class=${styles.chip}
        type="button"
        aria-pressed=${String(src === input)}
        @click=${() => onInput(src)}
      >
        ${label}
      </button>`,
  );

// One labelled grid per group; the heading carries the hint as a tooltip.
export const drillsView = (selected: DrillId, onDrill: (id: DrillId) => void) =>
  GROUPS.map(
    (g) =>
      html`<div class="mini" title=${g.hint}>${g.label}</div>
        <div class=${styles.drills} role="group" aria-label="${g.label} drills">
          ${g.ids.map(
            (id) =>
              html`<button
                class=${styles.chip}
                type="button"
                aria-pressed=${String(id === selected)}
                @click=${() => onDrill(id)}
              >
                ${DRILLS[id].label}
              </button>`,
          )}
        </div>`,
  );

interface Handlers {
  onDrill: (id: DrillId) => void;
  onInput: (src: InputKind) => void;
  onGo: () => void;
}

export const mountPractice = (
  state: { settings: Settings },
  { onDrill, onInput, onGo }: Handlers,
) => {
  const drillsBox = $('#drills'),
    inputBox = $('#inputSel'),
    go = $('#go');
  inputBox.classList.add(styles.seg);
  go.addEventListener('click', onGo);
  return {
    selectDrill(id: DrillId) {
      render(drillsView(id, onDrill), drillsBox);
      $('#desc').textContent = DRILLS[id].desc;
    },
    syncInput: () => render(inputView(state.settings.input, onInput), inputBox),
    setGo: (label: string) => {
      go.textContent = label;
    },
  };
};
