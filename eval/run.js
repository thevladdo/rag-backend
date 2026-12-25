// Measures the search phase: does the passage that answers a question reach the model?
//
//   npm run eval                    meaning only, against meaning + exact words
//   npm run eval -- --rerank        adds a third row, with the reranker (one model call per question)
//   npm run eval -- --contextual    indexes again with contextual lines (one model call per chunk)
//   npm run eval -- --misses        lists the questions that were not answered
//
// It writes to its own collection and deletes it at the end. Your documents are not touched.

import { parseArgs } from 'node:util';
import { loadDataset } from './dataset.js';
import { score } from './score.js';

process.env.QDRANT_COLLECTION = 'rag-eval'; // before config.js is loaded
const { config } = await import('../server/config.js');
const { ingestDocument } = await import('../server/rag/ingest.js');
const { retrieve } = await import('../server/rag/retrieve.js');
const { dropCollection } = await import('../server/rag/store.js');

const { values: flags } = parseArgs({
  options: { rerank: { type: 'boolean' }, contextual: { type: 'boolean' }, misses: { type: 'boolean' } },
});

const { documents, questions } = await loadDataset();
const variants = {
  'meaning only': { hybrid: false },
  'hybrid': {},
  ...(flags.rerank && { 'hybrid + rerank': { rerank: true } }),
};

console.log(`${documents.size} documents, ${questions.length} questions`);
console.log(`embedding: ${config.models.embedding}${flags.rerank || flags.contextual ? `, fast: ${config.models.fast}` : ''}\n`);

const table = {};
try {
  await dropCollection(); // leftovers of a run that was interrupted
  await measure('');
  if (flags.contextual) await measure('contextual, ');
} finally {
  await dropCollection();
}
console.table(table);
console.log('recall@k: share of questions whose passage is among the first k.');
console.log('MRR: 1 if the passage is first, 1/2 if second, 1/3 if third, and so on, averaged.');
console.log('The other columns are recall@5 for each kind of question.');

async function measure(label) {
  const contextual = { ...config.contextual, mode: label ? 'on' : 'off' };
  let chunks = 0;
  for (const [source, markdown] of documents) {
    process.stdout.write(`\r\x1b[Kindexing ${source}`);
    chunks += (await ingestDocument(source, markdown, { contextual })).chunks;
  }
  process.stdout.write(`\r\x1b[K${label || 'plain, '}${chunks} chunks\n`);

  for (const [name, options] of Object.entries(variants)) {
    const positions = [];
    for (const { question, expect, source } of questions) {
      const passages = await retrieve(question, options);
      positions.push(passages.findIndex((p) => p.source === source && p.text.includes(expect)) + 1); // 0: not found
    }
    table[label + name] = score(questions, positions);
    if (flags.misses) {
      console.log(`\n${label}${name}, not in the first ${config.retrieval.topK}:`);
      questions.forEach((q, i) => positions[i] || console.log(`  [${q.group}] ${q.question}`));
    }
  }
}
