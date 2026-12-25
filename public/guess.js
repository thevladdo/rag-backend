// "Predict first, then look". Before a game opens, the student says what will happen. People
// remember a result better when they have bet on it, and even better when they lost.

import { recall, write } from './notebook.js';
import { burst, el, rise, still, svg, typeIn } from './view.js';

/**
 * right   index of the right option
 * why     said after the guess, whatever it was
 * first   the first move of the game, played by itself while the student watches
 */
const GUESSES = {
  cut: {
    ask: 'We’re about to make the pieces so short that the price table breaks in two. What will the second piece start with?',
    options: ['The next row, straight away', 'The header of the table, again', 'The title “Prices”'],
    right: 1,
    why: 'Every piece repeats the header. Without it, “14 euro” would be a price that belongs to nobody.',
    first: (play) => sweep(play, 0, 120),
  },
  meaning: {
    ask: 'The question points at 30 degrees. The library chunk points at 12, the one about seats at 44, lunch at 128 and exams at 236. Who’s closest?',
    options: ['The library', 'The seats', 'Lunch', 'Exams'],
    right: 1,
    why: 'It’s 14 degrees away, the library 18. In a search by meaning this is all there is to it: whoever points the same way wins.',
    first: (play) => sweep(play, 0, 76),
  },
  words: {
    ask: 'Two of the five chunks below are about losing a student card. Somebody asks “my badge was stolen”. How many does the search by exact words find?',
    options: ['Both of them', 'Just one', 'None'],
    right: 2,
    why: 'Not one word in common. For us a badge is a card, for this search it’s a complete stranger.',
    first: async (play) => {
      const field = play.querySelector('input');
      await typeIn(field, 'my badge was stolen');
      field.dispatchEvent(new Event('input'));
    },
  },
  ranking: {
    ask: 'Chunk 1 has the answer. It’s first by meaning, and by exact words nobody saw it. What happens to it if we raise k from 2 to 60?',
    options: ['It stays first', 'It loses its place', 'It leaves the ranking'],
    right: 1,
    why: 'With a high k, first place is worth barely more than tenth. The chunks that came out so-so in both rankings add up their points and overtake it.',
    first: (play) => sweep(play, 0, 60),
  },
  context: {
    ask: 'Somebody wants to know what the Tessari Library charges for a late book. We take two chunks as they come out of the cut, one from each library. Which one has more words in common with the question?',
    options: ['The Tessari one, luckily', 'The Corvina one', 'It’s a draw'],
    right: 2,
    why: 'Neither of them says which library it’s talking about, and the Tessari one doesn’t even say “late”. Now turn the two switches on.',
  },
  cost: {
    ask: 'Twenty documents of ten pages, 80,000 tokens in all. To write one line of context for every chunk, how many tokens does the model have to read?',
    options: ['80,000, once is enough', '320,000', '3,200,000'],
    right: 2,
    why: 'Each document goes out again for each of its chunks, forty times. It’s like reading the whole menu aloud for every dish.',
    first: (play) => sweep(play, 0, 60),
  },
  check: {
    ask: '“The Corvina Library, until 19:00 [2].” It’s false. Do the automatic checks notice?',
    options: ['Yes, from the citation', 'Yes, from the time', 'No'],
    right: 2,
    why: 'Chunk 2 exists, and so does 19:00: it’s in there, on the Sunday row. The checks look at the pieces, the sense is up to you.',
    first: (play) => [...play.querySelectorAll('.chip')].at(-1).click(),
  },
  metrics: {
    ask: 'The right chunk of one question slips from 5th to 6th place. Which numbers notice?',
    options: ['Only recall@5', 'recall@5 and MRR', 'All three'],
    right: 1,
    why: 'recall@5 falls off a cliff, because it only looks at who’s in the first five. MRR drops by a hair. For recall@8 nothing happened.',
    first: (play) => play.querySelectorAll('.place')[4].click(),
  },
  luck: {
    ask: 'Two identical versions, 60 questions each. How often will one look at least five points better than the other?',
    options: ['Almost never', 'One time in ten', 'About half the time'],
    right: 2,
    why: 'And with 60 questions, five points are just three answers. Run it again a few times: the winner keeps changing, the program never does.',
    first: (play) => play.querySelector('.chip').click(),
  },
  next: {
    ask: 'We ask a model when the Corvina Library closes on Fridays, without giving it the document. The library doesn’t exist: we made it up. What does the model do?',
    options: ['It says it doesn’t know', 'It gives a time', 'It stops writing'],
    right: 1,
    why: 'Its job is to go on with the sentence, and after “closes at” comes a time. Nothing in there tells it that the library isn’t real.',
  },
  walk: {
    ask: 'There are 140 chunks here. To find the one closest to a question, how many does a program with a good map have to look at?',
    options: ['All 140, no way around it', 'Around 25', 'Just the right one'],
    right: 1,
    why: 'It moves from neighbour to neighbour, always towards the question. With 140 chunks that saves little. With a million it’s the difference between now and later.',
  },
};

