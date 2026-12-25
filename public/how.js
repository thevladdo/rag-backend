// "How it works", in five steps. The map, the chart, the dials and the card are the ones used on
// the page, and the ranking comes from the server's own code. The documents are made up.

import { createMap } from './map.js';
import { rank, rankingDemo } from './ranking.js';
import { el, format, passageCard, revealWords } from './view.js';

const $ = (id) => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)');

const QUESTION = 'When does the Corvina Library close on Fridays?';
const PIECES = [
  ['Corvina Library', 'It takes up the first three floors of Palazzo Orsenigo and holds the books on humanities, law and social sciences.'],
  ['Opening hours', 'Monday to Thursday: 08:30 to 21:00\nFriday: 08:30 to 19:00\nSaturday: 09:00 to 13:30\nSunday: closed'],
  ['Borrowing', 'The student card is also the library card. There is no need to register.'],
  ['Study rooms', 'Seats are booked through the app, four hours at a time.'],
];

const STEPS = [
  {
    name: 'Cut',
    title: 'We cut the document into pieces',
    text: [
      'A whole document is too long to find an answer in it quickly. So we split it into pieces, called chunks.',
      'Where do we cut? Where the author already did, at the headings. A bit like a cake that arrives with the slices marked.',
    ],
    play: showPaper,
  },
  {
    name: 'Map',
    title: 'Every chunk becomes a dot',
    text: [
      'A model turns every chunk into a list of numbers, called an embedding. Chunks about similar things get similar numbers, so they end up close together on the map.',
      'Think of a party: after ten minutes, everyone talking about football is in the kitchen. The real list has hundreds of numbers, though, and a drawing only has room for two.',
    ],
    play: showMap,
  },
  {
    name: 'Search',
    title: 'One question, two searches',
    text: [
      'The first one looks at meaning: it finds “opening hours” even if you wrote “when does it close”.',
      'The second one looks at exact words. It helps with codes: by meaning, form MR-17 and form MR-71 are practically twins. The office that receives them sees it differently.',
    ],
    play: showSearch,
  },
  {
    name: 'Ranking',
    title: 'Two rankings become one',
    text: [
      'Every chunk earns points for its place in the two rankings. How many points? That depends on the sliders, so on you.',
      'Try it: chunk 1 is the one with the right answer. Raise k and the weight of exact words, and see where it ends up.',
    ],
    play: showFusion,
  },
  {
    name: 'Answer',
    title: 'The answer says where it comes from',
    text: [
      'The model only reads the chunks that came out on top, and points at the one it used. Then we check that this chunk exists, and that the figures in the answer appear in what the model read. If something doesn’t add up, we tell you.',
      'Can it still be wrong? Unfortunately, yes. That’s why the source is always one click away.',
    ],
    play: showAnswer,
  },
];

let current = 0;
let map;
let run = 0; // a new step cancels what the previous one still had to do

const paper = el(
  'div',
  { className: 'paper', ariaHidden: 'true' },
  ...PIECES.map(([title, text], i) => el('article', { className: `piece piece-${i}` }, el(i ? 'h4' : 'h3', { textContent: title }), el('p', { textContent: text }))),
);
const canvas = el('canvas', { ariaHidden: 'true' });
const tip = el('p', { className: 'tip', hidden: true });
const bubble = el('p', { className: 'bubble' });
const board = el('div', { className: 'board' });

export function openHow() {
  $('how').showModal();
  map ??= createMap(canvas, tip);
  go(0);
}

function go(index) {
  current = index;
  run++;
  const { title, text, play } = STEPS[index];
  $('how-title').textContent = title;
  $('how-body').replaceChildren(...text.map((paragraph) => el('p', { textContent: paragraph })));
  $('how-back').disabled = index === 0;
  $('how-next').textContent = index === STEPS.length - 1 ? 'Let me try' : 'Next';
  [...$('steps').children].forEach((item, i) => {
    item.classList.toggle('done', i < index);
    item.firstChild.toggleAttribute('aria-current', i === index);
  });
  if (!still.matches) {
    for (const [i, child] of [$('how-title'), ...$('how-body').children].entries()) {
      child.animate([{ opacity: 0, translate: '0 22px' }, { opacity: 1, translate: '0 0' }], {
        duration: 600, delay: i * 90, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards',
      });
    }
  }
  $('how-scene').dataset.step = index;
  play(run);
}

