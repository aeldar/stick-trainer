// The result card shown over the pad when a drill finishes.
import { $ } from './dom.ts';
import styles from './result.module.css';

export const mountResult = ({ onAgain, onClose }: { onAgain: () => void; onClose: () => void }) => {
  const box = $('#result');
  box.classList.add(styles.result);
  $('#rBig').classList.add(styles.big);
  $('#rAgain').addEventListener('click', onAgain);
  $('#rClose').addEventListener('click', onClose);
  return {
    show({
      title,
      big,
      line1,
      line2,
    }: {
      title: string;
      big: string;
      line1: string;
      line2: string;
    }) {
      $('#rTitle').textContent = title;
      $('#rBig').textContent = big;
      $('#rLine1').textContent = line1;
      $('#rLine2').textContent = line2;
      box.hidden = false;
    },
    hide: () => {
      box.hidden = true;
    },
  };
};
