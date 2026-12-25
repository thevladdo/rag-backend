// The buttons at the bottom of a phone. Once the header is out of sight one takes you back to the
// top, and in the installed app the notebook comes down too: where they go is in style.css.

import { el, still, svg } from './view.js';

const notebook = document.getElementById('notebook'); // only the lessons have it
const arrow = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' });
arrow.append(svg('path', { d: 'M12 19V5.5M6 11.5l6-6 6 6' }));
document.body.append(el('button', { type: 'button', className: 'to-top', ariaLabel: 'Back to top', on: { click: () => scrollTo({ top: 0, behavior: still.matches ? 'instant' : 'smooth' }) } }, arrow));

new IntersectionObserver((entries) => {
  const from = notebook?.getBoundingClientRect();
  document.documentElement.toggleAttribute('data-scrolled', !entries.at(-1).isIntersecting);
  const to = notebook?.getBoundingClientRect();
  if (!notebook || still.matches || (from.x === to.x && from.y === to.y)) return;
  notebook.animate({ translate: [`${from.x - to.x}px ${from.y - to.y}px`, '0 0'] }, { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)' });
}).observe(document.querySelector('.top'));
