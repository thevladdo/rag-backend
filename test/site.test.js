import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { buildSite } from '../scripts/build-site.js';

// GitHub Pages serves it under /rag-backend/, so an address that starts with / would get lost.
test('in the online version every link, file and import exists, under any address', async (t) => {
  const folder = await mkdtemp(path.join(os.tmpdir(), 'rag-site-'));
  t.after(() => rm(folder, { recursive: true }));
  await buildSite(folder);

  const exists = async (from, target) => {
    const file = path.join(folder, path.dirname(from), target.replace(/[#?].*/, ''));
    assert.ok(file.startsWith(folder), `${from} leaves the site: ${target}`);
    // Like GitHub Pages: /lessons is lessons/index.html, and /lessons/2-searching is a .html file.
    const found = await Promise.any([path.extname(file) ? access(file) : access(`${file}.html`), access(path.join(file, 'index.html'))]).then(() => true, () => false);
    assert.ok(found, `${from} -> ${target}`);
  };
  for (const file of await readdir(folder, { recursive: true })) {
    if (/\.html$/.test(file)) {
      for (const [, target] of (await readFile(path.join(folder, file), 'utf8')).matchAll(/(?:href|src)="((?!https?:|#)[^"]+)"/g)) await exists(file, target);
    }
    if (/\.js$/.test(file)) {
      for (const [, target] of (await readFile(path.join(folder, file), 'utf8')).matchAll(/(?:from|import\()\s*'(\.[^']+)'/g)) await exists(file, target);
    }
  }
});

test('the opening finds the row of the page that answers its question', async () => {
  const { chunks, questions } = JSON.parse(await readFile(path.join(import.meta.dirname, '../public/recorded/questions.json'), 'utf8'));
  const [{ question, replies }] = questions;
  const rows = chunks[replies.search.passages[0].id].text.split('\n').filter((line) => line.startsWith('|')).slice(2);
  assert.equal(rows.filter((row) => question.includes(row.split('|')[1].trim())).length, 1);
});