/** Waits, unless the reader has moved on. Without animations there is nothing to wait for. */
const wait = async (ms, mine) => {
  if (!still.matches) await new Promise((resolve) => setTimeout(resolve, ms));
  return mine === run && $('how').open;
};

async function showPaper(mine) {
  paper.classList.remove('cut');
  if (await wait(1100, mine)) paper.classList.add('cut');
}

async function showMap(mine) {
  paper.classList.add('cut');
  map.show([]);
  if (await wait(620, mine)) map.show(DOTS); // when the pieces have shrunk
}

async function showSearch(mine) {
  map.show(DOTS);
  bubble.textContent = '';
  for (let i = 0; i <= QUESTION.length; i += 2) {
    bubble.textContent = QUESTION.slice(0, i + 1);
    if (!(await wait(30, mine))) return;
  }
  bubble.textContent = QUESTION;
  map.think(true);
  const go_on = await wait(1900, mine);
  map.think(false);
  if (go_on) map.find(rank({ rrfK: 2, wordsWeight: 0.5 }).slice(0, 8));
}

function showFusion() {
  board.replaceChildren(...rankingDemo());
}

function showAnswer() {
  const [title, text] = PIECES[1];
  const card = passageCard({ number: 1, source: 'library-corvina.md', headings: [PIECES[0][0], title], text, ranks: { dense: 1 } });
  const light = (on) => card.classList.toggle('lit', on !== null);
  const answer = el('div', { className: 'text' }, ...format('On Fridays the Corvina Library closes at 19:00 [1].', { onCite: light, onFocus: light }));
  board.replaceChildren(el('p', { className: 'bubble', textContent: QUESTION }), answer, card);
  if (still.matches) return light(1);
  revealWords(answer, 350);
  card.animate([{ opacity: 0, translate: '0 40px' }, { opacity: 1, translate: '0 0' }], {
    duration: 700, delay: 800, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards',
  });
  setTimeout(() => light(1), 1500);
}

const SOURCES = [
  ['library-corvina.md', -0.55, 0.45], ['library-tessari.md', -0.2, 0.75], ['canteen.md', 0.6, 0.5],
  ['exam-rules.md', 0.35, -0.55], ['tuition-fees.md', 0.8, -0.2], ['residences.md', -0.65, -0.5],
];
const DOTS = SOURCES.flatMap(([source, x, y], s) =>
  // 2.4 radians is the golden angle: it spreads the dots of a group evenly.
  Array.from({ length: 9 }, (_, i) => ({
    id: `${s}-${i}`,
    source,
    headings: s === 0 && PIECES[i] ? [PIECES[i][0]] : [],
    x: x + Math.cos(i * 2.4 + s) * 0.075 * Math.sqrt(i + 0.5),
    y: y + Math.sin(i * 2.4 + s) * 0.13 * Math.sqrt(i + 0.5),
  })),
);

$('how-scene').append(canvas, tip, paper, bubble, board);
$('steps').replaceChildren(
  ...STEPS.map(({ name }, i) => el('li', {}, el('button', { type: 'button', on: { click: () => go(i) } }, el('i', { textContent: i + 1 }), name))),
);
$('how-back').addEventListener('click', () => go(current - 1));
$('how-next').addEventListener('click', () => (current < STEPS.length - 1 ? go(current + 1) : $('how').close()));
$('how-close').addEventListener('click', () => $('how').close());
$('how').addEventListener('close', () => {
  run++;
  map.think(false);
});
$('how').addEventListener('keydown', ({ key, target }) => {
  if (target.type === 'range') return; // there the arrows move the dial
  if (key === 'ArrowRight' && current < STEPS.length - 1) go(current + 1);
  if (key === 'ArrowLeft' && current > 0) go(current - 1);
});
for (const button of document.querySelectorAll('[data-open-how]')) button.addEventListener('click', openHow);
