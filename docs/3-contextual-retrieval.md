# 3. Contextual retrieval

Code: [contextualize.js](../server/rag/contextualize.js), and `contextPrompt` in [prompts.js](../server/llm/prompts.js)

Take a chunk that says "the fee rises to 90 euro". Which fee, and in which year? The paragraph before it said so, and the cut removed it. A search for "2026 enrolment fee" has nothing to hold on to.

In September 2024 [Anthropic described a fix](https://www.anthropic.com/engineering/contextual-retrieval): before indexing a chunk, give a model the whole document and that chunk, and ask for a line or two that place it. The line is indexed together with the chunk.

## The problem, on two libraries

The example documents have two libraries, each with a section called "Late returns". One charges a fine and the other blocks borrowing. Neither section names its library.

Switch things on one at a time. The highlighted words are the ones each chunk shares with the question:

<!-- play: context -->

![Two chunks about late returns, before and after adding the headings and a line of context](images/play-context.webp)

The first switch is free. The file name and the headings are already in the document, and this program always indexes them with the chunk. In a well organised document they do most of the work. The second switch costs a call to a model, and it is needed when the headings are missing or vague: "Section 4", "Notes", or a contract that says "the Supplier" for thirty pages.

The search by meaning gains too, because the vector is computed on the longer text.

## What Anthropic measured

Their article counts how often the right chunk is missing from the first 20 results:

| Method | Missing |
| --- | --- |
| Embeddings | 5.7% |
| Embeddings with context | 3.7% |
| The same, plus exact words with context | 2.9% |
| The same, plus reranking | 1.9% |

Those are averages over Anthropic's own test collections, so take the direction from them and measure the size of the gain on yours.

## The prompt

The model receives the document, then the excerpt, and these instructions (shortened here):

```
Given a document and one excerpt from it, write the missing context: one or two
sentences, 60 words at most, that name the subject, the time or scope it applies to,
and what any pronoun or abbreviation in the excerpt stands for.

Take everything from the document and add nothing of your own.
Do not summarise or repeat the excerpt.
```

Each sentence is there for a reason. Without the word limit, the line can grow longer than the chunk and hide it. Without "do not repeat", you pay for words the index already has.

## Who reads the generated line

Only the search. The answering model receives the original chunk, never the added line.

To see why, look at what a small model can do. We gave `qwen3.5:2b` the Tessari Library document and its section on late returns. It wrote:

> The fees described in this excerpt apply to books and other materials borrowed from the library by students or staff over the past year. This fine applies to overdue items that have not been returned to the institution yet.

It says "the library" without saying which one, and that was the only thing it had to do. And "over the past year" is not in the document: the model made it up.

As a line for the search, the damage is small: it is a little noise that helps nobody. If it reached the answer, "over the past year" would arrive on the page with a citation next to it. So the program keeps generated text and original text apart, and what gets cited is always original.

It is also a reason to look at a few of these lines before paying for thousands. A larger model may do much better on the same prompt. The only way to know is to read them.

## When to turn it on

It takes one model call per chunk, each with the document inside, so it has to be worth it. The same article gives a rule for small collections: below 200,000 tokens, about 500 pages, you can skip retrieval and put everything in the prompt.

`CONTEXTUAL_INDEXING=auto` uses that number as a switch:

- Below 200,000 tokens, chunks are indexed as they are. If you want the model to read everything, there is the "Read it all" strategy.
- Above, every new chunk gets its line of context, and "Read it all" is refused.

The switch looks at the collection when a document arrives. Documents indexed before the threshold keep their plain chunks until you upload them again. The page shows, next to each document, how many chunks have context.

## Keeping the cost down

Take a document of 10 pages. It has about 4,000 tokens and becomes some 40 chunks, so writing its lines means sending the document 40 times: 160,000 tokens to say 4,000.

The trick is that the document is identical every time. It goes at the start of the prompt, where providers can cache it: they keep what they have already read and charge less to read it again. The first call for a document goes out alone and fills the cache. Then the others run four at a time and read from it. Providers only cache prompts above a minimum length, so very short documents gain nothing.

Put in the size of your collection:

<!-- play: cost -->

![A calculator for the calls and the tokens needed to write the context of a collection](images/play-cost.webp)

Long documents have a limit. Over 60,000 characters, the model sees the opening, which usually says what the document is, plus the area around the chunk.

And you pay once. A chunk that did not change keeps its line when you upload a new version of the document, as [lesson 1](1-preparing-documents.md) explains. The opposite also holds: if the rest of the document changes and the chunk does not, its line stays the old one.

## Try it

1. Load the example documents, then set `CONTEXTUAL_INDEXING=on` and load them again. The page now says how many chunks have context.
2. Run `npm run eval -- --contextual` to compare the two indexes. Look at the `context` column: those questions need something the chunk itself does not say. This run makes one model call per chunk, 138 with the example documents, so mind the cost.
3. Read the generated lines in the Qdrant dashboard, at <http://localhost:6333/dashboard>. Can you find one that is wrong, or that adds nothing?
4. The file name and the headings are indexed with every chunk too. Remove them from `searchableText` in [ingest.js](../server/rag/ingest.js) and measure again. How much context were they already giving, for free?
5. Rewrite `contextPrompt` for a kind of document you know well, such as contracts, recipes or lecture notes. What does a chunk of those lose when it is cut?

Next: [4. Answering](4-answering.md)
