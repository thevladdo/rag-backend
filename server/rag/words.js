// How exact words are counted. The browser runs this file too, in lesson 2.

// How quickly repetitions stop adding score. 1.2 is the usual BM25 value.
const K1 = 1.2;

export function tokenize(text) {
  // \p{L} and \p{N} match letters and digits of any alphabet, so "café" stays whole.
  return text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

/** Returns a Map of word -> weight. BM25 also corrects for text length: chunks have a maximum size, so we leave that out. */
export function wordWeights(text) {
  const counts = new Map();
  for (const word of tokenize(text)) counts.set(word, (counts.get(word) ?? 0) + 1);
  return new Map([...counts].map(([word, n]) => [word, (n * (K1 + 1)) / (n + K1)]));
}
