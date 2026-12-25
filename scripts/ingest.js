// Adds a file or a whole folder to the knowledge base:
//   npm run ingest -- eval/docs

import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileToMarkdown, SUPPORTED } from '../server/rag/extract.js';
import { ingestDocument } from '../server/rag/ingest.js';

const target = process.argv[2];
if (!target) {
  console.error('Usage: npm run ingest -- <file or folder>');
  process.exit(1);
}

const isFolder = (await stat(target)).isDirectory();
const files = isFolder
  ? (await readdir(target, { recursive: true })).filter((f) => SUPPORTED.includes(path.extname(f).toLowerCase())).sort()
  : [path.basename(target)];
const root = isFolder ? target : path.dirname(target);

let failed = 0;
for (const file of files) {
  try {
    const result = await ingestDocument(file, await fileToMarkdown(file, await readFile(path.join(root, file))));
    console.log(`${file}: ${result.added} chunks added, ${result.unchanged} unchanged, ${result.removed} removed`);
  } catch (error) {
    failed++;
    console.error(`${file}: ${error.message}`);
  }
}
console.log(`${files.length - failed} of ${files.length} documents stored.`);
process.exitCode = failed ? 1 : 0;
