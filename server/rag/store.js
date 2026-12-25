// The knowledge base: everything that talks to Qdrant.
//
// One point per chunk, with two vectors (`dense` for meaning, `lexical` for words) and a
// payload that holds the text itself.

import { createHash } from 'node:crypto';
import { QdrantClient } from '@qdrant/js-client-rest';
import { config } from '../config.js';
import { reach } from '../errors.js';

const { url, apiKey, collection: baseName } = config.qdrant;
const client = new QdrantClient({ url, apiKey, checkCompatibility: false });

// Vectors from different models cannot be compared, so each embedding model has its own
// collection. Change the model and you start empty; change it back and your documents return.
const collection = `${baseName}-${config.models.embedding.replace(/[^a-z0-9.]+/gi, '-')}`;

const PAGE = 512;
const WRITE_BATCH = 100;

const qdrant = (call) => reach('Qdrant', 'It’s the database that keeps your documents: start it with npm run services', call);

const isFrom = (source) => ({ key: 'source', match: { value: source } });

/** Until the first upload the collection does not exist: read it as empty. */
async function read(call, empty) {
  try {
    return await qdrant(call);
  } catch (error) {
    if (error.status === 404) return empty;
    throw error;
  }
}

/**
 * A chunk's id is a fingerprint of its content. Uploading the same document again finds the
 * same ids, so only the text that changed is paid for again.
 */
export function assignIds(source, chunks, contextual) {
  const seen = new Map();
  return chunks.map((chunk, position) => {
    const content = JSON.stringify([source, contextual, chunk.headings, chunk.text]);
    const copy = seen.get(content) ?? 0; // the same paragraph can appear twice in a document
    seen.set(content, copy + 1);
    const hash = createHash('sha256').update(`${content}#${copy}`).digest('hex');
    const id = hash.slice(0, 32).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
    return { ...chunk, id, position };
  });
}

async function ensureCollection(size) {
  const { exists } = await qdrant(() => client.collectionExists(collection));
  if (exists) return;
  try {
    await client.createCollection(collection, {
      vectors: { dense: { size, distance: 'Cosine' } },
      sparse_vectors: { lexical: { modifier: 'idf' } },
    });
  } catch (error) {
    if (error.status !== 409) throw error; // 409: another upload created it a moment ago
  }
  await client.createPayloadIndex(collection, { field_name: 'source', field_schema: 'keyword', wait: true });
}

/** chunks: [{ id, position, headings, text, context, tokens, dense, lexical }] */
export async function saveChunks(source, chunks) {
  if (!chunks.length) return;
  await ensureCollection(chunks[0].dense.length);
  for (let i = 0; i < chunks.length; i += WRITE_BATCH) {
    const points = chunks.slice(i, i + WRITE_BATCH).map(({ id, dense, lexical, ...payload }) => ({
      id,
      vector: { dense, lexical },
      payload: { source, ...payload },
    }));
    await qdrant(() => client.upsert(collection, { points, wait: true }));
  }
}

export async function movePositions(moved) {
  if (!moved.length) return;
  const operations = moved.map(({ id, position }) => ({ set_payload: { payload: { position }, points: [id] } }));
  await qdrant(() => client.batchUpdate(collection, { operations, wait: true }));
}

export async function deleteChunks(ids) {
  if (ids.length) await qdrant(() => client.delete(collection, { points: ids, wait: true }));
}

export async function deleteDocument(source) {
  await read(() => client.delete(collection, { filter: { must: [isFrom(source)] }, wait: true }));
}

/** Walks over the stored chunks page by page, so the caller can stop early. */
async function* scan({ filter, fields = true } = {}) {
  let offset;
  do {
    const page = await read(
      () => client.scroll(collection, { filter, offset, limit: PAGE, with_payload: fields, with_vector: false }),
      { points: [] },
    );
    yield* page.points;
    offset = page.next_page_offset;
  } while (offset);
}

/** Returns a Map of chunk id -> position. */
export async function storedChunks(source) {
  const stored = new Map();
  for await (const point of scan({ filter: { must: [isFrom(source)] }, fields: ['position'] })) {
    stored.set(point.id, point.payload.position);
  }
  return stored;
}

/** Size of the knowledge base in tokens. Stops counting past `limit`: over is over. */
export async function countTokens({ except, limit = Infinity } = {}) {
  const filter = except && { must_not: [isFrom(except)] };
  let total = 0;
  for await (const point of scan({ filter, fields: ['tokens'] })) {
    total += point.payload.tokens;
    if (total > limit) break;
  }
  return total;
}

export async function listDocuments() {
  const count = async (filter) => {
    const { hits } = await read(() => client.facet(collection, { key: 'source', filter, limit: 1000, exact: true }), { hits: [] });
    return new Map(hits.map((hit) => [hit.value, hit.count]));
  };
  const [all, plain] = await Promise.all([count(), count({ must: [{ is_empty: { key: 'context' } }] })]);
  return [...all]
    .map(([source, chunks]) => ({ source, chunks, withContext: chunks - (plain.get(source) ?? 0) }))
    .sort((a, b) => a.source.localeCompare(b.source));
}

export async function readEverything() {
  const documents = new Map();
  for await (const { payload } of scan({ fields: ['source', 'position', 'headings', 'text'] })) {
    if (!documents.has(payload.source)) documents.set(payload.source, []);
    documents.get(payload.source).push(payload);
  }
  return [...documents].sort(([a], [b]) => a.localeCompare(b)).map(([source, chunks]) => ({
    source,
    headings: [],
    text: chunks
      .sort((a, b) => a.position - b.position)
      .map((chunk) => [chunk.headings.join(' > '), chunk.text].filter(Boolean).join('\n'))
      .join('\n\n'),
  }));
}

/** Up to `limit` chunks with their dense vector. Ids are hashes, so the first ones are a random sample. */
export async function sampleVectors(limit) {
  const { points } = await read(
    () => client.scroll(collection, { limit, with_payload: ['source', 'headings'], with_vector: ['dense'] }),
    { points: [] },
  );
  return points.map(({ id, payload, vector }) => ({ id, ...payload, vector: vector.dense }));
}

/** Returns { dense, lexical }, best match first. */
export async function search({ dense, lexical }, limit) {
  const searches = [{ query: dense, using: 'dense', limit, with_payload: true }];
  // A question made only of symbols has no words to look up.
  if (lexical.indices.length) searches.push({ query: lexical, using: 'lexical', limit, with_payload: true });

  const [byMeaning, byWords] = await read(() => client.queryBatch(collection, { searches }), []);
  const toPassage = ({ id, score, payload }) => ({ id, score, ...payload });
  return {
    dense: (byMeaning?.points ?? []).map(toPassage),
    lexical: (byWords?.points ?? []).map(toPassage),
  };
}

export async function dropCollection() {
  await read(() => client.deleteCollection(collection));
}
