import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chunkMarkdown as chunk } from '../server/rag/chunk.js';

const chunkMarkdown = (markdown, maxChars = 1200) => chunk(markdown, maxChars);

test('a chunk remembers the headings above it, and forgets those of a closed section', () => {
  const chunks = chunkMarkdown('# Rules\nintro\n## Exams\n### Oral\nbring an ID\n## Fees\npay by May');
  assert.deepEqual(chunks, [
    { headings: ['Rules'], text: 'intro' },
    { headings: ['Rules', 'Exams', 'Oral'], text: 'bring an ID' },
    { headings: ['Rules', 'Fees'], text: 'pay by May' },
  ]);
});

test('short paragraphs of the same section stay together', () => {
  assert.equal(chunkMarkdown('# A\none\n\ntwo\n\nthree').length, 1);
});

test('no chunk is longer than the limit', () => {
  const samples = {
    prose: 'This sentence is here to take up room. '.repeat(60),
    'one endless word': 'x'.repeat(900),
    table: `| a | b |\n|---|---|\n${'| cell | cell |\n'.repeat(80)}`,
    code: `\`\`\`js\n${'call(1);\n'.repeat(80)}\`\`\``,
  };
  for (const [name, text] of Object.entries(samples)) {
    const chunks = chunkMarkdown(text, 200);
    assert.ok(chunks.length > 1, name);
    for (const chunk of chunks) assert.ok(chunk.text.length <= 200, `${name}: ${chunk.text.length}`);
  }
});

test('a long table is cut between rows, and every piece repeats the header', () => {
  const rows = Array.from({ length: 30 }, (_, i) => `| Room ${i} | ${i * 10} |`);
  const chunks = chunkMarkdown(`| Room | Seats |\n|---|---|\n${rows.join('\n')}`, 200);
  for (const { text } of chunks) assert.ok(text.startsWith('| Room | Seats |\n|---|---|\n'));
  const found = chunks.flatMap(({ text }) => text.split('\n').slice(2));
  assert.deepEqual(found, rows);
});

test('a cut paragraph repeats its last sentence, and loses no word', () => {
  const sentences = Array.from({ length: 12 }, (_, i) => `Rule number ${i} is short.`);
  const [first, second] = chunkMarkdown(sentences.join(' '), 120);
  const last = first.text.match(/Rule number \d+ is short\.$/)[0];
  assert.ok(second.text.startsWith(last));
  const all = chunkMarkdown(sentences.join(' '), 120).map((c) => c.text).join(' ');
  for (const sentence of sentences) assert.ok(all.includes(sentence));
});

test('a # inside a code block is a comment, not a heading', () => {
  const [chunk, ...rest] = chunkMarkdown('# Setup\n```sh\n# install\nnpm ci\n```');
  assert.deepEqual(chunk.headings, ['Setup']);
  assert.ok(chunk.text.includes('# install'));
  assert.equal(rest.length, 0);
});

test('Windows line endings and characters outside the basic range survive', () => {
  assert.deepEqual(chunkMarkdown('# T\r\none\r\ntwo')[0], { headings: ['T'], text: 'one\ntwo' });
  const emoji = chunkMarkdown('🎓'.repeat(300) + 'a', 100).map((c) => c.text).join('');
  assert.ok(!/\p{Surrogate}/u.test(emoji));
});

test('text without a single letter or digit gives no chunks', () => {
  assert.deepEqual(chunkMarkdown('\n---\n\n***\n'), []);
  assert.deepEqual(chunkMarkdown(''), []);
});
