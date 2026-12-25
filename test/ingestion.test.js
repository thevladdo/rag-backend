import assert from 'node:assert/strict';
import { test } from 'node:test';
import { documentView, shouldContextualize } from '../server/rag/contextualize.js';
import { fileToMarkdown, urlToMarkdown } from '../server/rag/extract.js';
import { tokenize } from '../server/rag/words.js';
import { assignIds } from '../server/rag/store.js';

test('words are split the same way in every alphabet', () => {
  assert.deepEqual(tokenize('The Café, form MR-17!'), ['the', 'café', 'form', 'mr', '17']);
  assert.deepEqual(tokenize('???'), []);
});

test('ids depend on the content, not on the position', () => {
  const [a, b] = [{ headings: ['H'], text: 'a' }, { headings: ['H'], text: 'b' }];
  const before = assignIds('doc.md', [a, b], false);
  const after = assignIds('doc.md', [{ headings: [], text: 'new' }, a, b], false);
  assert.equal(after[1].id, before[0].id);
  assert.equal(after[1].position, 1);
  assert.notEqual(assignIds('other.md', [a], false)[0].id, before[0].id);
  assert.notEqual(assignIds('doc.md', [a], true)[0].id, before[0].id);
});

test('two identical paragraphs get two ids', () => {
  const same = { headings: [], text: 'same' };
  const [one, two] = assignIds('doc.md', [same, same], false);
  assert.notEqual(one.id, two.id);
});

test('contextual indexing starts above the threshold, unless it is forced', () => {
  const at = (tokens, mode) => shouldContextualize(tokens, { mode, thresholdTokens: 200_000 });
  assert.equal(at(200_000, 'auto'), false);
  assert.equal(at(200_001, 'auto'), true);
  assert.equal(at(10, 'on'), true);
  assert.equal(at(9_999_999, 'off'), false);
});

test('a long document is reduced to its opening plus the area around the chunk', () => {
  const markdown = `TITLE ${'a '.repeat(5000)}NEEDLE ${'b '.repeat(5000)}`;
  const view = documentView(markdown, 'NEEDLE', 1000);
  assert.ok(view.startsWith('TITLE'));
  assert.ok(view.includes('NEEDLE'));
  assert.ok(view.length < 1100);
  assert.equal(documentView('short', 'short', 1000), 'short');
});

test('plain text is read as UTF-8, or as old Windows text', async () => {
  assert.equal(await fileToMarkdown('a.txt', Buffer.from('café')), 'café');
  assert.equal(await fileToMarkdown('a.TXT', Buffer.from([0x63, 0x61, 0x66, 0xe9])), 'café');
});

test('unknown files and odd addresses are refused before any request', async () => {
  await assert.rejects(fileToMarkdown('run.exe', Buffer.from('')), { status: 415 });
  for (const url of ['file:///etc/passwd', 'example.com', '', undefined]) {
    await assert.rejects(urlToMarkdown(url), { status: 400 });
  }
});
