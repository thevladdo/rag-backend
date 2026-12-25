// Builds the online version in site/: the page with recorded answers, and the lessons.
// It is made of plain files, so any host can publish it, and no model runs anywhere.
//
//   npm run site

import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { address, readLessons, renderLesson, SHARED } from '../server/lessons.js';
import { about, asText, describe, llms, sitemap } from './seo.js';

const ROOT = path.join(import.meta.dirname, '..');

export async function buildSite(folder) {
  await cp(path.join(ROOT, 'public'), folder, { recursive: true });
  await cp(path.join(ROOT, 'docs/images'), path.join(folder, 'lessons/images'), { recursive: true });
  await mkdir(path.join(folder, 'shared'));
  for (const file of SHARED) await cp(path.join(ROOT, file), path.join(folder, 'shared', path.basename(file)));

  const lessons = await readLessons();
  const texts = [];
  for (const lesson of lessons) {
    const name = lesson.name ?? 'index';
    const html = (await renderLesson(lesson.name)).replace('<html ', '<html data-online ');
    await writeFile(path.join(folder, 'lessons', `${name}.html`), describe(html, name, lessons));
    texts.push(asText(lesson, address));
    await writeFile(path.join(folder, 'lessons', `${name}.md`), texts.at(-1));
  }
  await writeFile(path.join(folder, 'llms.txt'), llms());
  await writeFile(path.join(folder, 'llms-full.txt'), texts.join('\n\n'));
  await writeFile(path.join(folder, 'sitemap.xml'), sitemap());

  // This attribute tells app.js to read public/recorded/ instead of asking a server.
  const page = path.join(folder, 'index.html');
  const home = (await readFile(page, 'utf8')).replace('<html ', '<html data-recorded ').replace('</main>', () => `  ${about()}</main>`);
  await writeFile(page, describe(home, 'home', lessons));
  await writeFile(path.join(folder, 'sw.js'), await offline(folder));
}

/** The script that keeps the site on the phone, with the list of what to keep: all that a page may ask for. */
async function offline(folder) {
  const files = (await readdir(folder, { recursive: true })).filter((file) => /\.(html|js|css|json|woff2|svg|webp|webmanifest)$/.test(file)).sort();
  const contents = await Promise.all(files.map((file) => readFile(path.join(folder, file))));
  const pages = contents.filter((_, i) => files[i].endsWith('.html')).join('');
  const version = createHash('sha256');
  const kept = [];
  files.forEach((file, i) => {
    if (file.startsWith('lessons/images/') && !pages.includes(path.basename(file))) return; // only the README shows it
    version.update(contents[i]);
    kept.push(file.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '') || './');
  });
  const code = await readFile(path.join(import.meta.dirname, 'offline.js'), 'utf8');
  return `const VERSION = '${version.digest('hex').slice(0, 12)}';\nconst FILES = ${JSON.stringify(kept)};\n\n${code}`;
}

if (import.meta.main) {
  const folder = path.join(ROOT, 'site');
  await rm(folder, { recursive: true, force: true });
  await buildSite(folder);
  console.log('Done: the online version is in site/');
}
