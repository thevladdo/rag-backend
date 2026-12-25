// The parts of the lessons you can play with. A lesson says where they go with a comment,
// <!-- play: name -->. Everything under shared/ is the server's own code, and nothing here
// calls a model.

import './footer.js';
import './dock.js';
import { chunkMarkdown } from './shared/chunk.js';
import { checkAnswer } from './shared/grounding.js';
import { score } from './shared/score.js';
import { tokenize, wordWeights } from './shared/words.js';
import { caseGame, hiddenGame, hostileGame, nextGame } from './games.js';
import { withGuess } from './guess.js';
import { faultLab } from './lab.js';
import { rankingDemo } from './ranking.js';
import { dial, el, ordinal, passageCard, svg, switcher } from './view.js';
import { walkGame } from './walk.js';

const say = () => el('p', { className: 'verdict', role: 'status' });
const dials = (...children) => el('div', { className: 'dials' }, ...children);
const count = (n, one, many = `${one}s`) => `${Math.round(n).toLocaleString('en')} ${n === 1 ? one : many}`;

function field(label, input) {
  return el('label', { className: 'field-block' }, el('span', { textContent: label }), input);
}

/** Splits a text into words and marks the ones that `isMarked` accepts. */
function marked(text, isMarked) {
  return text.split(/([\p{L}\p{N}]+)/u).map((part, i) => (i % 2 && isMarked(part.toLowerCase()) ? el('mark', { textContent: part }) : part));
}

/* Lesson 1 */

function cut() {
  const text = el('textarea', { rows: 19, spellcheck: false, value: SAMPLE, on: { input: update } });
  const pieces = el('div', { className: 'pieces' });
  const verdict = say();
  let maxChars = 400;

  function update() {
    const chunks = chunkMarkdown(text.value, maxChars);
    pieces.replaceChildren(
      ...chunks.map(({ headings, text: body }, i) =>
        el('article', {}, el('small', { textContent: `${i + 1}. ${headings.join(' › ') || 'No heading'}` }), el('p', { textContent: body }), el('small', { textContent: count(body.length, 'character') })),
      ),
    );
    const shortest = Math.min(...chunks.map((chunk) => chunk.text.length));
    verdict.textContent = chunks.length ? `${count(chunks.length, 'chunk')}. The shortest has ${count(shortest, 'character')}.` : 'Nothing to cut. Write something.';
  }
  update();
  return [
    dials(dial(['Longest chunk', 'In characters. The program uses 1,200.', 20], [80, 1200], maxChars, (value) => update((maxChars = value)))),
    verdict,
    el('div', { className: 'halves' }, field('The document. Change it as you like', text), pieces),
  ];
}

const SAMPLE = `# Makers Lab

## Opening hours

The lab is open from Monday to Friday, 09:00 to 18:00. On Wednesdays it stays open until 21:00.

## Prices

| Material | Price | Unit |
| --- | --- | --- |
| Filament | 0.10 euro | gram |
| Plywood | 6 euro | sheet |
| Acrylic | 14 euro | sheet |
| Vinyl | 3 euro | metre |

## Safety

Nobody uses the laser cutter alone. The first time, a technician stays with you for the whole job and signs your card. After three signed jobs you can book the machine by yourself. If you smell smoke, press the red button and leave the lid closed.`;

function bar(label, share, value = `${Math.round(share * 100)}%`) {
  const element = el('div', { className: 'bar' }, el('span', { textContent: label }), el('b', { textContent: value }), el('i'));
  element.style.setProperty('--share', share);
  return element;
}

/* Lesson 2 */

const TOPICS = [
  ['The library closes at 21:00.', 12],
  ['Seats in the reading room.', 44],
  ['Today’s lunch menu.', 128],
  ['How to sign up for an exam.', 236],
];

function meaning() {
  const drawing = svg('svg', { viewBox: '-150 -120 300 240', class: 'compass', 'aria-hidden': 'true' });
  const list = el('ol', { className: 'bars' });

  const update = (angle) => {
    const near = TOPICS.map(([text, other], i) => ({ text, other, number: i + 1, cosine: Math.cos(((angle - other) * Math.PI) / 180) })).sort((a, b) => b.cosine - a.cosine);
    drawing.replaceChildren(...near.map(({ other, number }, i) => arrow(other, number, i ? '' : 'near')), arrow(angle, '?', 'question'));
    list.replaceChildren(...near.map(({ text, number, cosine }) => el('li', {}, bar(`${number}. ${text}`, Math.max(0, cosine), cosine.toFixed(2)))));
  };
  update(30);
  return [el('div', { className: 'halves' }, drawing, list), dials(dial(['Direction of the question', 'In degrees. Turn it and see which chunk is closest.', 1], [0, 359], 30, update))];
}

