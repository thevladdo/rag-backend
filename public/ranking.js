// The ranking to play with, in the tour and in lesson 2. The points come from the server's fuse.js.

import { drawFusion } from './fusion.js';
import { fuseRankings } from './shared/fuse.js';
import { dial, el, ordinal } from './view.js';

// Dots in order of rank. The first by meaning is the right one, and it does not contain
// the words of the question. The others are average in one list, or in both.
const BY_MEANING = ['0-1', '1-0', '0-3', '1-2', '0-0', '3-1', '1-4', '5-2', '0-2', '2-0'];
const BY_WORDS = ['0-0', '1-2', '0-2', '1-0', '3-4', '0-3', '2-1', '4-0', '1-5', '5-0'];
const NUMBERS = new Map([...new Set([...BY_MEANING, ...BY_WORDS])].map((id, i) => [id, i + 1]));

export function rank(settings) {
  const list = (ids) => ids.map((id) => ({ id, number: NUMBERS.get(id) }));
  return fuseRankings({ dense: list(BY_MEANING), lexical: list(BY_WORDS) }, settings);
}

/** Returns the chart, the sentence that says how it went, and the two dials. */
export function rankingDemo() {
  const settings = { rrfK: 2, wordsWeight: 0.5 };
  const chart = el('div');
  const verdict = el('p', { className: 'verdict', role: 'status' });
  const update = (animate) => {
    const ranking = rank(settings);
    const place = ranking.findIndex((p) => p.number === 1) + 1;
    chart.replaceChildren(drawFusion(ranking.slice(0, 5), 10, animate));
    verdict.textContent =
      place === 1 ? 'The right chunk is on top. Well done.' : `The right chunk is now ${ordinal(place)}: chunks that appear in both rankings have overtaken it.`;
    verdict.classList.toggle('off', place !== 1);
  };
  const turn = (name) => (value) => {
    settings[name] = value;
    update(false);
  };
  update(true);
  return [
    chart,
    verdict,
    el('div', { className: 'dials' }, dial('rrfK', [0, 60], settings.rrfK, turn('rrfK')), dial('wordsWeight', [0, 2], settings.wordsWeight, turn('wordsWeight'))),
  ];
}
