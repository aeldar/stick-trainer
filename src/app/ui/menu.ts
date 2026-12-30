// Header menus (Guides, Feedback): a details element needs a little script to behave like a menu (close on Escape and on outside clicks).
import { $ } from './dom.ts';

export const mountMenu = () => {
  const menus = [...document.querySelectorAll<HTMLDetailsElement>('.top-actions .menu')];
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    menus
      .filter((m) => m.open)
      .forEach((m) => {
        m.open = false;
        $('summary', m).focus();
      });
  });
  // Clicks inside a menu are links or its own summary toggle, so only outside clicks close it. Opening one menu closes the other the same way.
  document.addEventListener('click', (e) =>
    menus
      .filter((m) => m.open && !m.contains(e.target as Node))
      .forEach((m) => {
        m.open = false;
      }),
  );
};
