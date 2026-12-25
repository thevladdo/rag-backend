// Lesson 9: eight programs, each broken in a different point. The answers, the chunks and the
// rankings come from scripts/record.js, which really broke the program eight times.

import { drawFusion } from './fusion.js';
import { load } from './games.js';
import { write } from './notebook.js';
import { burst, el, format, passageCard, revealWords, rise, still } from './view.js';

const STATIONS = {
  document: ['Documents', 'What’s in the collection'],
  cut: ['Cut', 'Where the text is split'],
  context: ['Labels', 'File name and headings on each chunk'],
  search: ['Search', 'By meaning, by exact words'],
  ranking: ['Ranking', 'How the two lists merge'],
  reading: ['Portion', 'How many chunks the model reads'],
  prompt: ['Prompt', 'What we tell the model to do'],
  model: ['Model', 'Who writes the answer'],
};

// In order of difficulty. The clues go from vague to nearly the answer.
const CASES = [
  {
    culprit: 'search',
    complaint: 'It says nobody ever wrote about guests in the residence. We did, there’s a whole section.',
    clues: [
      'The section exists. Look at what the model got instead: lab groups, booking errors, packed lunches. Somebody brought it the wrong folder.',
      'The document says “guests” and “student residences”. The question says “girlfriend” and “dorm”. Who should have noticed they mean the same thing?',
      'Open “The two rankings”. One of the two is missing altogether.',
    ],
    repair: 'The search by meaning was off, so only identical words counted, and here there were hardly any. Turn it back on and the section on guests goes straight to first place.',
  },
  {
    culprit: 'reading',
    complaint: 'We asked it to compare two libraries. It says it has never heard of the second one.',
    clues: [
      'What it says about Tessari is correct. It’s just that you can’t compare one thing.',
      'Look at “What it read”. Does it seem like a lot to you?',
      'The other library came second. Second place, here, stays outside.',
    ],
    repair: 'The model read one chunk, and a comparison needs two. With five the Corvina hours come in as well. Mind you, more isn’t always better: every extra chunk is something else to get confused by.',
  },
  {
    culprit: 'document',
    complaint: 'A student paid 60 euros and got told off: this year it’s 85.',
    clues: [
      'The answer copies the passage word for word. The model did its homework.',
      'Look at the name of the file it quotes. Which year are we in?',
      'Count the documents in “Settings”. There should be 18.',
    ],
    repair: 'The new regulations had never been uploaded. RAG doesn’t know what it doesn’t have, so it answered from last year’s, with a perfect citation. With both files in there it gives you both figures, year by year.',
  },
  {
    culprit: 'context',
    complaint: 'It threatens Corvina readers with a fine. Corvina doesn’t have fines.',
    clues: [
      'The 50 cents a day are real. They belong to the other library.',
      'Read chunks 1 and 3 as if you’d found them on the street. Which library are they from?',
      'Under every chunk there should be a file name and a title. See any?',
    ],
    repair: 'The chunks had lost their labels, and two libraries with different rules became two anonymous paragraphs. The right one was first in the ranking, too. With file name and headings back on, the model knows who’s talking.',
  },
  {
    culprit: 'cut',
    complaint: 'It says 290 euros for a shared room. That’s what you pay to sleep alone.',
    clues: [
      'Right document, right table, right row. Wrong column.',
      'Try to read the first chunk without thinking about the rest. Which column is 290 in?',
      'The first chunk begins halfway through the header of the table. How did it end up like that?',
    ],
    repair: 'The text was cut every 260 characters, come what may, and the blade went through the header of the table. The model saw a row of prices and guessed the column. Cut at the headings, the table stays in one piece.',
  },
  {
    culprit: 'ranking',
    complaint: 'It can’t find the bike rental. And yet one of the two searches had it in first place.',
    clues: [
      'The rental is in the documents, and searching by meaning finds it at once. Then somebody loses it on the way.',
      'Look at who made it to the top five. Nobody is good at both, but every one of them shows up in both rankings.',
      'Look at k in “Settings”, and at how much the exact words weigh.',
    ],
    repair: 'k was at 60 and exact words counted as much as meaning: the textbook values, by the way. First place in one ranking was worth less than two so-so places. With k at 2 and half the weight for words, a clear winner stays a winner.',
  },
  {
    culprit: 'prompt',
    complaint: 'It’s selling season tickets for a swimming pool. We don’t have a swimming pool.',
    clues: [
      'None of the chunks mentions a pool, so the search did what it could. The figure comes from somewhere else.',
      'The documents are the usual ones, and so is the model. What changed is what we told it.',
      'Open “Prompt” and try to follow the instructions to the letter. How would you say “I don’t know”?',
    ],
    repair: 'The prompt wanted a price and nothing else, so “I don’t know” wasn’t among the possible answers. It took a few attempts: most times the model refused anyway, and now and then a price came out of nowhere. Ours tells it to say when something is missing.',
  },
  {
    culprit: 'model',
    complaint: 'It mixes up two years and gives a single price. The right one was before its eyes.',
    clues: [
      'Look at the chunks: right files, both years, right order. Whoever found them did a good job.',
      'Documents, cut, labels, search, portion, prompt: all as they should be. Who’s left?',
      'Check who’s answering, in “Settings”.',
    ],
    repair: 'Everything arrived where it should, and then a model of 0.8 billion parameters read it. One of 4 billion, with the same chunks and the same prompt, sorts the two years out. Changing the model is the first thing everybody tries. In eight cases, it was the solution once.',
  },
];

