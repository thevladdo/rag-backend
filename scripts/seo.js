// What search engines, assistants and link previews read about the online version: titles,
// descriptions, structured data, the sitemap and the lessons as plain text.

import { execFileSync } from 'node:child_process';
import path from 'node:path';

export const SITE = 'https://thevladdo.github.io/rag-backend/';
const REPO = 'https://github.com/thevladdo/rag-backend';
const LICENSE = 'https://polyformproject.org/licenses/noncommercial/1.0.0';
const ROOT = path.join(import.meta.dirname, '..');

const HOME = {
  title: 'How RAG works: an interactive demo and ten free lessons',
  description: 'See how retrieval-augmented generation finds passages in your documents and answers with sources. A demo to play with, ten free lessons, open code.',
};

// By file name in docs/. "index" is docs/README.md.
export const PAGES = {
  index: ['A free RAG course: ten interactive lessons', 'Learn retrieval-augmented generation from the first file to the checked answer: chunks, search, prompts, tests and faults to repair. Free, no account.'],
  '0-why-models-invent': ['Why language models hallucinate, one word at a time', 'A language model picks the next word and never checks the facts. Play its part, change the temperature, and see where RAG helps and where it cannot.'],
  '1-preparing-documents': ['RAG chunking: how to cut documents for search', 'How files become Markdown and then chunks, where to cut, how long a chunk should be, and what a bad cut does to a table of prices. With a game.'],
  '2-searching': ['How RAG search works: embeddings, BM25 and RRF', 'Search by meaning and by exact words, then merge the two rankings with reciprocal rank fusion. With results measured on 60 questions, k included.'],
  '3-contextual-retrieval': ['Contextual retrieval explained, with its real cost', 'A chunk loses its context when a document is cut. How a line written by a model gives it back, what it costs, and when it is worth turning on.'],
  '4-answering': ['RAG prompts, routing and citations you can check', 'How a RAG system decides how much to search, writes an answer with sources, and checks citations and figures with plain code. With a real mistake.'],
  '5-measuring': ['How to evaluate RAG retrieval: recall@k and MRR', 'Build a benchmark of questions with known answers, read recall@k and MRR, and find out if a change helped or if you were lucky. With 60 questions.'],
  '6-among-millions': ['How vector databases search millions: HNSW', 'Comparing a question with a million vectors is slow. Walk a small map of chunks by hand and see how HNSW finds the closest ones, and what it misses.'],
  '7-hostile-documents': ['Prompt injection in RAG: when documents give orders', 'Hidden text in a file can give orders to the model that reads it. Three attacks, two prompts, what each stopped, and what limits the damage.'],
  '8-when-not-to-use-rag': ['When you don’t need RAG, and what to use instead', 'If the documents fit in the prompt, send them all. If the question is “how many”, query a database. Six cases to sort, and a list to run through.'],
  '9-fault-lab': ['Debugging RAG: eight broken systems to repair', 'Eight RAG programs, each broken in one place. Read the complaint, follow the clues, find the faulty part, and learn an order that saves time.'],
  glossary: ['RAG glossary: every term in plain English', 'Chunk, embedding, BM25, reciprocal rank fusion, HNSW, reranker, MRR and the other words of retrieval-augmented generation, each in a line or two.'],
  teaching: ['Teaching RAG: plans for ten 90-minute lessons', 'What a class needs, a plan for each lesson, where students get stuck, a question to discuss, what to hand in and a grid for marking. All free.'],
};

const QUESTIONS = [
  ['What is RAG, in plain words?', 'An open-book exam. On its own, a language model answers from memory, and when memory fails <a href="lessons/0-why-models-invent">it invents</a>. With RAG, retrieval-augmented generation, a program first finds the right passages in your documents. The model then answers with those in front of it, and says which ones it used.'],
  ['How does it find the right passage?', 'The documents are cut into pieces, called chunks. Your question is <a href="lessons/2-searching">searched twice</a>: by meaning, with embeddings, and by exact words, with BM25. The two rankings become one, and the model reads the chunks at the top. On our 60 test questions the right one was always among the first eight. The documents were few and tidy, though, so don’t expect that everywhere.'],
  ['Does RAG stop a model from making things up?', 'No, it makes it less likely. A model can have the right table in front of it and read the wrong row. That’s why this program <a href="lessons/4-answering">checks the answer</a> with plain code: do the cited chunks exist, and do the figures appear in them? If not, it tells you.'],
  ['Do I always need it?', 'No, and it’s better to find out early. If your documents fit in the prompt, send them all. If the question is “how many”, a database counts better than a model. <a href="lessons/8-when-not-to-use-rag">Lesson 8</a> has six cases to sort out.'],
  ['Can I run it on my computer, for free?', `Yes. You need Node.js 24, Docker and a local model, and with 8 GB of memory a small one runs, slowly. No account, no key. The <a href="${REPO}#start">code is on GitHub</a>, free for study, teaching and anything that isn’t commercial.`],
  ['What do I need to know before starting?', 'For the games, nothing. For the exercises, a little programming. A lesson takes between half an hour and an hour, and if you teach there’s <a href="lessons/teaching">a plan for each one</a>.'],
];

