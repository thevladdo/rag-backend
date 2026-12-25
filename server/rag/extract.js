// Step 1 of ingestion: a file or a web page -> Markdown.
//
// Markdown keeps headings, tables and lists as plain text, and the steps that follow only have
// to know one format.

import path from 'node:path';
import { config } from '../config.js';
import { reach, UserError } from '../errors.js';

const PLAIN_TEXT = ['.md', '.markdown', '.txt'];
const NEEDS_DOCLING = ['.pdf', '.docx', '.pptx', '.xlsx', '.html', '.htm'];
export const SUPPORTED = [...PLAIN_TEXT, ...NEEDS_DOCLING];

export async function fileToMarkdown(filename, bytes) {
  const extension = path.extname(filename).toLowerCase();
  if (PLAIN_TEXT.includes(extension)) return decodeText(bytes);
  if (!NEEDS_DOCLING.includes(extension)) {
    throw new UserError(415, `We can’t read ${extension || 'files without an extension'}. These we can: ${SUPPORTED.join(' ')}`);
  }

  const form = new FormData();
  form.append('file', new Blob([bytes]), filename);
  // shortcut: Node's fetch stops waiting after 5 minutes. Move conversion to a job queue for very long PDFs.
  const response = await reach('Docling', 'It’s the program that turns PDF, Office and HTML files into text: start it with npm run services:all', () =>
    fetch(new URL('/convert', config.docling.url), { method: 'POST', body: form }),
  );
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new UserError(422, `Docling couldn’t read ${filename}: ${body.detail ?? response.statusText}`);
  return body.markdown;
}

function decodeText(bytes) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes); // old Windows files
  }
}

export async function urlToMarkdown(input) {
  const url = URL.parse(String(input));
  if (!url || !['http:', 'https:'].includes(url.protocol)) {
    throw new UserError(400, 'We need the full address, with http:// or https:// in front.');
  }

  // Crawl4AI opens the page in a real browser, then drops menus and footers ("fit").
  // It also refuses private addresses, so a pasted link cannot be used to read your local network.
  const response = await reach('The web page reader', 'Start it with npm run services:all', () =>
    fetch(new URL('/md', config.crawler.url), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.crawler.token}` },
      body: JSON.stringify({ url: url.href, f: 'fit' }),
    }),
  );
  const body = await response.json().catch(() => ({}));
  if (response.status === 401) throw new UserError(502, 'The web page reader doesn’t recognise the token. CRAWL4AI_API_TOKEN has to be the same for the server and the container.');
  if (!response.ok) throw new UserError(422, `We couldn’t read the page: ${JSON.stringify(body.detail ?? response.statusText)}`);
  if (!body.markdown?.trim()) throw new UserError(422, 'The page opens, but there’s no text to read in it.');
  return { url: url.href, markdown: body.markdown };
}
