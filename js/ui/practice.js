// Practice card: input source chips, drill chips, drill description and the Start/Stop button.
import { DRILLS, ORDER } from '../drills/index.js';
import { $ } from './dom.js';

const setPressed = (box, match) =>
  box.querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', String(match(b))));

export const mountPractice = (state, { onDrill, onInput, onGo }) => {
  const drillsBox = $('#drills'), inputBox = $('#inputSel'), go = $('#go');
  drillsBox.innerHTML = ORDER.map(id => `<button class="chip" type="button" data-id="${id}" aria-pressed="false">${DRILLS[id].label}</button>`).join('');
  drillsBox.addEventListener('click', e => { const b = e.target.closest('.chip'); if (b) onDrill(b.dataset.id); });
  inputBox.addEventListener('click', e => { const b = e.target.closest('.chip'); if (b) onInput(b.dataset.src); });
  go.addEventListener('click', onGo);
  return {
    selectDrill(id) {
      setPressed(drillsBox, b => b.dataset.id === id);
      $('#desc').textContent = DRILLS[id].desc;
    },
    syncInput: () => setPressed(inputBox, b => b.dataset.src === state.settings.input),
    setGo: label => { go.textContent = label; }
  };
};
