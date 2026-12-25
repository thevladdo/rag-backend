// The online version as an app. On a phone, a button explains how to install it. Once installed,
// its files stay on the phone and it opens without the internet too.

import { el, rise, svg } from './view.js';

const HIDDEN = 'rag-backend-install-hidden';

const GLYPHS = {
  browser: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5z',
  share: 'M12 15V3.5m-3.5 3.5L12 3.5 15.5 7M8 10.5H6v10h12v-10h-2',
  add: 'M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM12 8.5v7M8.5 12h7',
  dots: 'M12 5.5h.01M12 12h.01M12 18.5h.01',
  done: 'M5 12.5l4.5 4.5L19 7.5',
};

// The words between asterisks are the ones to look for on the screen.
const PHONES = {
  iPhone: [
    ['browser', 'Open this page in *Safari*. If you got here from another app, you may still be inside it.'],
    ['share', 'Tap *Share*, the square with an arrow. Can’t see it? Look behind the three dots.'],
    ['add', 'Scroll down and choose *Add to Home Screen*.'],
    ['done', 'If you see *Open as Web App*, leave it on. Then tap *Add*.'],
  ],
  Android: [
    ['browser', 'Open this page in *Chrome*. If you got here from another app, you may still be inside it.'],
    ['dots', 'Tap the *three dots* next to the address.'],
    ['add', 'Choose *Add to Home screen*. On some phones it’s called *Install app*.'],
    ['done', 'Tap *Install*, and you’re done.'],
  ],
};

if (matchMedia('(display-mode: standalone)').matches) navigator.serviceWorker?.register(new URL('./sw.js', import.meta.url));
else if (!localStorage.getItem(HIDDEN)) offer();

function offer() {
  let ask = null; // Chrome can install the app itself, and tells us when it is ready to
  addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    ask = event;
  });
  addEventListener('appinstalled', leave);

  const steps = el('div', { ariaLive: 'polite' });
  const choices = Object.keys(PHONES).map((name) => el('button', { type: 'button', ariaPressed: 'false', on: { click: () => choose(name) } }, drawPhone(name), name));
  const dialog = el(
    'dialog',
    { className: 'install-guide' },
    el('h2', { id: 'install-title', textContent: 'Put rag-backend on your phone' }),
    el('p', { textContent: 'It opens like any other app, and after the first time it works without the internet too. No store, no account.' }),
    el('h3', { textContent: 'Which phone do you have?' }),
    el('div', { className: 'phones' }, ...choices),
    el('div', { className: 'install-steps' }, steps),
    el('menu', {}, el('button', { type: 'button', className: 'quiet', textContent: 'Hide the button', on: { click: hide } }), el('button', { type: 'button', textContent: 'Close', on: { click: () => dialog.close() } })),
  );
  dialog.setAttribute('aria-labelledby', 'install-title');
  const button = el('button', { type: 'button', className: 'install', ariaHasPopup: 'dialog', on: { click: () => dialog.showModal() } }, glyph('add'), 'Put it on your phone');
  document.body.append(button, dialog);

  function choose(name) {
    choices.forEach((choice, i) => (choice.ariaPressed = String(Object.keys(PHONES)[i] === name)));
    const quick = name === 'Android' && ask;
    const todo = quick ? PHONES[name].slice(1) : PHONES[name]; // this is already the right browser
    const list = el('ol', {}, ...todo.map(([shape, text]) => el('li', {}, glyph(shape), el('p', {}, ...emphasize(text)))));
    steps.replaceChildren(list);
    if (quick) steps.prepend(el('button', { type: 'button', textContent: 'Install it now', on: { click: install } }), el('p', { textContent: 'Or do it by hand:' }));
    rise([...list.children], 120);
  }
  async function install() {
    await ask.prompt(); // works once: if they change their mind, the steps are still there
    ask = null;
    choose('Android');
  }
  function hide() {
    localStorage.setItem(HIDDEN, 'yes');
    leave();
  }
  function leave() {
    dialog.close();
    button.remove();
  }
}

const emphasize = (text) => text.split('*').map((part, i) => (i % 2 ? el('strong', { textContent: part }) : part));

function glyph(shape) {
  const icon = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', class: shape });
  icon.append(svg('path', { d: GLYPHS[shape] }));
  return icon;
}

/** A phone full of apps with one place left, which our icon takes when the phone is chosen. */
function drawPhone(name) {
  const phone = svg('svg', { viewBox: '0 0 72 104', 'aria-hidden': 'true' });
  phone.append(svg('rect', { class: 'case', x: 2, y: 2, width: 68, height: 100, rx: name === 'iPhone' ? 16 : 9 }));
  phone.append(name === 'iPhone' ? svg('rect', { class: 'eye', x: 27, y: 9, width: 18, height: 5, rx: 2.5 }) : svg('circle', { class: 'eye', cx: 36, cy: 11, r: 2.5 }));
  for (let i = 0; i < 11; i++) phone.append(svg('rect', { x: 11 + (i % 3) * 18, y: 24 + Math.floor(i / 3) * 18, width: 14, height: 14, rx: 4.5 }));
  const ours = svg('g', { class: 'ours' });
  ours.append(
    svg('rect', { x: 47, y: 78, width: 14, height: 14, rx: 4.5 }),
    svg('circle', { cx: 51.5, cy: 82.5, r: 1.7, fill: '#b9a8ff' }),
    svg('circle', { cx: 51.5, cy: 87.5, r: 1.7, fill: '#ffa56b' }),
    svg('circle', { cx: 57, cy: 85, r: 2, fill: '#fff' }),
  );
  phone.append(ours);
  return phone;
}