function arrow(degrees, label, kind) {
  const group = svg('g', { class: kind });
  const [x, y] = [Math.cos((degrees * Math.PI) / 180), -Math.sin((degrees * Math.PI) / 180)];
  group.append(svg('line', { x2: x * 84, y2: y * 84 }), svg('circle', { cx: x * 98, cy: y * 98, r: 13 }), svg('text', { x: x * 98, y: y * 98 + 4.5, 'text-anchor': 'middle' }, label));
  return group;
}

const FORMS = [
  'Form MR-17 asks for a new student card after a loss or a theft.',
  'Form MR-71 asks for a refund of the second instalment.',
  'The student card opens the library, the canteen and the gym.',
  'A lost student card can be blocked from the app, at any time.',
  'The gym is open until 22:00.',
];

function words() {
  const question = el('input', { value: 'What is form MR-17 for?', on: { input: update } });
  const list = el('ol', { className: 'bars' });
  const verdict = say();
  const weights = FORMS.map(wordWeights);

  function update() {
    const asked = [...new Set(tokenize(question.value))];
    // The rarer the word among the chunks, the more it counts. This is the formula Qdrant uses.
    const rarity = new Map(
      asked.map((word) => {
        const n = weights.filter((chunk) => chunk.has(word)).length;
        return [word, n && Math.log(1 + (FORMS.length - n + 0.5) / (n + 0.5))];
      }),
    );
    const ranked = FORMS.map((text, i) => ({ text, points: asked.reduce((sum, word) => sum + rarity.get(word) * (weights[i].get(word) ?? 0), 0) })).sort((a, b) => b.points - a.points);
    list.replaceChildren(
      ...ranked.map(({ text, points }) => {
        const row = bar('', points / (ranked[0].points || 1), points.toFixed(2));
        row.firstChild.append(...marked(text, (word) => rarity.get(word)));
        return el('li', {}, row);
      }),
    );
    const found = [...rarity].filter(([, value]) => value).sort((a, b) => b[1] - a[1]);
    verdict.textContent = found.length ? `Points for each word: ${found.map(([word, value]) => `${word} ${value.toFixed(2)}`).join(', ')}.` : 'No word in common. Only a search by meaning could help here.';
  }
  update();
  return [field('Your question', question), list, verdict];
}

/* Lesson 3 */

function context() {
  const QUESTION = 'How much does the Tessari Library charge if I return a book late?';
  const LATE = {
    'library-tessari.md': {
      text: 'A fine of 0.50 euros per day is charged for each overdue item, up to a maximum of 15 euros.',
      headings: 'Tessari Library > Borrowing > Late returns',
      line: 'Fines for returning books late to the Tessari Library, the science library on the Collevento campus.',
    },
    'library-corvina.md': {
      text: 'There is no fine for late returns. Instead, borrowing is blocked for two days for each day of delay, counted per item.',
      headings: 'Corvina Library > Borrowing > Late returns',
      line: 'What happens when a book goes back late to the Corvina Library, the humanities library in Palazzo Orsenigo.',
    },
  };
  const shown = { headings: false, line: false };
  const asked = new Set(tokenize(QUESTION));
  const cards = el('div', { className: 'halves' });
  const verdict = say();

  const update = () => {
    const common = {};
    cards.replaceChildren(
      ...Object.entries(LATE).map(([source, { text, headings, line }]) => {
        const indexed = [shown.headings && `${source}\n${headings}`, shown.line && line, text].filter(Boolean);
        common[source] = new Set(tokenize(indexed.join(' ')).filter((word) => asked.has(word))).size;
        return el(
          'article',
          { className: 'indexed' },
          ...indexed.map((part) => el('p', { className: part === text ? '' : 'added' }, ...marked(part, (word) => asked.has(word)))),
          el('small', { textContent: `${count(common[source], 'word')} in common with the question` }),
        );
      }),
    );
    const [right, wrong] = Object.values(common);
    verdict.textContent = right > wrong ? 'The chunk of the right library is ahead.' : 'Both chunks talk about late books, and nothing in the right one says “Tessari”.';
    verdict.classList.toggle('off', right <= wrong);
  };
  const turn = (name) => (on) => update((shown[name] = on));
  update();
  return [
    el('p', { className: 'bubble', textContent: QUESTION }),
    el('div', { className: 'row' }, switcher('File name and headings', false, turn('headings')), switcher('Line written by a model', false, turn('line'))),
    cards,
    verdict,
  ];
}

