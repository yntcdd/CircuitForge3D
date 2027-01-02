// The button with three lines in the header: it opens the list of pages.
const menu = document.querySelector('.sh-menu'), nav = document.querySelector('.sh-nav');
const set = open => { nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); };
menu.onclick = () => set(!nav.classList.contains('open'));
nav.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
addEventListener('click', e => { if (!e.target.closest('.sh')) set(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { set(false); menu.focus(); } });
