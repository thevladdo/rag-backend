// The whole application against a real Qdrant (npm run services) and fake models.

import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { startFakeModels } from './fake-models.js';

const fake = await startFakeModels();
Object.assign(process.env, {
  QDRANT_COLLECTION: `rag-test-${process.pid}`,
  OPENAI_API_KEY: 'fake',
  OPENAI_BASE_URL: `${fake.url}/v1`,
  ANTHROPIC_API_KEY: 'fake',
  ANTHROPIC_BASE_URL: fake.url,
  ANSWER_MODEL: 'openai:answer-model',
  FAST_MODEL: 'openai:fast-model',
  EMBEDDING_MODEL: 'openai:embedding-model',
  DOCLING_URL: 'http://127.0.0.1:65534', // nothing listens there
});
const { app } = await import('../../server/app.js');
const { config } = await import('../../server/config.js');
const { ingestDocument } = await import('../../server/rag/ingest.js');
const store = await import('../../server/rag/store.js');

const LIBRARY = '# Library\n## Opening hours\nThe library opening hours are 8:00 to 22:00.\n## Loans\nA loan lasts 30 days.';
const LAB = '# Lab\n## Fee\nThe lab fee is 40 euro.';

let server;
let base;
before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await store.dropCollection();
  server.close();
  fake.close();
});
beforeEach(async () => {
  await store.dropCollection();
  Object.assign(fake, { route: 'search', ranking: [], failEmbeddings: false });
  fake.requests.length = 0;
  Object.assign(config.models, { answer: 'openai:answer-model', fast: 'openai:fast-model' });
});