function cost() {
  // The article counts 200,000 tokens as about 500 pages. The chunk size is the average of the example documents.
  const TOKENS_PER_PAGE = 400;
  const TOKENS_PER_CHUNK = 100;
  const DOCUMENT_LIMIT = 15_000; // 60,000 characters, see maxDocumentChars in config.js
  const collection = { documents: 20, pages: 10 };
  const numbers = el('dl', { className: 'numbers' });
  const verdict = say();

  const update = () => {
    const perDocument = collection.pages * TOKENS_PER_PAGE;
    const total = collection.documents * perDocument;
    const chunks = total / TOKENS_PER_CHUNK;
    const inPrompt = Math.min(perDocument, DOCUMENT_LIMIT);
    numbers.replaceChildren(...figures({ tokens: total, 'calls to the model': chunks, 'tokens of documents to read': chunks * inPrompt }));
    const on = total > 200_000;
    verdict.textContent = on
      ? `Above 200,000 tokens: the lines are written. Only ${count(collection.documents * inPrompt, 'token')} are read for the first time, the rest can come from the cache.`
      : 'Below 200,000 tokens: with CONTEXTUAL_INDEXING=auto none of these calls is made.';
    verdict.classList.toggle('off', on);
  };
  const turn = (name) => (value) => update((collection[name] = value));
  update();
  return [
    dials(
      dial(['Documents', 'How many files you have.', 1], [1, 200], collection.documents, turn('documents')),
      dial(['Pages in each', 'About 400 tokens a page.', 1], [1, 100], collection.pages, turn('pages')),
    ),
    numbers,
    verdict,
  ];
}

function figures(values) {
  return Object.entries(values).map(([label, value]) =>
    el('div', {}, el('dd', { textContent: typeof value === 'number' ? Math.round(value).toLocaleString('en') : value }), el('dt', { textContent: label })),
  );
}

/* Lesson 4 */

function check() {
  const QUESTION = 'Which library stays open later on Saturdays?';
  const passages = [
    { number: 1, source: 'library-corvina.md', headings: ['Corvina Library', 'Opening hours'], text: 'Saturday: 09:00 to 13:30\nSunday: closed' },
    { number: 2, source: 'library-tessari.md', headings: ['Tessari Library', 'Opening hours'], text: 'Saturday: 09:30 to 18:00\nSunday: 14:00 to 19:00' },
  ];
  const answers = {
    'A good answer': 'The Tessari Library, until 18:00 [2]. The Corvina Library closes at 13:30 [1].',
    'A made-up source': 'The Tessari Library, until 18:00 [3].',
    'A made-up time': 'The Tessari Library, until 20:00 [2].',
    'A correct subtraction': 'The Tessari Library. It closes 4.5 hours later than the Corvina Library [1, 2].',
    'Wrong, and it passes': 'The Corvina Library, until 19:00 [2].',
  };
  const text = el('textarea', { rows: 3, value: answers['A good answer'], on: { input: update } });
  const results = el('div', { className: 'checks' });

  function update() {
    const { cited, invalidCitations, unsupportedNumbers } = checkAnswer(text.value, passages, QUESTION);
    const line = (ok, message) => el('p', { className: ok ? 'verdict' : 'verdict off', textContent: message });
    results.replaceChildren(
      line(cited.length, cited.length ? `Cites ${cited.map((n) => `chunk ${n}`).join(' and ')}.` : 'It cites none of the chunks.'),
      line(!invalidCitations.length, invalidCitations.length ? `There is no chunk ${invalidCitations.join(', ')}.` : 'Every citation leads to a chunk.'),
      line(!unsupportedNumbers.length, unsupportedNumbers.length ? `Not in the chunks: ${unsupportedNumbers.join(', ')}.` : 'Every figure is in the chunks.'),
    );
  }
  const choose = (answer) => {
    text.value = answer;
    update();
  };
  update();
  return [
    el('p', { className: 'bubble', textContent: QUESTION }),
    el('div', { className: 'halves' }, ...passages.map((passage) => passageCard(passage))),
    el('div', { className: 'row' }, ...Object.entries(answers).map(([name, answer]) => el('button', { type: 'button', className: 'chip', textContent: name, on: { click: () => choose(answer) } }))),
    field('The answer. Write your own', text),
    results,
  ];
}

