// The lessons are the Markdown files in docs/, the same you read on GitHub. Here they become pages.

import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { marked } from 'marked';

// The program's own files that the browser runs too, so what you play with is what the server does.
export const SHARED = ['server/rag/chunk.js', 'server/rag/words.js', 'server/rag/fuse.js', 'server/rag/grounding.js', 'eval/score.js'];

const DOCS = path.join(import.meta.dirname, '../docs');
const CODE = 'https://github.com/thevladdo/rag-backend/blob/main/';

const anchor = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-');

/**
 * Links between files work on GitHub as they are. On the page, lessons and images have an address
 * of ours. It starts with ../ because the online version does not live at the root of its site.
 */
export function address(href) {
  if (/^(https?:|#)/.test(href)) return href;
  const file = path.posix.join('docs', href);
  if (file === 'docs/README.md') return '../lessons';
  if (file.startsWith('docs/')) return `../lessons/${file.slice(5).replace(/\.md\b/, '')}`;
  return CODE + file;
}

marked.use({
  walkTokens(token) {
    if (token.type === 'link' || token.type === 'image') token.href = address(token.href);
  },
  renderer: {
    heading({ tokens, depth, text }) {
      return `<h${depth} id="${anchor(text)}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
    },
    // <!-- play: name --> marks where public/lessons.js puts something to play with.
    html({ text }) {
      const play = text.match(/^<!-- play: (\w+) -->/);
      return play ? `<div class="play" data-play="${play[1]}"></div>\n` : text;
    },
  },
});

export async function readLessons() {
  const files = (await readdir(DOCS)).filter((file) => file.endsWith('.md')).sort();
  return Promise.all(
    files.map(async (file) => {
      const markdown = await readFile(path.join(DOCS, file), 'utf8');
      const name = file === 'README.md' ? undefined : file.slice(0, -3);
      return { name, title: markdown.match(/^# (?:\d+\. )?(.+)/)[1], markdown };
    }),
  );
}

/** Returns the page, or undefined if there is no such lesson. Without a name, the list of lessons. */
export async function renderLesson(name) {
  const lessons = await readLessons();
  const lesson = lessons.find((l) => l.name === name);
  if (!lesson) return;

  const sections = marked.lexer(lesson.markdown).filter((token) => token.type === 'heading' && token.depth === 2);
  const contents = lessons
    .filter((l) => l.name)
    .map((l) => {
      const here = l === lesson;
      const inside = here && sections.length ? `<ul>${sections.map(({ text }) => `<li><a href="#${anchor(text)}">${text}</a></li>`).join('')}</ul>` : '';
      return `<li><a href="../lessons/${l.name}"${here ? ' aria-current="page"' : ''}>${l.title}</a>${inside}</li>`;
    });

  const page = await readFile(path.join(import.meta.dirname, 'lesson.html'), 'utf8');
  const body = marked.parse(lesson.markdown).replaceAll('<table>', '<div class="table"><table>').replaceAll('</table>', '</table></div>');
  const parts = { title: lesson.title, kind: name ? 'lesson' : 'lesson index', contents: contents.join('\n'), body };
  return page.replace(/{{(\w+)}}/g, (_, part) => parts[part]);
}
