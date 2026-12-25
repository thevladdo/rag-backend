// Stands in for the server in the online version. The answers were recorded with scripts/record.js.
// The ranking is not: the browser merges the two lists again whenever you move a slider.

import { fuseRankings } from './shared/fuse.js';

const { models, retrieval, limits, documents, points, chunks, questions } = await (await fetch('recorded/questions.json')).json();

export { chunks, points, questions };

const paths = {
  '/api/documents': () => ({ documents }),
  '/api/map': () => ({ points }),
  '/api/settings': () => ({ models, retrieval, limits }),
  '/api/rag': reply,
};
export const answer = (path, { body = '{}' } = {}) => paths[path](JSON.parse(body));

function reply({ query, strategy, hybrid, candidates, topK, ...weights }) {
  const { replies, rankings } = questions.find(({ question }) => question === query);
  const recorded = replies[strategy];
  const passages = recorded.passages.map((passage) => ({ ...chunks[passage.id], ...passage }));
  if (strategy !== 'search') return { ...recorded, passages };

  const list = (ids) => ids.slice(0, candidates).map((id) => ({ id, ...chunks[id] }));
  const ranking = fuseRankings({ dense: list(rankings.dense), ...(hybrid && { lexical: list(rankings.lexical) }) }, weights).slice(0, topK);
  // A chunk keeps the number the answer knows it by. The ones the model never saw come after.
  const numbers = new Map(passages.map(({ id, number }) => [id, number]));
  for (const { id } of ranking) if (!numbers.has(id)) numbers.set(id, numbers.size + 1);
  const read = ranking.map((passage) => ({ ...passage, number: numbers.get(passage.id) }));
  return { ...recorded, passages: read, lost: recorded.checks.cited.filter((number) => !read.some((passage) => passage.number === number)) };
}
