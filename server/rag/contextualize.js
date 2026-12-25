// Step 3 of ingestion, optional: a model writes a line or two that says what each chunk is about.
//
// A chunk is cut away from the paragraph that gave it meaning. "The deadline moves to 15 May"
// matches no question about a specific exam. Adding "Exam rules for 2026/27, thesis submission"
// before computing the vectors makes it findable.
//
// The generated lines are used for searching only. They never reach the answering model:
// a mistake there would become a "fact" with a citation.

import { config } from '../config.js';
import { createChatModel } from '../llm/factory.js';
import { contextPrompt } from '../llm/prompts.js';

/** One call per chunk, so it has to earn its cost: see `contextual` in config.js. */
export function shouldContextualize(corpusTokens, { mode, thresholdTokens } = config.contextual) {
  if (mode === 'on') return true;
  if (mode === 'off') return false;
  return corpusTokens > thresholdTokens;
}

/** Returns one context per chunk, in the same order. */
export async function writeContexts(markdown, chunks) {
  const model = createChatModel('fast');
  const write = ({ headings, text }) =>
    model.complete({
      system: contextPrompt.system,
      // The same document for every chunk: this is the part the provider caches.
      context: contextPrompt.context(documentView(markdown, text)),
      prompt: contextPrompt.prompt([...headings, text].join('\n')),
    });

  // The first call goes alone, so the others find the document already in the cache.
  const contexts = [await write(chunks[0])];
  for (let i = 1; i < chunks.length; i += config.contextual.concurrency) {
    contexts.push(...(await Promise.all(chunks.slice(i, i + config.contextual.concurrency).map(write))));
  }
  return contexts;
}

/** The whole document if it is short enough, otherwise its opening plus the area around the chunk. */
export function documentView(markdown, text, maxChars = config.contextual.maxDocumentChars) {
  if (markdown.length <= maxChars) return markdown;
  const half = Math.floor(maxChars / 2);
  // A chunk cut from a table or a long paragraph is not a literal copy, so look for its last line.
  const position = markdown.indexOf(text.split('\n').at(-1));
  const start = Math.max(half, position - Math.floor(half / 2));
  return `${markdown.slice(0, half)}\n[...]\n${markdown.slice(start, start + half)}`;
}
