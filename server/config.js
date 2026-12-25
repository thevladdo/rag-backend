// The best values depend on your documents and your models. Change them in .env, run
// `npm run eval` and compare. The retrieval ones also have a slider on the page.

const env = process.env;

function number(name, fallback) {
  const value = env[name] ? Number(env[name]) : fallback;
  if (!Number.isFinite(value) || value < 0) throw new Error(`${name} in .env must be a positive number, not "${env[name]}".`);
  return value;
}

export const config = {
  server: {
    // Loopback only: the API has no login, so it must not be reachable from the network.
    host: env.HOST || '127.0.0.1',
    // Not 5000: macOS already uses it for AirPlay.
    port: number('PORT', 5001),
  },

  upload: {
    maxFiles: 10,
    maxBytesPerFile: 50 * 1024 * 1024,
  },

  // One model per job, written as "provider:model". See server/llm/factory.js.
  models: {
    answer: env.ANSWER_MODEL || 'openai:gpt-6-luna', // writes the answer the user reads
    fast: env.FAST_MODEL || 'openai:gpt-6-luna', // routes, reranks, writes chunk context
    embedding: env.EMBEDDING_MODEL || 'openai:text-embedding-3-small',
  },

  chunk: {
    // About 300 tokens. This is the maximum: a short section stays a short chunk.
    maxChars: number('CHUNK_MAX_CHARS', 1200),
  },

  contextual: {
    // auto: on once the knowledge base grows past `thresholdTokens`. Or force it: on | off.
    mode: env.CONTEXTUAL_INDEXING || 'auto',
    // Below this size Anthropic suggests skipping retrieval and sending everything to the model:
    // https://www.anthropic.com/engineering/contextual-retrieval
    thresholdTokens: number('CONTEXTUAL_THRESHOLD_TOKENS', 200_000),
    // Longer documents are cut to their opening plus the area around the chunk.
    maxDocumentChars: 60_000,
    concurrency: 4,
  },

  retrieval: {
    candidates: number('CANDIDATES', 30), // taken from each ranking before fusion
    topK: number('TOP_K', 8), // passages the answering model reads
    // Rank fusion, see server/rag/fuse.js. The original paper uses k = 60, for lists of a
    // thousand results. With 30, that makes place 1 and place 30 worth almost the same.
    rrfK: number('RRF_K', 2),
    // How much the exact-words ranking counts. 0 ignores it, 1 is the same as meaning.
    wordsWeight: number('WORDS_WEIGHT', 0.5),
  },

  agent: {
    maxSearches: number('MAX_SEARCHES', 5),
  },

  qdrant: {
    url: env.QDRANT_URL || 'http://localhost:6333',
    apiKey: env.QDRANT_API_KEY || undefined,
    collection: env.QDRANT_COLLECTION || 'rag',
  },

  docling: {
    url: env.DOCLING_URL || 'http://localhost:8000',
  },

  crawler: {
    url: env.CRAWLER_URL || 'http://localhost:11235',
    token: env.CRAWL4AI_API_TOKEN || 'local-dev-token',
  },
};

// What a single request may ask for: [lowest, highest].
export const retrievalLimits = {
  candidates: [1, 100],
  topK: [1, 30],
  rrfK: [0, 100],
  wordsWeight: [0, 2],
};
