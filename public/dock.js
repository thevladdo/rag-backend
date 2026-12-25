// The buttons at the bottom of a phone. Once the header is out of sight one takes you back to the
// top, and in the installed app the notebook comes down too: where they go is in style.css.

import { el, still, svg } from './view.js';

const arrow = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' });
arrow.append(svg('path', { d: 'M12 19V5.5M6 11.5l6-6 6 6' }));
document.body.append(el('button', { type: 'button', className: 'to-top', ariaLabel: 'Back to top', on: { click: () => scrollTo({ top: 0, behavior: still.matches ? 'instant' : 'smooth' }) } }, arrow));

// Where the others stand is a matter of layout, which does not animate: they slide there from where
// they were, in the same time the arrow takes. The one next to it bounces like the arrow. The
// notebook crosses the whole screen, and a bounce would carry it past the edge.
const curve = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
let moves = [];

new IntersectionObserver((entries) => {
  const buttons = [...document.querySelectorAll('.install, #notebook')]; // the notebook is only in the lessons
  const before = buttons.map((button) => button.getBoundingClientRect());
  moves.forEach((move) => move.cancel());
  document.documentElement.toggleAttribute('data-scrolled', !entries.at(-1).isIntersecting);
  moves = buttons.flatMap((button, i) => {
    const { x, y } = button.getBoundingClientRect();
    if (still.matches || (before[i].x === x && before[i].y === y)) return [];
    return button.animate({ translate: [`${before[i].x - x}px ${before[i].y - y}px`, '0px 0px'] }, { duration: 700, easing: curve(button.id === 'notebook' ? '--swift' : '--spring') });
  });
}).observe(document.querySelector('.top'));
