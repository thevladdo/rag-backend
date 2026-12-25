// The prompt asks the model to cite its sources and to copy figures exactly, and sometimes it
// does not. These checks find out without calling a model again.

const CITATION = /\[(\d+(?:\s*,\s*\d+)*)\]/g;
const NUMBER = /\d+(?:[.,:]\d+)*/g; // 1,250.5 and 09:30 are one figure each

/**
 * Returns
 *   cited              numbers of the passages the answer cites
 *   invalidCitations   citations of passages that do not exist
 *   unsupportedNumbers figures found neither in the passages nor in the question. Some are
 *                      legitimate (a difference the model worked out), so this is a warning.
 */
export function checkAnswer(answer, passages, question = '') {
  const numbers = [...answer.matchAll(CITATION)].flatMap(([, list]) => list.split(',').map(Number));
  const known = new Set(passages.map((passage) => passage.number));
  const cited = [...new Set(numbers)];

  const evidence = [question, ...passages.map((p) => [p.source, ...p.headings, p.text].join('\n'))].join('\n');
  const supported = new Set((evidence.match(NUMBER) ?? []).map(normalize));
  const prose = answer.replace(CITATION, '').replace(/^\s*\d+[.)]\s/gm, ''); // without citations and list numbers

  return {
    cited: cited.filter((n) => known.has(n)),
    invalidCitations: cited.filter((n) => !known.has(n)),
    unsupportedNumbers: [...new Set(prose.match(NUMBER) ?? [])].filter((n) => !supported.has(normalize(n))),
  };
}

// "11.4" and "11,4" are the same figure in two languages, "09:30" and "9:30" the same time.
// shortcut: "1.14" also equals "11.4" here. Parse numbers by locale if that ever hides a mistake.
function normalize(number) {
  return number.replace(/[.,:]/g, '').replace(/^0+(?=\d)/, '');
}
