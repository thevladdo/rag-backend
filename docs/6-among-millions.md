# 6. Among millions of chunks

Code: [store.js](../server/rag/store.js), and `search` in particular

The example documents become 138 chunks. To answer a question, the database compares its vector with all 138 and keeps the closest. No trick is needed, and the result is exact.

Now make it a million. With `embeddinggemma` each vector has 768 numbers, so one question means 768 million multiplications, for every person who asks. The vectors alone take 3 GB, because each number uses 4 bytes. Comparing with everything still gives the right answer. It just gives it later and later.

## Looking at a few

The way out is to compare with a small part of the chunks, chosen well. In advance, the database links every chunk to some of its neighbours, the ones with similar vectors. At question time it starts from a chunk, looks at its neighbours, moves to the one closest to the question, and repeats.

Be the program for a minute. The orange target is the question. You see the whole map, while a program only sees the neighbours of the point it is on:

<!-- play: walk -->

![A map of chunks joined by lines, with a path that goes from neighbour to neighbour towards the question](images/play-walk.webp)

The first question goes well. Try the second one by moving to the closest neighbour each time, and you end up in a dead end: every neighbour is further away than where you are, and the right chunk is somewhere else.

The remedy is to keep a list of good chunks seen so far instead of one, and to go back to them when the road ends. Move the slider and read the last line. With a list of 1 the walk finds the closest chunk about two times out of three. With a list of 5 it nearly always does, and it looks at a few more chunks. That exchange, some more work for some more certainty, is the setting you will meet in every vector database.

## HNSW

The method used by Qdrant, and by most vector databases, is called [HNSW](https://arxiv.org/abs/1603.09320), hierarchical navigable small world. It adds two things to the game:

- **Levels.** Above the full map there are others with fewer and fewer chunks. The search starts from the emptiest, where one step covers a long distance, and goes down. It is like leaving the motorway for a main road, and then for a side street. The paper shows that the work then grows with the logarithm of the collection.
- **Better links.** When it builds the map it chooses neighbours in different directions, so that dead ends are rarer.

The name of the family is approximate nearest neighbour search. Approximate is meant literally: now and then it misses a chunk that an exact search would have found.

| Setting in Qdrant | Default | What happens if you raise it |
| --- | --- | --- |
| `m` | 16 | More links per chunk: fewer mistakes, more memory |
| `ef_construct` | 100 | More care when building the map: slower to index |
| `hnsw_ef` | same as `ef_construct` | A longer list at question time: fewer mistakes, slower |

## What this project does

It uses the defaults, and with the example documents the map is not even there. Qdrant builds one when a group of vectors goes over 10,000 KB, which is about 3,300 chunks of 768 numbers. Below that, comparing with everything is quicker than walking.

So the benchmark of [lesson 5](5-measuring.md) measures an exact search. If a collection grows from hundreds of chunks to hundreds of thousands, a new reason to miss the right one appears, and it has nothing to do with the embedding model or with the cut.

The search by exact words does not need any of this. It keeps, for each word, the list of the chunks that contain it, like the index at the end of a book. A question opens only the lists of its own words.

## Making vectors smaller

The other cost is memory. Three ideas, from the simplest:

- **Shorter vectors.** Some models are trained so that the first numbers of the list matter the most, and you can keep 256 of 768.
- **Rougher numbers.** One byte for each number instead of four makes the vectors four times smaller. One bit makes them 32 times smaller, and costs more precision. It is called quantization.
- **A second look.** Search on the rough vectors, take a hundred candidates, then compare those with the full ones, kept on disk.

The third one should sound familiar. It is what a reranker does in [lesson 2](2-searching.md): a cheap step that must not lose anything, followed by a careful one on the few that are left.

## Try it

1. In the game, find the shortest list that gets to 98%. How many chunks does it look at, compared with a list of 20?
2. How much memory do 10 million chunks take with `embeddinggemma`, and with the 1,536 numbers of `text-embedding-3-small`? And with one byte per number?
3. In `makeGraph`, in [walk.js](../public/walk.js), take away the long shortcuts and look at the last line again. What were they good for?
4. Add `params: { exact: true }` to the first search in `store.js`. With the example documents the benchmark should not move. Why?
5. How would you find out, on a large collection, how many chunks the approximate search is missing?

Next: [7. Hostile documents](7-hostile-documents.md)
