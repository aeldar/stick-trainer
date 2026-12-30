// Practice card: input source chips, drill chips, drill description and the Start/Stop button.
import { DRILLS, GROUPS } from '../drills/index.ts';
import { $ } from './dom.ts';
import type { DrillId, InputKind, Settings } from '../types.ts';
import styles from './practice.module.css';

const setPressed = (box: Element, match: (b: HTMLElement) => boolean) =>
  box
    .querySelectorAll<HTMLElement>('button')
    .forEach((b) => b.setAttribute('aria-pressed', String(match(b))));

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
  inputBox.innerHTML = [
    ['stick', 'Stick'],
    ['mouse', 'Mouse'],
  ]
    .map(
      ([src, label]) =>
        `<button class="${styles.chip}" type="button" data-src="${src}" aria-pressed="false">${label}</button>`,
    )
    .join('');
  // One labelled grid per group; the heading carries the hint as a tooltip.
  drillsBox.innerHTML = GROUPS.map(
    (g) =>
      `<div class="mini" title="${g.hint}">${g.label}</div><div class="${styles.drills}" role="group" aria-label="${g.label} drills">${g.ids
        .map(
          (id) =>
            `<button class="${styles.chip}" type="button" data-id="${id}" aria-pressed="false">${DRILLS[id].label}</button>`,
        )
        .join('')}</div>`,
  ).join('');
  // The data attributes come from the two lists above.
  drillsBox.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('button');
    if (b) onDrill(b.dataset.id as DrillId);
  });
  inputBox.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('button');
    if (b) onInput(b.dataset.src as InputKind);
  });
  go.addEventListener('click', onGo);
  return {
    selectDrill(id: DrillId) {
      setPressed(drillsBox, (b) => b.dataset.id === id);
      $('#desc').textContent = DRILLS[id].desc;
    },
    syncInput: () => setPressed(inputBox, (b) => b.dataset.src === state.settings.input),
    setGo: (label: string) => {
      go.textContent = label;
    },
  };
};
