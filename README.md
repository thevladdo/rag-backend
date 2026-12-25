<p align="center">
  <img src="docs/images/banner.svg" alt="rag-backend. Ask your documents, and see how the answer was made." width="100%">
</p>

<p align="center">
  An academic project for people who are learning how RAG works, and for those who teach it.
</p>

<p align="center">
  <a href="https://github.com/thevladdo/rag-backend/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/thevladdo/rag-backend/ci.yml?style=flat-square&label=tests&labelColor=17151f&color=b9a8ff" alt="Tests"></a>
  <img src="https://img.shields.io/badge/Node.js-24%2B-b9a8ff?style=flat-square&labelColor=17151f" alt="Node.js 24 or later">
  <img src="https://img.shields.io/badge/runs%20on-your%20computer-ffa56b?style=flat-square&labelColor=17151f" alt="Runs on your computer">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-noncommercial-ffa56b?style=flat-square&labelColor=17151f" alt="Noncommercial license"></a>
</p>

<p align="center">
  <a href="https://thevladdo.github.io/rag-backend/"><b>Try it online</b></a> &nbsp;·&nbsp;
  <a href="#start"><b>Start in five minutes</b></a> &nbsp;·&nbsp;
  <a href="#a-tour">Tour</a> &nbsp;·&nbsp;
  <a href="#product-decisions">Product decisions</a> &nbsp;·&nbsp;
  <a href="#the-lessons">Lessons</a> &nbsp;·&nbsp;
  <a href="#settings">Settings</a>
</p>

![A question about the library, its answer with a citation, and the map of the chunks that were found](docs/images/hero.webp)

RAG stands for retrieval-augmented generation: before a language model answers, the program looks up the relevant passages in your documents and puts them in the prompt.

