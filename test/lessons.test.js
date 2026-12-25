import assert from 'node:assert/strict';
import { access, readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import { renderLesson } from '../server/lessons.js';

const ROOT = path.join(import.meta.dirname, '..');
const lessons = (await readdir(path.join(ROOT, 'docs'))).filter((file) => file.endsWith('.md'));

test('links and images in the README and in the lessons lead to a file that exists', async () => {
  for (const file of ['README.md', ...lessons.map((name) => `docs/${name}`)]) {
    const markdown = await readFile(path.join(ROOT, file), 'utf8');
    for (const [, target] of markdown.matchAll(/(?:\]\(|(?:src|href)=")((?!https?:|#)[^)#"]+)/g)) {
      await access(path.join(ROOT, path.dirname(file), target)).catch(() => assert.fail(`${file} links to ${target}`));
    }
  }
});

test('every lesson becomes a page whose links and playgrounds work', async () => {
  const plays = (await readFile(path.join(ROOT, 'public/lessons.js'), 'utf8')).match(/const plays = {(.+)}/)[1];
  for (const file of lessons) {
    const page = await renderLesson(file === 'README.md' ? undefined : file.slice(0, -3));
    for (const [, name] of page.matchAll(/href="\.\.\/lessons\/([^"#]+)"/g)) assert.ok(lessons.includes(`${name}.md`), `${file} -> ${name}`);
    for (const [, name] of page.matchAll(/data-play="(\w+)"/g)) assert.match(plays, new RegExp(`\\b${name}\\b`));
    assert.doesNotMatch(page, /{{|href="(?!\.\.\/|#|https?:)/);
  }
});

test('a lesson that does not exist has no page', async () => {
  assert.equal(await renderLesson('../README'), undefined);
});
