import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const DOCS = path.join(import.meta.dirname, 'docs');
const QUESTIONS = path.join(import.meta.dirname, 'questions.jsonl');

/** questions: { question, expect: text of the passage that answers it, source, group } */
export async function loadDataset() {
  const documents = new Map();
  for (const file of (await readdir(DOCS)).filter((f) => f.endsWith('.md')).sort()) {
    documents.set(file, await readFile(path.join(DOCS, file), 'utf8'));
  }
  const questions = (await readFile(QUESTIONS, 'utf8')).trim().split('\n').map((line) => JSON.parse(line));

  // A question whose answer was edited away would count as a failed search for ever.
  for (const { question, expect, source } of questions) {
    if (!documents.get(source)?.includes(expect)) throw new Error(`"${question}": ${source} does not contain "${expect}"`);
  }
  return { documents, questions };
}
