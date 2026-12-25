# Glossary

**Agent.** A model that decides its next step. Here it decides whether to search again, and for what.

**BM25.** A formula for ranking texts by the words they share with a question. Rare words count more, and repeating a word counts less each time.

**Chunk.** A piece of a document, the unit that is indexed and found.

**Context window.** The most text a model can receive at once, measured in tokens.

**Embedding.** A list of numbers that represents a text. Texts with similar meaning get similar numbers. Also called a dense vector.

**Fusion.** Merging several rankings into one. See RRF.

**Grounding.** Tying each claim in an answer to a source.

**Hybrid search.** Searching by meaning and by exact words, and merging the results.

**IDF.** Inverse document frequency: how rare a word is in the collection.

**Index.** What is computed from the documents in advance to make them searchable.

**LLM.** Large language model, the kind that writes text.

**MRR.** Mean reciprocal rank. For each question, 1 divided by the place of the right chunk, then the average. 1 means always first.

**PCA.** Principal component analysis. Here it reduces vectors of hundreds of numbers to two, to draw the map.

**Prompt caching.** The provider keeps the beginning of a prompt it has already processed, and charges less to read it again.

**Prompt injection.** Text inside a document that tries to give orders to the model.

**RAG.** Retrieval-augmented generation: search first, then have the model answer from what was found.

**Recall@k.** The share of questions whose right chunk is among the first k.

**Reranker.** A model that reads question and chunks together and puts the chunks in order again.

**Router.** The step that picks a strategy for each question.

**RRF.** Reciprocal rank fusion: each ranking gives a chunk 1 / (k + its place), and the points are added up.

**Sparse vector.** A vector with one entry per word, nearly all zero. It is how exact words are stored.

**Token.** The unit models read and charge for, about four characters in English.

**Vector database.** A database that finds the vectors closest to a given one. Here it is Qdrant.