export async function faultLab() {
  const recorded = await load('faults');
  let current = 0;
  let tries = 0;

  const counter = el('small');
  const question = el('p', { className: 'bubble' });
  const answer = el('div', { className: 'reply' });
  const state = el('span', { className: 'state' });
  const evidence = el('div', { className: 'evidence' });
  const verdict = el('p', { className: 'verdict', role: 'status' });
  const next = el('button', { type: 'button', className: 'chip go', textContent: 'Next case', on: { click: () => open(current + 1) } });
  const after = el('div', { className: 'row' });
  const compare = el('button', { type: 'button', className: 'chip', on: { click: () => show(state.classList.contains('fine') ? 'broken' : 'repaired') } });
  const token = el('i', { className: 'token', ariaHidden: 'true' });
  const stations = Object.entries(STATIONS).map(([name, [label, help]]) => el('button', { type: 'button', className: 'station', on: { click: () => accuse(name) } }, el('i', { ariaHidden: 'true' }), el('b', { textContent: label }), el('small', { textContent: help })));
  const stationOf = (name) => stations[Object.keys(STATIONS).indexOf(name)];
  const rail = el('div', { className: 'rail' }, token, ...stations);

  const views = {
    'What it read': ({ passages }) => passages.map((passage) => passageCard(passage)),
    'The two rankings': ({ passages }) => [drawFusion(passages, 30)],
    Settings: ({ settings }) => [el('dl', { className: 'settings-list' }, ...Object.entries(settings).map(([name, value]) => el('div', {}, el('dt', { textContent: name }), el('dd', { textContent: value }))))],
    Prompt: ({ system }) => [el('pre', { textContent: system })],
  };
  let view = Object.keys(views)[0];
  let run; // the recording on the page, broken or repaired
  const tabs = Object.keys(views).map((name) => el('button', { type: 'button', className: 'chip', textContent: name, on: { click: () => look(name) } }));

  function look(name) {
    view = name;
    for (const tab of tabs) tab.ariaPressed = tab.textContent === name;
    evidence.replaceChildren(...views[name](run));
    rise([...evidence.children], 0, 50);
  }

  function show(name) {
    run = recorded.cases[CASES[current].culprit][name];
    state.textContent = name === 'broken' ? 'Broken' : 'Repaired';
    state.classList.toggle('fine', name === 'repaired');
    compare.textContent = name === 'broken' ? 'See it repaired' : 'See it broken again';
    answer.replaceChildren(...format(run.answer, { onCite: () => look('What it read'), onFocus: () => {} }));
    revealWords(answer, 150);
    look(view);
  }

  function open(index) {
    current = index;
    tries = 0;
    view = Object.keys(views)[0];
    counter.textContent = `Case ${index + 1} of ${CASES.length}`;
    question.textContent = recorded.cases[CASES[index].culprit].question;
    for (const station of stations) {
      station.disabled = false;
      station.classList.remove('right', 'missed');
    }
    token.style.opacity = 0;
    after.replaceChildren();
    verdict.classList.remove('off');
    verdict.textContent = CASES[index].complaint;
    show('broken');
    rise([question, verdict]);
  }

  async function accuse(name) {
    const { culprit, clues, repair } = CASES[current];
    const station = stationOf(name);
    tries++;
    if (name !== culprit) {
      station.disabled = true;
      station.classList.add('missed');
      if (!still.matches) station.animate({ translate: ['0', '-7px', '6px', '-4px', '2px', '0'] }, 380);
      verdict.classList.add('off');
      verdict.replaceChildren(el('b', { textContent: `Not the ${STATIONS[name][0].toLowerCase()}. ` }), clues[Math.min(tries, clues.length) - 1]);
      return;
    }
    write(`fault-${culprit}`, {
      question: `Which part broke? “${question.textContent}”`,
      said: tries === 1 ? STATIONS[culprit][0] : `${STATIONS[culprit][0]}, at attempt ${tries}`,
      answer: `${STATIONS[culprit][0]}. ${repair}`,
      right: tries === 1,
    });
    for (const other of stations) other.disabled = true;
    await travel(station);
    station.classList.add('right');
    burst(station);
    verdict.classList.remove('off');
    verdict.replaceChildren(el('b', { textContent: tries === 1 ? 'Found, at the first try. ' : 'Found. ' }), repair);
    show('repaired');
    rise([verdict]);
    after.replaceChildren(...(current < CASES.length - 1 ? [next] : []), compare);
  }

  /** The question runs along the pipeline and stops where the fault was. */
  async function travel(station) {
    if (still.matches) return;
    const stops = stations.slice(0, stations.indexOf(station) + 1).map((stop) => `${stop.offsetLeft + stop.firstChild.offsetLeft}px ${stop.offsetTop + stop.firstChild.offsetTop}px`);
    token.style.opacity = 1;
    token.style.translate = stops.at(-1);
    await token.animate({ translate: [stops[0], ...stops] }, { duration: 260 + stops.length * 130, easing: 'cubic-bezier(.5,0,.2,1)' }).finished;
  }

  open(0);
  return [
    el('div', { className: 'case-head' }, counter, question),
    el('div', { className: 'answer-head' }, state, answer),
    verdict,
    rail,
    after,
    el('div', { className: 'row' }, ...tabs),
    evidence,
  ];
}
