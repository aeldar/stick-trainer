// Help dialog: holds the About text so it stays on the page for crawlers but out of the way of the app.
import { $ } from './dom.ts';

// showModal gives a focus trap, Esc to close and focus return for free (https://developer.mozilla.org/en-US/docs/Web/API/HTMLDialogElement/showModal).
export const mountHelp = ({ onOpen }: { onOpen: () => void }) => {
  const dialog = $<HTMLDialogElement>('#help');
  const open = (target?: Element) => {
    onOpen();
    if (!dialog.open) dialog.showModal();
    target?.scrollIntoView();
  };

  $('#helpBtn').addEventListener('click', () => open());
  // The footer link and a direct /#privacy visit both land on the privacy part of the dialog.
  const privacy = () => open($('#privacy'));
  document.querySelectorAll('a[href="#privacy"]').forEach((a) =>
    a.addEventListener('click', (e) => {
      e.preventDefault();
      privacy();
    }),
  );
  if (location.hash === '#privacy') privacy();
};