export const about = () => `<section class="about" aria-labelledby="about-title">
        <div>
          <h2 id="about-title">First time hearing about RAG?</h2>
          <p>It’s how you get a language model to answer from your documents, and not from what it remembers. Here are the questions everybody asks. The long version is in the <a href="lessons">ten lessons</a>.</p>
        </div>
        ${QUESTIONS.map(([question, answer]) => `<article><h3>${question}</h3><p>${answer}</p></article>`).join('\n        ')}
      </section>
    `;

const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const plain = (html) => html.replace(/<[^>]+>/g, '');
const urlOf = (name) => (name === 'home' ? SITE : `${SITE}lessons/${name === 'index' ? '' : name}`);
const fileOf = (name) => (name === 'home' ? 'public/index.html' : `docs/${name === 'index' ? 'README' : name}.md`);

/** The day of the last commit on the page's file. Without git there is no date, and no harm. */
function changed(name) {
  try {
    return execFileSync('git', ['log', '-1', '--format=%cs', '--', fileOf(name)], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

const AUTHOR = {
  '@type': 'Person',
  '@id': `${SITE}#author`,
  name: 'Vlad Dogariu',
  url: 'https://thevladdo.github.io/',
  sameAs: ['https://github.com/thevladdo', 'https://www.linkedin.com/in/vlad-dogariu'],
};
const author = { '@id': AUTHOR['@id'] };
const free = { inLanguage: 'en', isAccessibleForFree: true, license: LICENSE, author };
const audience = { '@type': 'EducationalAudience', educationalRole: ['student', 'teacher'] };

function graph(name, lessons, { title, description }) {
  const url = urlOf(name);
  const isLesson = /^\d/.test(name);
  const course = { '@id': `${SITE}#course` };
  if (name === 'home') {
    return [
      AUTHOR,
      { '@type': 'WebSite', '@id': `${SITE}#site`, url, name: 'rag-backend', description, ...free },
      {
        '@type': 'Course',
        ...course,
        url: urlOf('index'),
        name: 'How RAG works, in ten interactive lessons',
        description: PAGES.index[1],
        ...free,
        provider: author,
        audience,
        educationalLevel: 'Beginner',
        teaches: ['Retrieval-augmented generation', 'Chunking', 'Embeddings', 'Hybrid search', 'Reciprocal rank fusion', 'Contextual retrieval', 'Retrieval evaluation', 'Prompt injection'],
        offers: { '@type': 'Offer', price: 0, priceCurrency: 'EUR', category: 'Free' },
        hasCourseInstance: { '@type': 'CourseInstance', courseMode: 'Online', courseWorkload: 'PT10H' },
        hasPart: lessons.filter((lesson) => /^\d/.test(lesson.name)).map((lesson) => ({ '@type': 'LearningResource', name: lesson.title, url: urlOf(lesson.name) })),
      },
      { '@type': 'SoftwareSourceCode', name: 'rag-backend', url: REPO, codeRepository: REPO, programmingLanguage: 'JavaScript', runtimePlatform: 'Node.js', description: 'A small RAG server to read, run and take apart, with no RAG framework.', ...free },
      { '@type': 'FAQPage', '@id': `${SITE}#questions`, mainEntity: QUESTIONS.map(([question, answer]) => ({ '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: plain(answer) } })) },
    ];
  }

  const date = changed(name);
  const { title: heading, markdown } = lessons.find((lesson) => (lesson.name ?? 'index') === name);
  const terms = [...markdown.matchAll(/^\*\*(.+?)\.\*\* (.+)$/gm)];
  const trail = [['rag-backend', SITE], ['Lessons', urlOf('index')], ...(name === 'index' ? [] : [[heading, url]])];
  return [
    AUTHOR,
    {
      '@type': name === 'glossary' ? 'DefinedTermSet' : ['LearningResource', 'TechArticle'],
      '@id': url,
      url,
      name: title,
      description,
      image: `${SITE}share/${name}.jpg`,
      ...free,
      ...(date && { dateModified: date }),
      ...(name === 'glossary'
        ? { hasDefinedTerm: terms.map(([, term, meaning]) => ({ '@type': 'DefinedTerm', name: term, description: meaning })) }
        : { headline: title, isPartOf: course, audience, learningResourceType: isLesson ? 'Interactive lesson' : 'Guide' }),
      ...(isLesson && { position: Number(name[0]), educationalLevel: 'Beginner' }),
    },
    { '@type': 'BreadcrumbList', itemListElement: trail.map(([step, item], i) => ({ '@type': 'ListItem', position: i + 1, name: step, item })) },
  ];
}

/** Puts in a page what others read about it, and what makes it an app. `name` is "home", "index" or a lesson. */
export function describe(html, name, lessons) {
  const page = name === 'home' ? HOME : { title: PAGES[name][0], description: PAGES[name][1] };
  const [title, description] = [escape(page.title), escape(page.description)];
  const url = urlOf(name);
  const image = `${SITE}share/${name}.jpg`;
  const root = name === 'home' ? '' : '../';
  const data = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph(name, lessons, page) }).replaceAll('<', '\\u003c');
  const head = `<title>${title}${name === 'home' ? '' : ' | rag-backend'}</title>
    <meta name="description" content="${description}" />
    <meta name="author" content="Vlad Dogariu" />
    <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large" />
    <meta name="theme-color" content="#e9e5f6" media="(prefers-color-scheme: light)" />
    <meta name="theme-color" content="#1d1b26" media="(prefers-color-scheme: dark)" />
    <link rel="canonical" href="${url}" />
    <link rel="alternate" type="text/markdown" href="${name === 'home' ? `${SITE}llms.txt` : `${SITE}lessons/${name}.md`}" />
    <link rel="apple-touch-icon" href="${root}share/icon.png" />
    <link rel="manifest" href="${root}app.webmanifest" />
    <script type="module" src="${root}install.js"></script>
    <meta property="og:type" content="${name === 'home' ? 'website' : 'article'}" />
    <meta property="og:site_name" content="rag-backend" />
    <meta property="og:locale" content="en_US" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="${image}" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${title}" />
    <meta name="twitter:card" content="summary_large_image" />
    <script type="application/ld+json">${data}</script>`;
  return html.replace(/<title>.*<\/title>/, () => head);
}

export function sitemap() {
  const entry = (name) => {
    const date = changed(name);
    return `  <url><loc>${urlOf(name)}</loc>${date && `<lastmod>${date}</lastmod>`}</url>`;
  };
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['home', ...Object.keys(PAGES)].map(entry).join('\n')}
</urlset>
`;
}

/** A lesson as text that stands on its own: whole addresses, and a link where the page has a game. */
export const asText = ({ name = '', markdown }, address) =>
  markdown
    .replace(/^<!-- play: .*$/gm, `(There is a game here in the [online lesson](${SITE}lessons/${name}).)`)
    .replace(/^!\[.*\n+/gm, '')
    .replace(/\]\(([^)\s]+)\)/g, (_, href) => `](${href.startsWith('#') ? href : new URL(address(href), `${SITE}lessons/`)})`);

/** For assistants: what this is and where to read it, as described on https://llmstxt.org */
export function llms() {
  const line = (name) => `- [${PAGES[name][0]}](${SITE}lessons/${name}.md): ${PAGES[name][1]}`;
  const numbered = Object.keys(PAGES).filter((name) => /^\d/.test(name));
  return `# rag-backend

> A free, interactive course and a small open program that show how retrieval-augmented generation (RAG) works. By Vlad Dogariu, for students, developers at their first RAG and those who teach it.

The program is about 1,000 lines of plain JavaScript on Node.js, with Qdrant and no RAG framework. It searches by meaning (embeddings) and by exact words (BM25), merges the rankings with reciprocal rank fusion, writes answers with citations and checks them with code. Most numbers in the lessons come from its own benchmark: 60 questions on 18 documents of an invented university. License: PolyForm Noncommercial 1.0.0.

- [Interactive demo](${SITE}): twelve questions with recorded answers, and a search that runs in the browser
- [Source code](${REPO})
- [All the lessons in one file](${SITE}llms-full.txt)

## Lessons

${numbered.map(line).join('\n')}

## Questions and answers

${QUESTIONS.map(([question, answer]) => `### ${question}\n\n${plain(answer)}`).join('\n\n')}

## Optional

${['glossary', 'teaching'].map(line).join('\n')}
`;
}
