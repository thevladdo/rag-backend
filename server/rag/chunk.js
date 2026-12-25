// Step 2 of ingestion: Markdown -> chunks.
//
// The cut follows the structure the author gave the document. A chunk never crosses a
// heading, a table is cut between rows, and a paragraph is cut between sentences, only
// when it is too long. Each chunk remembers the headings above it.
//
// Lesson 1 runs this file in the browser, so it does not import anything.

const HEADING = /^(#{1,6})\s+(.+?)\s*#*$/;
const FENCE = /^\s*(```+|~~~+)/;

/** Rough, but good enough to compare sizes: one token is about four characters. */
export const estimateTokens = (text) => Math.ceil(text.length / 4);

/** Returns [{ headings: ['Title', 'Section'], text }] in document order. */
export function chunkMarkdown(markdown, maxChars) {
  const chunks = [];
  for (const { headings, blocks } of readSections(markdown)) {
    for (const text of packBlocks(blocks, maxChars)) {
      if (/[\p{L}\p{N}]/u.test(text)) chunks.push({ headings, text });
    }
  }
  return chunks;
}

/** A section goes from one heading to the next. Its blocks are paragraphs, tables and code. */
function readSections(markdown) {
  const path = []; // headings above the current line, indexed by level
  let section = { headings: [], blocks: [] };
  const sections = [section];
  let lines = [];
  let fence = null;

  const closeBlock = () => {
    if (lines.length) section.blocks.push(lines.join('\n'));
    lines = [];
  };

  for (const line of markdown.replace(/\r\n?/g, '\n').split('\n')) {
    const mark = line.match(FENCE)?.[1];
    if (fence) {
      lines.push(line);
      if (mark?.startsWith(fence)) {
        fence = null;
        closeBlock();
      }
      continue;
    }
    if (mark) {
      closeBlock();
      fence = mark;
      lines.push(line);
      continue;
    }

    const heading = line.match(HEADING);
    if (heading) {
      closeBlock();
      const level = heading[1].length;
      path.length = level - 1; // leaving a section also leaves its subsections
      path[level - 1] = heading[2];
      section = { headings: path.filter(Boolean), blocks: [] };
      sections.push(section);
    } else if (line.trim() === '') {
      closeBlock();
    } else {
      lines.push(line.trimEnd());
    }
  }
  closeBlock();
  return sections;
}

function packBlocks(blocks, maxChars) {
  const packed = [];
  let current = '';
  for (const piece of blocks.flatMap((block) => splitBlock(block, maxChars))) {
    if (current && current.length + piece.length + 2 > maxChars) {
      packed.push(current);
      current = '';
    }
    current = current ? `${current}\n\n${piece}` : piece;
  }
  if (current) packed.push(current);
  return packed;
}

function splitBlock(block, maxChars) {
  if (block.length <= maxChars) return [block];

  const lines = block.split('\n');
  const isTable = lines[0].trimStart().startsWith('|') && /^\s*\|[\s:|-]+$/.test(lines[1] ?? '');
  if (isTable) {
    // Every piece repeats the header row, or its figures would mean nothing.
    return splitLines(lines.slice(2), `${lines[0]}\n${lines[1]}\n`, '', maxChars);
  }
  if (FENCE.test(block)) {
    const closed = lines.length > 1 && FENCE.test(lines.at(-1));
    return splitLines(lines.slice(1, closed ? -1 : undefined), `${lines[0]}\n`, `\n${lines[0].match(FENCE)[1]}`, maxChars);
  }
  return splitSentences(block, maxChars);
}

function splitLines(lines, before, after, maxChars) {
  const room = Math.max(1, maxChars - before.length - after.length);
  return join(lines.flatMap((line) => slice(line, room)), '\n', room).map((text) => before + text + after);
}

/** The last sentence of a piece opens the next one, so an idea cut in two is still readable. */
function splitSentences(text, maxChars) {
  const segments = [...new Intl.Segmenter(undefined, { granularity: 'sentence' }).segment(text)];
  const sentences = segments.map((s) => s.segment.trim()).filter(Boolean);
  return join(sentences.flatMap((s) => slice(s, maxChars)), ' ', maxChars, maxChars / 4);
}

function join(parts, separator, maxChars, maxOverlap = 0) {
  const pieces = [];
  let current = [];
  const length = (list) => list.reduce((sum, part) => sum + part.length + separator.length, -separator.length);
  for (const part of parts) {
    if (current.length && length([...current, part]) > maxChars) {
      pieces.push(current.join(separator));
      const last = current.at(-1);
      const repeat = last.length <= maxOverlap && length([last, part]) <= maxChars;
      current = repeat ? [last] : [];
    }
    current.push(part);
  }
  if (current.length) pieces.push(current.join(separator));
  return pieces;
}

/** Last resort for text with nowhere to cut, such as a very long line without punctuation. */
function slice(text, size) {
  return text.match(new RegExp(`[^]{1,${Math.floor(size)}}`, 'gu')) ?? [];
}
