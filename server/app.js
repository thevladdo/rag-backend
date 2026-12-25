import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { config, retrievalLimits } from './config.js';
import { UserError } from './errors.js';
import { renderLesson } from './lessons.js';
import { answerQuestion, STRATEGIES } from './rag/answer.js';
import { fileToMarkdown, urlToMarkdown } from './rag/extract.js';
import { ingestDocument } from './rag/ingest.js';
import { drawMap } from './rag/map.js';
import * as store from './rag/store.js';

export const app = express();

app.use((req, res, next) => {
  // Any web page can make your browser send a form to localhost. Browsers label those requests.
  if (req.get('Sec-Fetch-Site') === 'cross-site' && req.method !== 'GET') {
    throw new UserError(403, 'This request comes from another site, so it stays outside.');
  }
  // Uploaded text ends up on the page: no script may run except our own.
  res.set('Content-Security-Policy', "default-src 'self'");
  next();
});
app.use(express.json());
app.use(express.static(path.join(import.meta.dirname, '../public')));

// The tour and the lessons run the program's own code in the browser, so what you play with is
// what the server does.
for (const file of ['server/rag/chunk.js', 'server/rag/words.js', 'server/rag/fuse.js', 'server/rag/grounding.js', 'eval/score.js']) {
  app.get(`/shared/${path.basename(file)}`, (req, res) => res.sendFile(path.join(import.meta.dirname, '..', file)));
}

app.use('/lessons/images', express.static(path.join(import.meta.dirname, '../docs/images')));
app.get('/lessons{/:name}', async (req, res, next) => {
  const page = await renderLesson(req.params.name);
  if (page) res.type('html').send(page);
  else next();
});

// Files stay in memory and are gone when the request ends: nothing to clean up on disk.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { files: config.upload.maxFiles, fileSize: config.upload.maxBytesPerFile },
  defParamCharset: 'utf8', // file names with accents
});

/** Uploads files. The file name identifies the document: same name, new version. */
app.post('/api/upload', upload.array('files'), async (req, res) => {
  if (!req.files?.length) throw new UserError(400, 'No file arrived. Put at least one in the “files” field.');

  const documents = [];
  const errors = [];
  for (const file of req.files) {
    try {
      const markdown = await fileToMarkdown(file.originalname, file.buffer);
      documents.push(await ingestDocument(file.originalname, markdown));
    } catch (error) {
      if (!(error instanceof UserError)) console.error(error);
      errors.push({ source: file.originalname, status: statusOf(error), error: messageFor(error) });
    }
  }
  // One bad file does not cancel the others, but the reply always says which one failed.
  res.status(documents.length ? 200 : errors[0].status).json({ documents, errors });
});

/** Reads a web page and returns its Markdown, without saving it. */
app.post('/api/crawl', async (req, res) => {
  res.json(await urlToMarkdown(req.body?.url));
});

app.get('/api/documents', async (req, res) => {
  res.json({ documents: await store.listDocuments() });
});

app.delete('/api/documents/:source', async (req, res) => {
  await store.deleteDocument(req.params.source);
  res.status(204).end();
});

app.get('/api/map', async (req, res) => {
  res.json({ points: await drawMap() });
});

app.get('/api/settings', (req, res) => {
  res.json({ models: config.models, retrieval: config.retrieval, limits: retrievalLimits });
});

/**
 * Body: { query, strategy?, hybrid?, rerank?, candidates?, topK?, rrfK?, wordsWeight? }
 */
app.post('/api/rag', async (req, res) => {
  const { query, strategy, hybrid, rerank, ...settings } = req.body ?? {};
  if (typeof query !== 'string' || !query.trim()) throw new UserError(400, 'The question is missing: write it in the “query” field.');
  if (strategy !== undefined && !STRATEGIES.includes(strategy)) {
    throw new UserError(400, `“strategy” can only be one of these: ${STRATEGIES.join(', ')}.`);
  }
  for (const [name, value] of Object.entries(settings)) {
    const [lowest, highest] = Object.hasOwn(retrievalLimits, name) ? retrievalLimits[name] : [];
    if (lowest === undefined) throw new UserError(400, `We don’t know a setting called “${name}”. These we do: ${Object.keys(retrievalLimits).join(', ')}.`);
    if (typeof value !== 'number' || !(value >= lowest && value <= highest)) {
      throw new UserError(400, `“${name}” has to be a number between ${lowest} and ${highest}.`);
    }
  }
  res.json(await answerQuestion(query.trim(), { strategy, hybrid, rerank, ...settings }));
});

// Libraries put a `status` on their errors too. A 400 from OpenAI is our mistake, not the
// user's, so only our own errors and those Express marks as safe to show keep their status.
function statusOf(error) {
  if (error instanceof multer.MulterError) return 413;
  return error instanceof UserError || error.expose ? error.status : 500;
}

function messageFor(error) {
  if (error instanceof UserError) return error.message;
  if (error instanceof multer.MulterError) return `That’s a lot in one go. The limit is ${config.upload.maxFiles} files, 50 MB each.`;
  if (error.expose) return error.message;
  return 'Something got stuck here, and it’s our fault. The details are in the terminal where the server runs.';
}

// Express recognises an error handler by its four parameters.
app.use((error, req, res, next) => {
  const status = statusOf(error);
  if (status >= 500 && !(error instanceof UserError)) console.error(error);
  res.status(status).json({ error: messageFor(error) });
});
