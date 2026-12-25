// The "exact words" half of hybrid search.
//
// Embeddings find passages that mean the same thing, and miss codes, acronyms and names:
// to them "MR-17" and "MR-71" look almost identical. So each chunk also gets a sparse
// vector with one entry per word.
//
// The score is BM25, split in two. Here we compute how much a repeated word counts inside a
// chunk. Qdrant multiplies it by IDF, how rare the word is in the whole collection, which it
// keeps up to date as documents come and go.

import { crc32 } from 'node:zlib';
import { wordWeights } from './words.js';

export function sparseVector(text) {
  // A sparse vector needs numbers as keys: the word's checksum does the job without a dictionary.
  const entries = new Map([...wordWeights(text)].map(([word, weight]) => [crc32(word), weight]));
  return { indices: [...entries.keys()], values: [...entries.values()] };
}
