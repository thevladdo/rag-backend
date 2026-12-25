import { el, svg } from './view.js';

const REPO = 'https://github.com/thevladdo/rag-backend';

const LINKS = {
  'Say hello': {
    LinkedIn: 'https://www.linkedin.com/in/vlad-dogariu',
    GitHub: 'https://github.com/thevladdo',
    Portfolio: 'https://thevladdo.github.io/',
  },
  'This project': {
    'Source code': REPO,
    'Report a bug': `${REPO}/issues`,
    License: `${REPO}/blob/main/LICENSE`,
    // Only the online version has one.
    ...(document.documentElement.matches('[data-recorded], [data-online]') && { 'Replay the intro': new URL('./#intro', import.meta.url).href }),
  },
  'Thanks to': {
    Docling: 'https://github.com/docling-project/docling',
    Crawl4AI: 'https://github.com/unclecode/crawl4ai',
    Qdrant: 'https://github.com/qdrant/qdrant',
    'Host Grotesk': 'https://github.com/Element-Type/HostGrotesk',
  },
};

const mark = svg('svg', { viewBox: '3 4 22 20', 'aria-hidden': 'true' });
mark.append(
  ...['M11.5 9c5 0 3 5 7 5', 'M11.5 19c5 0 3-5 7-5'].map((d) => svg('path', { d, pathLength: 1 })),
  svg('circle', { cx: 8.5, cy: 9, r: 3, fill: '#b9a8ff' }),
  svg('circle', { cx: 8.5, cy: 19, r: 3, fill: '#ffa56b' }),
  svg('circle', { cx: 20, cy: 14, r: 3.5, fill: '#fff' }),
);

document.body.append(
  el(
    'footer',
    { className: 'credits' },
    el('div', { className: 'author' }, mark, el('h2', { textContent: 'Made by Vlad Dogariu' }), el('p', { textContent: 'For those who are learning how RAG works, and for those who have to explain it to them.' })),
    ...Object.entries(LINKS).map(([title, links]) =>
      el('nav', { ariaLabel: title }, el('h3', { textContent: title }), el('ul', {}, ...Object.entries(links).map(([textContent, href]) => el('li', {}, el('a', { textContent, href }))))),
    ),
    el('p', { className: 'terms', textContent: '© 2027 Vlad Dogariu. Free to study, teach and share, as long as it isn’t for business.' }),
  ),
);
