// The search phase: question -> two rankings -> one ranking -> the passages to read.

import { config } from '../config.js';
import { createChatModel, createEmbedder } from '../llm/factory.js';
import { formatPassages, rerankPrompt } from '../llm/prompts.js';
import { fuseRankings } from './fuse.js';
import { sparseVector } from './lexical.js';
import * as store from './store.js';

/**
 * Returns passages, best first. `ranks` records the position each one had at every step,
 * so the interface can show why it was chosen.
 */
export async function retrieve(question, { hybrid = true, rerank = false, ...overrides } = {}) {
  const settings = { ...config.retrieval, ...overrides };
  const [dense] = await createEmbedder().embed([question]);
  const rankings = await store.search({ dense, lexical: sparseVector(question) }, settings.candidates);
  if (!hybrid) delete rankings.lexical;

  let passages = fuseRankings(rankings, settings);
  if (rerank) passages = await rerankPassages(question, passages.slice(0, settings.candidates));
  return passages.slice(0, settings.topK);
}

/**
 * The searches compare the question with each passage from a distance, through vectors made in
 * advance. A reranker reads question and passages together: slower, and much better at telling
 * "right topic" from "right answer". That is why it only sees the few that got this far.
 */
async function rerankPassages(question, passages) {
  if (passages.length < 2) return passages;
  const { ranking } = await createChatModel('fast').complete({
    system: rerankPrompt.system,
    prompt: `${formatPassages(passages.map((p, i) => ({ ...p, number: i + 1 })))}\n\n${rerankPrompt.prompt(question)}`,
    schema: rerankPrompt.schema,
  });
  return applyRanking(passages, ranking);
}

/** The model may repeat a number, invent one or forget some. Forgotten passages go last, in the old order. */
export function applyRanking(passages, ranking) {
  const chosen = new Set(ranking.map((number) => passages[number - 1]).filter(Boolean));
  const ordered = [...chosen, ...passages.filter((passage) => !chosen.has(passage))];
  return ordered.map((passage, i) => ({ ...passage, ranks: { ...passage.ranks, reranked: i + 1 } }));
}
