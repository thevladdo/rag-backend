# 2. Searching

Code: [retrieve.js](../server/rag/retrieve.js), [lexical.js](../server/rag/lexical.js), [words.js](../server/rag/words.js), [fuse.js](../server/rag/fuse.js)

The model that answers will read about eight chunks. This lesson is about choosing them, among hundreds or thousands, in a fraction of a second. If the right one is left out, the answer cannot be right.

There are two ways to look, and they fail on different questions.

## By meaning

An embedding model turns a text into a list of numbers. It was trained so that texts with similar meaning get similar lists. The list has a fixed length, 768 numbers for `embeddinggemma` and 1,536 for `text-embedding-3-small`, whether the text is one word or a page.

Think of the list as an arrow that points somewhere. Two arrows that point the same way have a similarity of 1, and two at a right angle have 0. The measure is called cosine similarity, and the search returns the chunks whose arrows are closest to the arrow of the question.

This version has two dimensions instead of 768, and we chose the directions by hand:

<!-- play: meaning -->

![Four arrows, one for each chunk, and an orange one for the question, with the similarity to each](images/play-meaning.webp)

With the real model, we compared the question "I can't eat gluten, what are my options at lunch?" with three sentences:

| Sentence | Similarity |
| --- | --- |
| The canteen prepares a separate meal for people with coeliac disease. | 0.49 |
| The canteen closes at 14:30. | 0.35 |
| The library lends laptops for three days. | 0.28 |

The first one wins without sharing a single useful word with the question. Look at the other two, though. A sentence about laptops still gets 0.28, so the number alone does not say if a chunk is relevant. What counts is the order. That is why the program has no "minimum similarity" setting: the right threshold would change with every model.

When you change embedding model, every chunk has to be computed again, because arrows from two models live in different spaces. The program keeps one collection per model, so you can go back without paying again.

## By exact words

The same model gives "form MR-17" and "form MR-71" a similarity of 0.77. For anyone filling in a form they are two different things.

BM25, a formula from the nineties, looks at the words themselves. A chunk earns points for each word it shares with the question, and two rules decide how many:

- **Rare words count more.** If every chunk contains "form", the word says nothing. If only one contains "17", it says almost everything.
- **Repetition counts less each time.** A word that appears once gives 1 point, twice 1.38, ten times 1.96. It never gets past 2.2, so a chunk cannot win by repeating itself.

Write your own question here. Try a code, then ask the same thing with other words, for example "my badge was stolen":

<!-- play: words -->

![Five chunks ordered by the points their words earn, with the shared words highlighted](images/play-words.webp)

Look at the points in the first example: "is" is worth as much as "17", because each appears in one chunk out of five. In a real collection "is" is everywhere and is worth almost nothing. Rarity needs a crowd.

With "my badge was stolen" nothing is found, although two of the chunks are about exactly that. Each method covers the blind spot of the other.

In Qdrant each chunk has both: a dense vector for meaning and a sparse one for words. Sparse means that the list has one place for every possible word and is almost all zeros, so only the words that are there get written down.

## Two rankings into one

The two searches give scores on different scales. A similarity of 0.49 and 7.3 points cannot be added up. Places can be compared, though. With reciprocal rank fusion (RRF) each ranking gives a chunk

```
weight / (k + place)
```

and the points are added up. A chunk found by both searches collects twice.

Here is a real case, the question "What is form TC-05 for?" on the example documents, with `k = 2` and exact words at half weight:

| Chunk | By meaning | By words | Points |
| --- | --- | --- | --- |
| internships.md, How to start | 1st | 1st | 1/3 + 0.5/3 = 0.50 |
| registry-forms-catalogue.md, opening | 2nd | 10th | 1/4 + 0.5/12 = 0.29 |
| registry-forms-catalogue.md, Forms about money | 3rd | 5th | 1/5 + 0.5/7 = 0.27 |
| internships.md, Expenses | 8th | 2nd | 1/10 + 0.5/4 = 0.23 |

What does `k` do? Look at the points for the first and the last of 30 places:

| | 1st place | 30th place | Ratio |
| --- | --- | --- | --- |
| k = 60 | 0.0164 | 0.0111 | 1.5 |
| k = 2 | 0.3333 | 0.0313 | 10.7 |

With `k = 60` the winner gets only one and a half times the points of the last. Two mediocre places add up to more than one first place.

