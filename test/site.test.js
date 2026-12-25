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

test('every page of the online version can be found and shared', async (t) => {
  const folder = await mkdtemp(path.join(os.tmpdir(), 'rag-site-'));
  t.after(() => rm(folder, { recursive: true }));
  await buildSite(folder);

  const addresses = [...(await readFile(path.join(folder, 'sitemap.xml'), 'utf8')).matchAll(/<loc>(.+?)<\/loc>/g)].map(([, address]) => address);
  const pages = (await readdir(folder, { recursive: true })).filter((file) => file.endsWith('.html'));
  assert.equal(addresses.length, pages.length);

  const seen = new Set();
  for (const page of pages) {
    const html = await readFile(path.join(folder, page), 'utf8');
    const read = (pattern) => html.match(pattern)?.[1] ?? assert.fail(`${page} has no ${pattern}`);
    const description = read(/<meta name="description" content="(.+?)"/);
    assert.ok(description.length <= 160, `${page}: search engines would cut the description`);
    for (const text of [read(/<title>(.+?)<\/title>/), description]) assert.ok(!seen.has(text) && seen.add(text), `${page} repeats: ${text}`);
    assert.ok(addresses.includes(read(/<link rel="canonical" href="(.+?)"/)), `${page} is not in the sitemap`);
    await access(path.join(folder, read(/<meta property="og:image" content="https:\/\/[^/]+\/rag-backend\/(.+?)"/)));
    assert.ok(JSON.parse(read(/<script type="application\/ld\+json">(.+?)<\/script>/))['@graph'].length);
  }
});

// One missing file is enough: the phone would refuse the whole download, and nothing would work offline.
test('the installed app has its icons, and keeps every page and all that a page asks for', async (t) => {
  const folder = await mkdtemp(path.join(os.tmpdir(), 'rag-site-'));
  t.after(() => rm(folder, { recursive: true }));
  await buildSite(folder);

  const { icons } = JSON.parse(await readFile(path.join(folder, 'app.webmanifest'), 'utf8'));
  for (const { src } of icons) await access(path.join(folder, src));

  const worker = await readFile(path.join(folder, 'sw.js'), 'utf8');
  const fileOf = (address) => (path.extname(address) ? address : /(^|\/)$/.test(address) ? `${address}index.html` : `${address}.html`);
  const kept = JSON.parse(worker.match(/^const FILES = (.+);$/m)[1]).map((address) => fileOf(address.replace('./', '')));
  for (const file of kept) await access(path.join(folder, file));

  for (const page of (await readdir(folder, { recursive: true })).filter((file) => file.endsWith('.html'))) {
    assert.ok(kept.includes(page), `${page} would not open offline`);
    const html = await readFile(path.join(folder, page), 'utf8');
    for (const [, target] of html.matchAll(/<(?:script|img)[^>]* src="((?!https?:)[^"]+)"/g)) {
      const file = path.join(path.dirname(page), target);
      assert.ok(kept.includes(file), `${page} needs ${file}`);
    }
  }
});
