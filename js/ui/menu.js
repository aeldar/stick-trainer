// Header Guides menu: a details element needs a little script to behave like a menu (close on Escape and on outside clicks).
import { $ } from './dom.js';

export const mountMenu = () => {
  const menu = $('.top-actions .menu');
  const close = () => { menu.open = false; };
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu.open) { close(); $('summary', menu).focus(); } });
  // Clicks inside the menu are links or the summary toggle itself, so only outside clicks close it.
  document.addEventListener('click', e => { if (menu.open && !menu.contains(e.target)) close(); });
};