/* Lesson 5 */

function metrics() {
  const LAST = 8;
  const places = [1, 1, 2, 1, 5, 1, 7, 1, 0, 3]; // 0: not found
  const numbers = el('dl', { className: 'numbers' });
  const update = () => {
    const { 'recall@5': five, 'recall@8': eight, MRR } = score(places.map(() => ({ group: 'all' })), places);
    numbers.replaceChildren(...figures({ 'recall@5': five, 'recall@8': eight, MRR }));
  };
  const buttons = places.map((_, i) => {
    const button = el('button', { type: 'button', className: 'place', on: { click: () => show((places[i] = (places[i] + 1) % (LAST + 1))) } });
    const show = () => {
      const place = places[i];
      button.textContent = place ? ordinal(place) : 'lost';
      button.ariaLabel = `Question ${i + 1}: ${place ? `${ordinal(place)} place` : 'not found'}. Press to change it`;
      button.classList.toggle('lost', !place);
      button.style.setProperty('--share', place ? (LAST + 1 - place) / LAST : 0);
      update();
    };
    show();
    return button;
  });
  return [el('p', { textContent: 'Ten questions, and the place where the right chunk arrived. Press one to move it down.' }), el('div', { className: 'places' }, ...buttons), numbers];
}

function luck() {
  const QUALITY = 0.85;
  const chart = el('div', { className: 'bars' });
  const verdict = say();
  let questions = 60;

  const run = () => {
    const [a, b] = [0, 1].map(() => Array.from({ length: questions }, () => Math.random() < QUALITY).filter(Boolean).length / questions);
    const points = Math.abs(a - b) * 100;
    chart.replaceChildren(bar('Version A', a, `${(a * 100).toFixed(1)}%`), bar('Version B', b, `${(b * 100).toFixed(1)}%`));
    verdict.textContent = points < 0.05 ? 'A tie, this time.' : `${a > b ? 'A' : 'B'} seems better by ${points.toFixed(1)} points. The two versions are identical.`;
    verdict.classList.toggle('off', points >= 0.05);
  };
  run();
  return [
    dials(dial(['Questions in the benchmark', 'Both versions find the right chunk 85% of the time. Only luck changes.', 10], [10, 1000], questions, (value) => run((questions = value)))),
    chart,
    verdict,
    el('button', { type: 'button', className: 'chip', textContent: 'Run it again', on: { click: run } }),
  ];
}

/* On a phone the contents are a row to slide: see .contents in lessons.css */

const row = document.querySelector('.contents ol');
const items = [...row.querySelectorAll(':scope > li > a')];

function measureRow() {
  const ends = row.getBoundingClientRect();
  const places = items.map((item) => item.getBoundingClientRect());
  items.forEach((item, i) => {
    item.style.setProperty('--left', `${places[i].left - ends.left}px`);
    item.style.setProperty('--right', `${ends.right - places[i].right}px`);
  });
}

function showCurrent() {
  const here = items.find((item) => item.ariaCurrent)?.getBoundingClientRect();
  const ends = row.getBoundingClientRect();
  if (here) row.scrollLeft += here.left + here.width / 2 - ends.left - ends.width / 2;
  measureRow();
}

row.addEventListener('scroll', measureRow, { passive: true });
addEventListener('resize', measureRow);
showCurrent();
document.fonts.ready.then(showCurrent); // the words change width with their font

const plays = { cut, meaning, words, ranking: rankingDemo, context, cost, check, metrics, luck, next: nextGame, walk: walkGame, hidden: hiddenGame, hostile: hostileGame, cases: caseGame, faults: faultLab };

for (const place of document.querySelectorAll('[data-play]')) withGuess(place, place.dataset.play, plays[place.dataset.play]);