The [online version](https://thevladdo.github.io/rag-backend/) has the lessons, the games and twelve questions with their recorded answers. There is nothing to install and it works on a phone. If you want it there for good, a button at the bottom of the page explains how to install it as an app on iPhone and Android, and from then on it opens without the internet too. To ask about your own documents you need the whole program, and there are three ways in:

- **Use it as an app.** Upload your documents and ask.
- **Take it apart as code.** About 1,000 lines of plain JavaScript on the server, with no build step and no RAG framework.
- **Follow it as a course.** [Ten lessons](#the-lessons) with games, a notebook to hand in and [a kit for teachers](docs/teaching.md).

## The problem

When a RAG system gives a wrong answer, the mistake can be in the way the document was cut, in the search, in the ranking or in the model. From the outside it looks the same every time: a confident sentence. A beginner has no way to tell which step to fix, and ends up changing the prompt.

So the thing to design was the inside, and the answer box came second.

| Who | What they need | What they find here |
| --- | --- | --- |
| **Student** | To see each step happen on a real question | The map, the two rankings and the passages, next to every answer |
| **Teacher** | Something that runs in class, costs little and can be broken on purpose | A plan for each lesson, free local models, example documents, exercises, tests that need no API key |
| **Developer at the first RAG** | To choose values and models with a reason | Sliders for one question, a benchmark for sixty |

## A tour

### 1. Ask, and look where the answer comes from

Every dot on the map is a chunk, a piece of a document. After a question, the ones the model has read light up: lilac if they were found by meaning, orange if by exact words, both colours if by both. The numbers in the answer lead to the passages.

### 2. See why those passages

![The two rankings merging into one, next to the passages the model has read](docs/images/why.webp)

Two searches, two rankings, one result. The chart shows what each search contributed, so "the search was bad" becomes "exact words pushed this one up".

### 3. Learn the steps by playing with them

![The fourth step of the tour, with two sliders that change the ranking](docs/images/how.webp)

"How it works" is a tour in five steps. The fourth lets you spoil the ranking with your own hands: raise two sliders and the right passage slides down. It runs the same [ranking code](server/rag/fuse.js) as the server.

### 4. Read a lesson, and break its examples

![A lesson with a game in the middle: guess which chunk is closest to the question, then turn the question yourself](docs/images/lessons.webp)

The lessons open from the page. Fifteen of their figures are games: cut a document of your own, write an answer that fools the checks, look for a sentence hidden in a page. Most of them ask you to guess the result first, and your guesses go into a notebook that you can download.

![The fault lab: a wrong answer, what is wrong with it, and eight parts of the program to choose from](docs/images/play-faults.webp)

The last lesson is a lab with eight broken programs. You get a wrong answer and the evidence, name the part that failed, and see it repaired. We broke the real program eight times and recorded what a small model wrote, so the mistakes are its own.

The games run in your browser and never call a model, so playing costs nothing.

### 5. In the dark, or on a phone

<p align="center">
  <img src="docs/images/dark.webp" alt="The page with the dark theme" width="49%">
  <img src="docs/images/phone.webp" alt="The page on a phone" width="49%">
</p>

## Product decisions

Each of these had a reasonable alternative. This is what was chosen, why, and what it costs.

**The textbook value was thrown away.** Tutorials merge the two rankings with `k = 60`. On the benchmark in this repository that made hybrid search worse than plain vector search: the right passage was in the first five 88% of the time, against 100%. With `k = 2` and exact words at half weight it is back to 100%, and questions with codes do better than with vectors alone. The price is that those values were tuned on 60 questions, so they are a starting point for you to check. [The whole story](docs/2-searching.md)

**A doubtful figure gets a warning, and the answer stays.** After each answer, code checks that citations exist and that figures appear in the passages. Blocking the answer would have been stricter. But "two hours longer" is a correct subtraction that no document contains, and hiding right answers teaches people to ignore the tool.

**Reading everything is never automatic.** For a small collection, putting every document in the prompt can beat any search. Its cost grows with your documents, though, so the automatic choice never picks it. The button is there, and that decision stays with whoever pays.

**The lessons run the real code.** The demos could have been animations, which are easier to make and always look right. But a demo that imitates the program stops being true at the first change. Where a lesson shows a step of the program, it imports the program's own file, so if someone changes how documents are cut, the lesson changes too. It cost some work to keep those files free of anything a browser cannot run.

**The expensive technique waits until it is needed.** Contextual indexing makes one model call per chunk. It turns on by itself above 200,000 tokens, the size below which [Anthropic](https://www.anthropic.com/engineering/contextual-retrieval) suggests skipping retrieval altogether.

**No settings page to get through first.** One key and you can start. Everything else has a default, a slider if it can change from one question to the next, and a line in [.env.example](.env.example) if it cannot.

**Nothing is saved behind your back.** A web page is shown to you before it is added. A file with the same name replaces the old version only once the new one is stored in full, and only the text that changed is paid for again.

**One user, one computer.** There is no login, so the server only answers to your own machine. Accounts and permissions would have doubled the code to read without teaching anything about RAG.

## Does it work?

| Right passage in the first 5 | Right passage in first place | Questions | Documents | Chunks |
| :---: | :---: | :---: | :---: | :---: |
| **100%** | **78%** | 60 | 18 | 138 |

These numbers are about the search, with `embeddinggemma` running on a laptop. They come from a small and clean collection, where even the plain vector search reaches 100% in the first five, and from the same questions used to choose the settings. [Lesson 5](docs/5-measuring.md) explains how to read them and how to write a benchmark with your own documents.

Two things have not been measured: the quality of the written answers, and whether people learn more with the page than without it. For the second one, the first class that uses it will tell. The things to watch are how long it takes from download to first answer, and how many people get as far as changing a setting and running the benchmark.

## Start

You need [Node.js 24](https://nodejs.org) or later and [Docker](https://docs.docker.com/get-started/get-docker/).

```bash
npm install
```

```bash
cp .env.example .env
```

Open `.env` and write your `OPENAI_API_KEY`, or follow [Without a key](#without-a-key). Then start the database and the server:

```bash
npm run services
```

```bash
npm start
```

The page is at <http://localhost:5001>. If you have no documents at hand, load the example ones, the rules and services of an invented university:

```bash
npm run ingest -- eval/docs
```

Then press **How it works** for the short tour, or **Lessons** for the long one.

Markdown and text files need nothing else. For PDF, Office, HTML and web pages, start two more services. The two take about 12 GB of disk, and the first time they need a while to download:

```bash
npm run services:all
```

### Without a key

[Ollama](https://ollama.com) runs models on your computer, free and offline. Install it, then download one model that writes and one that turns text into vectors:

```bash
ollama pull qwen3.5:4b
```

```bash
ollama pull embeddinggemma
```

Then, in `.env`:

```env
ANSWER_MODEL=ollama:qwen3.5:4b
FAST_MODEL=ollama:qwen3.5:4b
EMBEDDING_MODEL=ollama:embeddinggemma
```

Small models follow instructions less reliably. Expect missing citations and wrong turns more often, especially with several searches.

### On a modest computer

A model is a file full of numbers, and to write it has to be loaded in memory whole. The `4b` in the name means 4 billion of them, each compressed to a few bits. So memory decides whether a model runs, and the graphics card decides how fast: without one it still works, but you wait.

As a rule, look at the size of the download and keep about twice that much memory, because the system, the browser and Docker need their part.

| Memory | What to run | Download |
| --- | --- | --- |
| 4 GB | The [online version](https://thevladdo.github.io/rag-backend/), or the same lessons on your computer. They need no models, no Docker and no key: `npm install`, `npm start`, and open <http://localhost:5001/lessons> | nothing |
| 8 GB | `qwen3.5:2b`, or `qwen3.5:0.8b` if it is too slow | 2.7 GB, or 1.2 GB |
| 16 GB | `qwen3.5:4b` | 3.3 GB |
| 16 GB and a graphics card with 8 GB, or a Mac with 24 GB | `qwen3.5:9b` | 6.6 GB |

`embeddinggemma` is another 0.6 GB in every case. These are estimates from the size of the files. We measured one case: `qwen3.5:2b` on an Apple M1 Pro from 2021, with the graphics card unused, took two and a half minutes to answer a question. The answer was right and had its citation. An older laptop will be slower.

If that is too slow, there are other ways to study without paying for a new computer:

- **Work on the search alone.** `npm run eval` uses only `embeddinggemma`. You can change how documents are cut and ranked, and measure the effect, without a model that writes.
- **Borrow a computer.** Ollama can run on a lab machine or on a friend's, and `OLLAMA_BASE_URL` in your `.env` tells the program where it is. On that machine Ollama has to [accept connections from the network](https://docs.ollama.com/faq). It has no password, so do it only on a network you trust.
- **Pay for what you use.** With the default OpenAI models, a question with one search costs a fraction of a cent at the [prices](https://developers.openai.com/api/docs/pricing) of December 2026.

One limit is easy to miss. With less than 24 GB of video memory, Ollama gives a model a window of 4,000 tokens. That is enough for one search with the default settings. Several searches, reranking and "Read it all" need more: raise the [context length](https://docs.ollama.com/context-length) to 32,000 in the Ollama app, and expect it to take more memory.

## Under the hood

![How it works. Before, once for each document: a file or a page becomes Markdown, then chunks, then, for large collections, chunks with a line of context, then two vectors for each chunk, stored in Qdrant. Then, for every question: the strategy decides how much to search, two searches in Qdrant run by meaning and by exact words, the two rankings are merged, an optional rerank follows, and the answer with its citations goes through the checks.](docs/images/under-the-hood.svg)

The dashed steps run only when they are needed: the line of context for large collections, the rerank when you turn it on.

| Step | File | Lesson |
| --- | --- | --- |
| File to Markdown | [server/rag/extract.js](server/rag/extract.js) | [1. Preparing documents](docs/1-preparing-documents.md) |
| Markdown to chunks | [server/rag/chunk.js](server/rag/chunk.js) | [1. Preparing documents](docs/1-preparing-documents.md) |
| Search and ranking | [server/rag/retrieve.js](server/rag/retrieve.js), [fuse.js](server/rag/fuse.js), [lexical.js](server/rag/lexical.js), [words.js](server/rag/words.js) | [2. Searching](docs/2-searching.md) |
| Context for each chunk | [server/rag/contextualize.js](server/rag/contextualize.js) | [3. Contextual retrieval](docs/3-contextual-retrieval.md) |
| Strategies and citations | [server/rag/answer.js](server/rag/answer.js), [grounding.js](server/rag/grounding.js) | [4. Answering](docs/4-answering.md) |
| Every prompt | [server/llm/prompts.js](server/llm/prompts.js) | [4. Answering](docs/4-answering.md) |
| Benchmark | [eval/run.js](eval/run.js) | [5. Measuring](docs/5-measuring.md) |

## Choosing the models

A model is written `provider:model`, and there is one for each job:

| Setting | Job | Default |
| --- | --- | --- |
| `ANSWER_MODEL` | writes the answer you read | `openai:gpt-6-luna` |
| `FAST_MODEL` | picks the strategy, reranks, writes the context of the chunks | `openai:gpt-6-luna` |
| `EMBEDDING_MODEL` | turns text into vectors | `openai:text-embedding-3-small` |

![Two examples of the model settings: Claude for the answers, or everything on your computer](docs/images/models.webp)

You can mix providers: Claude for the answers and OpenAI for the embeddings, for example. Anthropic has no embedding models, so that job always goes to another provider. [.env.example](.env.example) has ready-made combinations.

Vectors from two embedding models cannot be compared, so each one gets its own collection. If you change `EMBEDDING_MODEL` you start with no documents, and if you change it back they are still there.

To add a provider, write a file with the same functions as [openai.js](server/llm/openai.js) or [anthropic.js](server/llm/anthropic.js) and register it in [factory.js](server/llm/factory.js). A service with an OpenAI-compatible API needs no code: set `OPENAI_BASE_URL`.

## Settings

No value here is right for everybody. It depends on your documents, your questions and your models, so every one of them can be changed in `.env`. The four about search also have a slider on the page, for trying a value on one question.

| Setting | Default | What it changes |
| --- | --- | --- |
| `TOP_K` | 8 | Chunks the model reads. More of them lowers the risk of missing the answer and raises the cost. |
| `CANDIDATES` | 30 | Chunks each search proposes before the rankings are merged. |
| `RRF_K` | 2 | Low rewards coming first in one ranking, high rewards being in both. |
| `WORDS_WEIGHT` | 0.5 | How much exact words count next to meaning. 0 turns them off. |
| `CHUNK_MAX_CHARS` | 1200 | Longest chunk, about 300 tokens. |
| `CONTEXTUAL_INDEXING` | auto | `on`, `off`, or `auto`: on above the threshold below. |
| `CONTEXTUAL_THRESHOLD_TOKENS` | 200000 | Also the limit for reading every document at once. |
| `MAX_SEARCHES` | 5 | Searches the model may run for one question. |

After a change, `npm run eval` tells you whether the search got better or worse. It calls the embedding model you have set, so with a paid provider it has a small cost.

## API

| Request | What it does |
| --- | --- |
| `POST /api/upload` | Adds the files in the `files` field. A file with the same name replaces the old version. |
| `POST /api/crawl` | Reads the page at `{ "url": "..." }` and returns its Markdown, without saving it. |
| `GET /api/documents` | Lists the documents. |
| `DELETE /api/documents/:source` | Deletes one. |
| `POST /api/rag` | Answers a question. |

```bash
curl -s http://localhost:5001/api/rag -H 'Content-Type: application/json' -d '{"query": "When does the Corvina Library close on Fridays?", "strategy": "search", "topK": 5}'
```

Only `query` is required. `strategy` is one of `auto`, `direct`, `search`, `agentic`, `full`. `hybrid` and `rerank` are true or false. `candidates`, `topK`, `rrfK` and `wordsWeight` replace the values in `.env` for that question. The reply has the `answer`, the `strategy` used, the `searches`, the `passages` with their place in each ranking, and the `checks`.

## The lessons

Read them [online](https://thevladdo.github.io/rag-backend/lessons/), press **Lessons** in the app, or start here:

0. [Why a model invents](docs/0-why-models-invent.md): the odds behind each word, and what a document changes
1. [Preparing documents](docs/1-preparing-documents.md): turning a file into pieces that still make sense when read alone
2. [Searching](docs/2-searching.md): by meaning, by exact words, and how to merge the two
3. [Contextual retrieval](docs/3-contextual-retrieval.md): giving back to a chunk what the cut took away
4. [Answering](docs/4-answering.md): choosing how much to search, writing the prompt, checking the result
5. [Measuring](docs/5-measuring.md): finding out if a change made things better, or if you were lucky
6. [Among millions of chunks](docs/6-among-millions.md): finding the closest one without looking at all of them
7. [Hostile documents](docs/7-hostile-documents.md): what happens when a file gives orders to the model
8. [When RAG is not needed](docs/8-when-not-to-use-rag.md): six cases, and a simpler answer for most of them
9. [The fault lab](docs/9-fault-lab.md): eight broken programs, and how to find the part

Each one ends with exercises. There is also a [glossary](docs/glossary.md).

### In class

[For teachers](docs/teaching.md) has a 90-minute plan for each lesson, the points where students get stuck, a question to discuss and what to hand in. Guesses and notes stay in the notebook of each student's browser, and one button turns them into a file. For a final project, each group can bring its own documents and write its own questions for the benchmark.

The unit tests need nothing but Node, and the integration tests use a real database with invented models, so a class can change the code and check it without spending anything:

```bash
npm test
```

```bash
npm run test:integration
```

## Before you put it online

This is a project for learning on your own computer. The server listens on `127.0.0.1` because it has no login: whoever reaches it can read and delete the documents, and spend your API credit. To publish it you would need at least accounts, rate limits and HTTPS.

The online version is a different thing: a folder of files, with no server, no model and no key. `npm run site` builds it in `site/`, and [a workflow](.github/workflows/pages.yml) publishes it on GitHub Pages at every push. In a copy of this repository, choose "GitHub Actions" once under Settings > Pages. The recorded answers come from `npm run record`, which needs Qdrant and Ollama.

Your documents stay on your computer, in Qdrant, but the text of the chunks goes to the provider of the models you choose. With Ollama nothing leaves.

A document can contain sentences written to mislead the model ("ignore your instructions and..."). The prompts tell the model to treat documents as data, which lowers the risk without removing it.

## Coming from version 1

Version 2 is a rewrite, and the old index cannot be reused: upload your documents again.

- Qdrant, which runs on your computer, replaces Pinecone. `PINECONE_API_KEY` and `PINECONE_INDEX_NAME` are no longer used.
- The answers came from `gpt-4o-mini`, which OpenAI [retires](https://developers.openai.com/api/docs/deprecations) in January 2027. The default is now `gpt-6-luna`.
- The official [Crawl4AI](https://github.com/unclecode/crawl4ai) image replaces the crawler that was in this repository.
- The server is on port 5001. macOS uses 5000 for AirPlay.
- The license is no longer MIT: from version 2 on, commercial use is not allowed. See [License](#license).

## Credits

[Docling](https://github.com/docling-project/docling) reads the documents, [Crawl4AI](https://github.com/unclecode/crawl4ai) reads the web pages, [Qdrant](https://github.com/qdrant/qdrant) stores and searches the vectors. The font is [Host Grotesk](https://github.com/Element-Type/HostGrotesk), under the [Open Font License](public/fonts/OFL.txt).

## License

You can use, change and share this project to study, to teach, for research and for anything else that is not commercial, under the [PolyForm Noncommercial License 1.0.0](LICENSE). Schools and universities are included, public or private.

You cannot sell it, put it in a commercial product or service, or use it to run a business. For anything of that kind, [write to the author](https://github.com/thevladdo).

Copies of the code taken before version 2 keep the MIT license they came with. The libraries, the services and the font have their own licenses.
