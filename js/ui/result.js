// The result card shown over the pad when a drill finishes.
import { $ } from './dom.js';

export const mountResult = ({ onAgain, onClose }) => {
  const box = $('#result');
  $('#rAgain').addEventListener('click', onAgain);
  $('#rClose').addEventListener('click', onClose);
  return {
    show({ title, big, line1, line2 }) {
      $('#rTitle').textContent = title; $('#rBig').textContent = big;
      $('#rLine1').textContent = line1; $('#rLine2').textContent = line2;
      box.hidden = false;
    },
    hide: () => { box.hidden = true; }
  };
};
