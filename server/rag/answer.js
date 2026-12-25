// The question phase: pick a strategy, gather passages, write the answer, check it.

import { config } from '../config.js';
import { UserError } from '../errors.js';
import { createChatModel } from '../llm/factory.js';
import { agentPrompt, answerPrompt, directPrompt, formatPassages, routerPrompt } from '../llm/prompts.js';
import { checkAnswer } from './grounding.js';
import { retrieve } from './retrieve.js';
import * as store from './store.js';

const strategies = { direct, search, agentic, full };
export const STRATEGIES = ['auto', ...Object.keys(strategies)];

/**
 * strategy
 *   auto     a small model reads the question and picks one of the first three below
 *   direct   no documents, for greetings and questions about the assistant
 *   search   one search, one answer
 *   agentic  the model runs the searches itself, as many as it needs up to a limit
 *   full     no search: every document goes in the prompt. Only for small collections
 */
export async function answerQuestion(question, { strategy = 'auto', ...options } = {}) {
  const chosen = strategy === 'auto' ? await route(question) : strategy;
  const { text, passages, searches } = await strategies[chosen](question, options);
  return { answer: text, strategy: chosen, searches, passages, checks: checkAnswer(text, passages, question) };
}

async function route(question) {
  const { route: chosen } = await createChatModel('fast').complete({
    system: routerPrompt.system,
    prompt: question,
    schema: routerPrompt.schema,
  });
  // Not every local model respects the schema. One search is the safe choice.
  return routerPrompt.schema.properties.route.enum.includes(chosen) ? chosen : 'search';
}

async function direct(question) {
  const text = await createChatModel('fast').complete({ system: directPrompt.system, prompt: question });
  return { text, passages: [], searches: [] };
}

async function search(question, options) {
  const found = await retrieve(question, options);
  if (!found.length) throw emptyKnowledgeBase();
  const passages = found.map((passage, i) => ({ ...passage, number: i + 1 }));
  const text = await createChatModel('answer').complete({
    system: answerPrompt.system,
    prompt: `${formatPassages(passages)}\n\n${answerPrompt.prompt(question)}`,
    effort: 'medium',
  });
  return { text, passages, searches: [question] };
}

async function agentic(question, options) {
  const { maxSearches } = config.agent;
  const passages = new Map(); // id -> passage, numbered in order of discovery
  const searches = [];

  const tool = {
    name: 'search_documents',
    description: agentPrompt.toolDescription,
    schema: {
      type: 'object',
      properties: { query: { type: 'string', description: 'What to look for, as a self-contained phrase.' } },
      required: ['query'],
      additionalProperties: false,
    },
    async run({ query }) {
      if (searches.length >= maxSearches) return 'No searches left. Answer with what you have found.';
      searches.push(String(query));
      const found = await retrieve(String(query), options);
      for (const passage of found) {
        if (!passages.has(passage.id)) passages.set(passage.id, { ...passage, number: passages.size + 1 });
      }
      return found.length ? formatPassages(found.map(({ id }) => passages.get(id))) : 'Nothing found.';
    },
  };

  const text = await createChatModel('answer').runTool({
    system: agentPrompt.system(maxSearches),
    prompt: question,
    tool,
    maxRounds: maxSearches + 2, // room for the refusal above and for the final answer
  });
  if (searches.length && !passages.size) throw emptyKnowledgeBase();
  return { text, passages: [...passages.values()], searches };
}

async function full(question) {
  const limit = config.contextual.thresholdTokens;
  if ((await store.countTokens({ limit })) > limit) {
    throw new UserError(409, `Your documents go over ${limit.toLocaleString('en')} tokens: too many to read them all at every question. Try a search instead.`);
  }
  const passages = (await store.readEverything()).map((document, i) => ({ ...document, number: i + 1 }));
  if (!passages.length) throw emptyKnowledgeBase();
  const text = await createChatModel('answer').complete({
    system: answerPrompt.system,
    context: formatPassages(passages), // identical at every question, so it is cached
    prompt: answerPrompt.prompt(question),
    effort: 'medium',
  });
  return { text, passages, searches: [] };
}

const emptyKnowledgeBase = () => new UserError(409, 'There are no documents yet. Upload one, or try the examples: npm run ingest -- eval/docs');