In this example chunk 1 has the answer. The search by meaning puts it first, and the search by words does not find it. Raise `k`, then the weight of the words, and watch it sink:

<!-- play: ranking -->

![Two rankings that merge into one, with a slider for k and one for the weight of exact words](images/how.webp)

## What happened when we measured it

60 is the value most tutorials use. It comes from experiments with rankings of a thousand results, and here each ranking has 30. We ran the benchmark of [lesson 5](5-measuring.md), 60 questions on 138 chunks, with `embeddinggemma`:

| Search | In the first 5 | In the first 8 | MRR | First place, all questions | First place, questions with codes |
| --- | --- | --- | --- | --- | --- |
| Meaning only | 100% | 100% | 0.89 | 80% | 75% |
| Exact words only | 70% | 80% | 0.57 | 48% | 92% |
| Both, k = 60, same weight | 88% | 93% | 0.74 | 62% | 92% |
| Both, k = 2, same weight | 98% | 100% | 0.82 | 68% | 92% |
| **Both, k = 2, words at 0.5** | 100% | 100% | 0.88 | 78% | 83% |

Three things to notice:

- With the textbook value, hybrid search was **worse** than meaning alone. It lost questions that a plain vector search had found.
- Exact words are the best at codes and the worst at paraphrases, where they put the right chunk first 14% of the time.
- Even with the values chosen here, hybrid only draws with meaning alone overall. It gains on codes and loses a little elsewhere.

So why keep it? Because these documents are few and clean. In a large collection full of product codes, article numbers and surnames, the balance can change. The switch and the sliders on the page are there to find out.

One caution: the values were chosen on the same 60 questions used to report them, so they flatter themselves. A serious test keeps some questions aside and uses them once, at the end. Qdrant's guide to [tuning hybrid search](https://qdrant.tech/documentation/search-tuning/how-to-tune-hybrid-search/) recommends the same. Note that Qdrant counts places from zero, so its `k = 2` corresponds to `k = 1` here.

## Reading the chart on the page

After each question, the page draws what you have just read about: the ranking by meaning on the left, the one by words on the right, and in the middle the chunks the model received.

![The chart after a real question, next to the chunks the model has read](images/why.webp)

Three shapes are worth recognising. A line on both sides is a chunk both searches agree on. A line on one side only was found by one search, and tells you which one you would miss. A line that climbs from far down is a chunk that got in thanks to being in both lists, and it is the first suspect when an odd chunk appears.

## Reranking

Both searches compare the question with vectors computed in advance, before anyone asked anything. A reranker reads the question and the chunks together, so it can tell "right topic" from "right answer", or this year's rule from last year's.

It is slower and costs a call to the fast model, so it only sees the candidates that got this far. This is a common pattern in search: a cheap step that must not lose anything, then an expensive one that puts things in order. On the page it is the "Rerank at the end" switch.

A model asked for a list of numbers may repeat one, invent one or forget some. `applyRanking` puts up with all three.

## Which setting to touch

| What you see | What to try |
| --- | --- |
| The right chunk is never there | More `CANDIDATES`, or another embedding model. If the words of the document are very different from those of the questions, see [lesson 3](3-contextual-retrieval.md). |
| It is there, but among the last | Reranking, or a larger `TOP_K`. |
| Codes and names are missed | Raise `WORDS_WEIGHT`. |
| Chunks that share only common words get in | Lower `WORDS_WEIGHT`. |
| The model gets lost among too many chunks | A smaller `TOP_K`. |

## Try it

1. In the ranking above, find the lowest `k` at which the right chunk loses first place. Then change the weight of the words and look for it again.
2. Ask "What is form TC-05 for?" with exact words off and then on. Look at the two rankings in the chart.
3. Run `RRF_K=60 WORDS_WEIGHT=1 npm run eval` and compare it with the default. Add `-- --misses` to see which questions were lost.
4. Write ten questions about documents of your own, as [lesson 5](5-measuring.md) explains. Do the values chosen here still win?
5. Set `TOP_K` to 3 and then to 20. What do you gain, and what do you pay?
6. Our words are compared as they are, so "closes" and "closing" are different. Change `tokenize` in `words.js` to cut common endings, and measure. Did it help, and what would happen with another language?

Next: [3. Contextual retrieval](3-contextual-retrieval.md)
