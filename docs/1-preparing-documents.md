# 1. Preparing documents

Code: [extract.js](../server/rag/extract.js), [chunk.js](../server/rag/chunk.js), [ingest.js](../server/rag/ingest.js), [store.js](../server/rag/store.js)

A search returns pieces of documents, called chunks. If a piece is cut badly, no model can repair it later: a price without its table header is only a number. That is why this lesson comes before the ones about search.

Preparing happens once, when a document arrives. A question can then be answered without opening the files again.

| Step | From | To |
| --- | --- | --- |
| Extract | PDF, Word, web page | Markdown |
| Cut | Markdown | Chunks, each with the headings above it |
| Compute | Chunks | Two vectors each, one for meaning and one for words |
| Store | Vectors and text | Qdrant, a vector database |

## Everything becomes Markdown

A PDF describes where each letter goes on a page. It often does not say what is a title and what is a table. Copy a table out of a PDF and you usually get this:

```
User Items Loan period Bachelor's students 4 14 days Master's students 8 21 days
```

[Docling](https://github.com/docling-project/docling) looks at the page with models trained on layouts and tables, and writes the same thing in Markdown:

```
| User | Items | Loan period |
| --- | --- | --- |
| Bachelor's students | 4 | 14 days |
| Master's students | 8 | 21 days |
```

Now a program can tell that 14 days belongs to bachelor's students, and so can a language model. Headings are lines that start with `#`, and the number of `#` says how deep they are.

Web pages take another road. [Crawl4AI](https://github.com/unclecode/crawl4ai) opens them in a real browser, because many pages are empty until their scripts have run, and drops menus and footers. A menu repeated on every page would otherwise be found by every question that shares a word with it. The page shows you the text before adding it, since no automatic cleaning is always right.

From here on the program knows one format. If a PDF comes out badly, convert it by hand, look at the Markdown, and you will see what the search sees.

## Where to cut

Why cut at all? There are two reasons. The model has a limited amount of room and you pay for what it reads. And the search needs something small enough to have one subject: the vector of a whole regulation resembles every question about university a little, and none of them much.

The simplest method cuts every N characters. It is also the one that separates "the fee is" from "90 euro".

This project cuts where the author did:

1. A chunk never crosses a heading, and it remembers the headings above it.
2. Short paragraphs of the same section stay together, up to 1,200 characters.
3. A long table is cut between rows, and every piece repeats the header.
4. A long paragraph is cut between sentences. The last sentence of a piece also opens the next one, so an idea cut in two can still be read.

Here is the section on late returns of [library-tessari.md](../eval/docs/library-tessari.md) as the program stores it:

```json
{
  "headings": ["Tessari Library", "Borrowing", "Late returns"],
  "text": "A fine of 0.50 euros per day is charged for each overdue item, up to a maximum of 15 euros. [...]"
}
```

The text never says which library it is about. The headings do, so they are indexed together with the text. [Lesson 3](3-contextual-retrieval.md) is about the cases in which they are not enough.

Try it on a small document. Bring the slider down until the price table splits, and look at what the second piece begins with. Then keep going until the pieces stop making sense.

<!-- play: cut -->

![A document on the left and, on the right, the chunks it becomes, with a slider for their length](images/play-cut.webp)

## Other ways to cut

Semantic chunking computes a vector for each sentence and cuts where the topic changes. It sounds better, and it was worth checking. [Qu, Tu and Bao (2024)](https://arxiv.org/abs/2410.13070) compared it with fixed-size cuts and found that the extra computation was not justified by consistent gains. [Taiwo and Yusoff (2026)](https://arxiv.org/abs/2603.24556) compared several strategies and got the best results from cutting along the structure, which was also among the cheapest.

Structure helps only if there is one. A transcript of a meeting has no headings, and here it would be cut by paragraphs and sentences alone. If your documents are like that, this is the first file to change.

## How long

A short chunk is precise and may lack context. A long one has context, and its vector has to stand for several topics at once. 1,200 characters, about 300 tokens, is a common starting point.

It is a maximum. The 18 example documents become 138 chunks with an average of about 100 tokens, because most sections are short and are left alone. Raising the limit would change very little there, and a lot in a document made of long unbroken sections.

The right length depends on your documents, and [lesson 5](5-measuring.md) shows how to find out.

## Paying once

Computing vectors costs time or money, so the program avoids doing it twice. Each chunk gets an id computed from its content: the same file name, headings and text always give the same id. When you upload a new version of a document, there are three cases:

- The id is already stored. The chunk did not change, and nothing is computed.
- The id is new. The chunk is computed and stored.
- A stored id is no longer in the document. The chunk is deleted.

The order matters. The old chunks are deleted after the new ones are stored. If something fails halfway, the previous version is still there, and a second attempt starts from where the first one stopped.

One consequence may surprise you: the file name is the identity of a document. Two different files called `notes.md` are, for the program, two versions of the same one.

## When it goes wrong

| What you see | Where to look |
| --- | --- |
| "There's no text to read" | A scanned PDF with poor images. Look at the Markdown that Docling returns. |
| A figure is attributed to the wrong row | The table. Check that it is still a table in the Markdown. |
| The right document is found, but the wrong section | Sections without headings, or chunks that are too long. |
| The answer stops halfway | The end of the idea is in the next chunk. Read more chunks, or cut longer ones. |

## Try it

1. Upload a Markdown file twice and read the message. Then change one sentence and upload it again. How many chunks were new?
2. Set `CHUNK_MAX_CHARS=300`, restart, and run `npm run eval`. Then try 3000. Which kind of question suffers most in each case?
3. Convert a PDF of yours with a complicated table, and compare the Markdown with the original:

   ```bash
   curl -s -F file=@your-file.pdf http://localhost:8000/convert
   ```

4. In `chunk.js`, make the table pieces stop repeating the header. Which test fails, and what would a reader of that chunk be missing?
5. Take a text with no headings, such as a transcript, and paste it in the box above. What would you use to decide where to cut?

Next: [2. Searching](2-searching.md)