const call = async (path, options) => {
  const response = await fetch(base + path, options);
  return { status: response.status, body: response.status === 204 ? null : await response.json() };
};
const upload = (files) => {
  const form = new FormData();
  for (const [name, text] of Object.entries(files)) form.append('files', new Blob([text]), name);
  return call('/api/upload', { method: 'POST', body: form });
};
const ask = (body, headers) =>
  call('/api/rag', { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

test('before the first upload the list is empty and a question explains what to do', async () => {
  assert.deepEqual((await call('/api/documents')).body, { documents: [] });
  for (const strategy of ['search', 'agentic', 'full']) {
    const { status, body } = await ask({ query: 'hours?', strategy });
    assert.equal(status, 409, strategy);
    assert.match(body.error, /no documents yet/);
  }
});

test('upload, ask, get an answer with the passages it came from', async () => {
  const { status, body } = await upload({ 'library.md': LIBRARY, 'café.md': LAB });
  assert.equal(status, 200);
  assert.deepEqual(body.errors, []);
  assert.deepEqual((await call('/api/documents')).body.documents, [
    { source: 'café.md', chunks: 1, withContext: 0 },
    { source: 'library.md', chunks: 2, withContext: 0 },
  ]);

  const answer = (await ask({ query: 'What are the library opening hours?' })).body;
  assert.equal(answer.strategy, 'search');
  assert.equal(answer.answer, 'Until 22:00 [1].');
  assert.deepEqual(answer.passages[0].headings, ['Library', 'Opening hours']);
  assert.equal(answer.passages[0].number, 1);
  assert.equal(answer.passages[0].ranks.dense, 1);
  assert.equal(answer.passages[0].ranks.lexical, 1);
  assert.deepEqual(answer.checks, { cited: [1], invalidCitations: [], unsupportedNumbers: [] });
});

test('uploading again only pays for the text that changed', async () => {
  await upload({ 'library.md': LIBRARY });
  fake.requests.length = 0;
  assert.deepEqual((await upload({ 'library.md': LIBRARY })).body.documents[0], {
    source: 'library.md', chunks: 2, added: 0, unchanged: 2, removed: 0, contextual: false,
  });
  assert.equal(fake.requests.length, 0);

  const edited = `# Library\n## News\nWe moved.\n${LIBRARY.slice(10).replace('30 days', '45 days')}`;
  const { added, unchanged, removed } = (await upload({ 'library.md': edited })).body.documents[0];
  assert.deepEqual({ added, unchanged, removed }, { added: 2, unchanged: 1, removed: 1 });
  assert.equal(fake.sent('/v1/embeddings').flatMap((r) => r.input).length, 2);

  const [document] = await store.readEverything();
  assert.ok(!document.text.includes('30 days'));
  assert.ok(document.text.indexOf('We moved') < document.text.indexOf('opening hours are')); // reading order
});

test('if the new version cannot be stored, the old one stays', async () => {
  await upload({ 'library.md': LIBRARY });
  fake.failEmbeddings = true;
  const { status, body } = await upload({ 'library.md': LIBRARY.replace('30 days', '45 days') });
  assert.equal(status, 500);
  assert.equal(body.errors[0].source, 'library.md');
  assert.ok((await store.readEverything())[0].text.includes('30 days'));
});

test('one bad file does not cancel the others, and is reported', async () => {
  const { status, body } = await upload({ 'lab.md': LAB, 'virus.exe': 'x', 'empty.md': '---', 'scan.pdf': '%PDF' });
  assert.equal(status, 200);
  assert.deepEqual(body.documents.map((d) => d.source), ['lab.md']);
  assert.deepEqual(body.errors.map((e) => [e.source, e.status]), [['virus.exe', 415], ['empty.md', 422], ['scan.pdf', 503]]);
  assert.match(body.errors[2].error, /npm run services:all/);
  assert.equal((await upload({ 'virus.exe': 'x' })).status, 415);
});

test('a deleted document is gone', async () => {
  await upload({ 'library.md': LIBRARY, 'a é?.md': LAB });
  assert.equal((await call(`/api/documents/${encodeURIComponent('a é?.md')}`, { method: 'DELETE' })).status, 204);
  assert.deepEqual((await call('/api/documents')).body.documents.map((d) => d.source), ['library.md']);
});

test('auto follows the router, and falls back to search if the reply makes no sense', async () => {
  await upload({ 'library.md': LIBRARY });
  for (const [route, expected] of [['direct', 'direct'], ['agentic', 'agentic'], ['nonsense', 'search']]) {
    fake.route = route;
    assert.equal((await ask({ query: 'hours' })).body.strategy, expected);
  }
  fake.requests.length = 0;
  await ask({ query: 'hours', strategy: 'search' });
  assert.equal(fake.sent('/v1/responses').length, 1); // no router when the strategy is given
});

for (const provider of ['openai', 'anthropic']) {
  test(`${provider}: agentic searches more than once, and passage numbers never change`, async () => {
    config.models.answer = `${provider}:answer-model`;
    await upload({ 'library.md': LIBRARY, 'lab.md': LAB });
    const { status, body } = await ask({ query: 'Hours and fee?', strategy: 'agentic' });
    assert.equal(status, 200);
    assert.deepEqual(body.searches, fake.queries);
    assert.deepEqual(body.passages.map((p) => p.number), body.passages.map((_, i) => i + 1));
    assert.equal(new Set(body.passages.map((p) => p.id)).size, body.passages.length);

    const sent = JSON.stringify(fake.requests.at(-1).body).replaceAll('\\', '');
    for (const { number, source } of body.passages) assert.ok(sent.includes(`number="${number}" source="${source}"`));
  });

  test(`${provider}: full sends every document and no search`, async () => {
    config.models.answer = `${provider}:answer-model`;
    await upload({ 'library.md': LIBRARY, 'lab.md': LAB });
    fake.requests.length = 0;
    const { body } = await ask({ query: 'Hours?', strategy: 'full' });
    assert.deepEqual(body.passages.map((p) => p.source), ['lab.md', 'library.md']);
    assert.equal(fake.sent('/v1/embeddings').length, 0);
    const [sent] = fake.requests;
    assert.ok(JSON.stringify(sent.body).includes('A loan lasts 30 days'));
    if (provider === 'anthropic') assert.deepEqual(sent.body.messages[0].content[0].cache_control, { type: 'ephemeral' });
  });

  test(`${provider}: generated context helps the search and never reaches the answer`, async () => {
    Object.assign(config.models, { answer: `${provider}:answer-model`, fast: `${provider}:fast-model` });
    const result = await ingestDocument('library.md', LIBRARY, { contextual: { ...config.contextual, mode: 'on' } });
    assert.equal(result.contextual, true);
    assert.ok(fake.sent('/v1/embeddings')[0].input.every((text) => text.includes('GENERATED CONTEXT')));
    assert.deepEqual((await call('/api/documents')).body.documents, [{ source: 'library.md', chunks: 2, withContext: 2 }]);

    fake.requests.length = 0;
    const { body } = await ask({ query: 'zebra', strategy: 'search' }); // a word that only the context has
    assert.ok(body.passages[0].ranks.lexical);
    const path = provider === 'openai' ? '/v1/responses' : '/v1/messages';
    assert.ok(!JSON.stringify(fake.sent(path)).includes('GENERATED CONTEXT'));
  });
}

test('the reranker decides the final order', async () => {
  await upload({ 'library.md': LIBRARY, 'lab.md': LAB });
  const plain = (await ask({ query: 'library hours', strategy: 'search' })).body.passages;
  fake.ranking = [plain.length];
  const reranked = (await ask({ query: 'library hours', strategy: 'search', rerank: true })).body.passages;
  assert.equal(reranked[0].id, plain.at(-1).id);
  assert.equal(reranked[0].ranks.reranked, 1);
});

test('the retrieval settings can change at every question', async () => {
  await upload({ 'library.md': LIBRARY, 'lab.md': LAB });
  const { retrieval, limits } = (await call('/api/settings')).body;
  assert.deepEqual(Object.keys(limits), Object.keys(retrieval));
  assert.equal((await ask({ query: 'library hours', strategy: 'search', topK: 1 })).body.passages.length, 1);
  const { passages } = (await ask({ query: 'library hours', strategy: 'search', hybrid: false })).body;
  assert.ok(passages.every((p) => p.ranks.lexical === undefined));
  for (const wrong of [{ topK: 0 }, { topK: '3' }, { rrfK: 101 }, { candidates: null }, { constructor: 1 }]) {
    assert.equal((await ask({ query: 'hours', ...wrong })).status, 400, JSON.stringify(wrong));
  }
});

test('wrong requests get a clear answer', async () => {
  assert.equal((await ask({})).status, 400);
  assert.equal((await ask({ query: '  ' })).status, 400);
  assert.equal((await ask({ query: 'x', strategy: 'constructor' })).status, 400);
  assert.equal((await call('/api/upload', { method: 'POST' })).status, 400);
  assert.equal((await call('/api/crawl', { method: 'POST' })).status, 400);
  const broken = await call('/api/rag', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' });
  assert.equal(broken.status, 400);
});

test('another web site cannot use the API through your browser', async () => {
  const { status } = await ask({ query: 'hours' }, { 'Sec-Fetch-Site': 'cross-site' });
  assert.equal(status, 403);
});
