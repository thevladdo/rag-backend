// Builds the online version in site/: the page with recorded answers, and the lessons.
// It is made of plain files, so any host can publish it, and no model runs anywhere.
//
//   npm run site

import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { readLessons, renderLesson, SHARED } from '../server/lessons.js';

const ROOT = path.join(import.meta.dirname, '..');

export async function buildSite(folder) {
  await cp(path.join(ROOT, 'public'), folder, { recursive: true });
  await cp(path.join(ROOT, 'docs/images'), path.join(folder, 'lessons/images'), { recursive: true });
  await mkdir(path.join(folder, 'shared'));
  for (const file of SHARED) await cp(path.join(ROOT, file), path.join(folder, 'shared', path.basename(file)));

  for (const { name } of await readLessons()) {
    await writeFile(path.join(folder, 'lessons', `${name ?? 'index'}.html`), (await renderLesson(name)).replace('<html ', '<html data-online '));
  }

  // This attribute tells app.js to read public/recorded/ instead of asking a server.
  const page = path.join(folder, 'index.html');
  await writeFile(page, (await readFile(page, 'utf8')).replace('<html ', '<html data-recorded '));
}

if (import.meta.main) {
  const folder = path.join(ROOT, 'site');
  await rm(folder, { recursive: true, force: true });
  await buildSite(folder);
  console.log('Done: the online version is in site/');
}
