// The preparation phase: Markdown -> chunks -> (context) -> vectors -> Qdrant.

import { UserError } from '../errors.js';
import { createEmbedder } from '../llm/factory.js';
import { chunkMarkdown, estimateTokens } from './chunk.js';
import { shouldContextualize, writeContexts } from './contextualize.js';
import { sparseVector } from './lexical.js';
import * as store from './store.js';
import { config } from '../config.js';

// Work is saved every few chunks. If something fails halfway through a long document,
// uploading it again starts from there.
const BATCH = 32;

/** File name and headings are searchable too: a chunk often names its subject only there. */
function searchableText(source, { headings, context, text }) {
  return [source, headings.join(' > '), context, text].filter(Boolean).join('\n');
}

/** `source` identifies the document: ingesting the same one again replaces it. */
export async function ingestDocument(source, markdown, { contextual = config.contextual } = {}) {
  const pieces = chunkMarkdown(markdown, config.chunk.maxChars);
  if (!pieces.length) throw new UserError(422, `There’s no text to read in ${source}.`);

  const size = estimateTokens(markdown);
  const others =
    contextual.mode === 'auto' ? await store.countTokens({ except: source, limit: contextual.thresholdTokens }) : 0;
  const withContext = shouldContextualize(others + size, contextual);

  const chunks = store.assignIds(source, pieces, withContext);
  const stored = await store.storedChunks(source);
  const added = chunks.filter((chunk) => !stored.has(chunk.id));
  const embedder = createEmbedder();

  for (let i = 0; i < added.length; i += BATCH) {
    const batch = added.slice(i, i + BATCH);
    if (withContext) {
      const contexts = await writeContexts(markdown, batch);
      batch.forEach((chunk, n) => (chunk.context = contexts[n]));
    }
    const texts = batch.map((chunk) => searchableText(source, chunk));
    const vectors = await embedder.embed(texts);
    await store.saveChunks(
      source,
      batch.map((chunk, n) => ({
        ...chunk,
        tokens: estimateTokens(chunk.text),
        dense: vectors[n],
        lexical: sparseVector(texts[n]),
      })),
    );
  }

  // The old version goes away only now that the new one is stored in full.
  const current = new Set(chunks.map((chunk) => chunk.id));
  const removed = [...stored.keys()].filter((id) => !current.has(id));
  await store.movePositions(chunks.filter((c) => stored.has(c.id) && stored.get(c.id) !== c.position));
  await store.deleteChunks(removed);

  return {
    source,
    chunks: chunks.length,
    added: added.length,
    unchanged: chunks.length - added.length,
    removed: removed.length,
    contextual: withContext,
  };
}