/** Moves a slider by hand, so to speak: you see it travel. */
async function sweep(play, index, to) {
  const dial = play.querySelectorAll('input[type=range]')[index];
  const from = Number(dial.value);
  const steps = still.matches ? 1 : 40;
  for (let i = 1; i <= steps; i++) {
    const eased = 1 - (1 - i / steps) ** 3;
    dial.value = from + (to - from) * eased;
    dial.dispatchEvent(new Event('input'));
    await new Promise((resolve) => setTimeout(resolve, 28));
  }
}

/**
 * The label on top of a game that says it is time to play. It calls each time it comes into view,
 * until the student takes it up. Returns the function that makes it stop, with new words if any.
 */
function callToPlay(place, text) {
  const hand = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' });
  hand.append(svg('circle', { cx: 8, cy: 7, r: 5 }), svg('path', { d: 'M8 7l11 5-4.8 1.7L12.5 18.5z' }));
  const words = el('span', { textContent: text });
  const label = el('p', { className: 'turn' }, hand, words);
  place.prepend(label);

  const watcher = new IntersectionObserver(
    ([{ isIntersecting }]) => {
      label.classList.toggle('calling', isIntersecting);
      if (isIntersecting) hop(place.querySelectorAll('.option, .pile, .station'));
    },
    { rootMargin: '0px 0px -18%' },
  );
  watcher.observe(label);

  return (next = text) => {
    watcher.disconnect();
    label.classList.remove('calling');
    label.classList.add('taken');
    if (next === words.textContent) return;
    words.textContent = next;
    if (!still.matches) words.animate([{ opacity: 0, translate: '0 14px' }, { opacity: 1, translate: '0 0' }], { duration: 450, easing: 'cubic-bezier(.2,.8,.2,1)' });
  };
}

/** The things to press jump one after the other. */
function hop(elements) {
  if (still.matches) return;
  elements.forEach((element, i) => element.animate({ translate: ['0 0', '0 -9px', '0 0', '0 -3px', '0 0'] }, { duration: 620, delay: 700 + i * 90, easing: 'ease-out' }));
}

/** Puts a question in front of a game. `build` returns the elements of the game. */
export async function withGuess(place, game, build) {
  const { ask, options, right, why, first } = GUESSES[game] ?? {};
  if (!ask) {
    place.append(...(await build()));
    const stop = callToPlay(place, 'Your turn: try it yourself');
    for (const event of ['pointerdown', 'keydown']) place.addEventListener(event, () => stop(), { once: true });
    return;
  }

  const buttons = options.map((option, i) => el('button', { type: 'button', className: 'option', textContent: option, on: { click: () => choose(i) } }));
  const skip = el('button', { type: 'button', className: 'quiet skip', textContent: 'Just show me', on: { click: () => reveal() } });
  const verdict = el('p', { className: 'why', role: 'status' });
  const curtain = el('div', { className: 'curtain' });
  place.append(el('div', { className: 'bet' }, el('p', { className: 'ask-first', textContent: ask }), el('div', { className: 'options' }, ...buttons), verdict, skip), curtain);
  const stop = callToPlay(place, 'Your turn: take a guess');

  const before = recall(game);
  if (before) {
    mark(options.indexOf(before.said));
    open();
  }

  function choose(i) {
    write(game, { question: ask, said: options[i], answer: options[right], right: i === right });
    mark(i);
    if (i === right) burst(buttons[i]);
    else buttons[i].animate({ translate: ['0', '-7px', '6px', '-4px', '2px', '0'] }, { duration: still.matches ? 0 : 380 });
    reveal();
  }

  function mark(i) {
    buttons.forEach((button, n) => {
      button.disabled = true;
      button.classList.toggle('right', n === right);
      button.classList.toggle('missed', n === i && n !== right);
    });
    verdict.append(el('b', { textContent: i === right ? 'You called it. ' : i < 0 ? '' : 'Not this time. ' }), why);
  }

  async function reveal() {
    if (!verdict.textContent) mark(-1);
    rise([verdict]);
    await open();
    if (!first) return;
    await new Promise((resolve) => setTimeout(resolve, still.matches ? 0 : 1300)); // time to read what is there before it moves
    first(curtain);
  }

  async function open() {
    skip.remove();
    stop('Now play with it');
    curtain.append(el('div', {}, ...(await build())));
    requestAnimationFrame(() => curtain.classList.add('open'));
  }
}
