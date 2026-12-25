// Two rankings into one. This file is also sent to the browser, where "How it works" runs it live.

/**
 * Reciprocal Rank Fusion. The two searches give scores on different scales, so they cannot be
 * added up. Positions can: a passage earns 1 / (k + position) from each ranking it appears in.
 *
 * A small k rewards being first. A large k rewards being in both lists, wherever.
 */
export function fuseRankings(rankings, { rrfK: k, wordsWeight }) {
  const fused = new Map();
  for (const [name, passages] of Object.entries(rankings)) {
    const weight = name === 'lexical' ? wordsWeight : 1;
    passages.forEach(({ score, ...passage }, i) => {
      const entry = fused.get(passage.id) ?? { ...passage, score: 0, ranks: {} };
      entry.score += weight / (k + i + 1);
      entry.ranks[name] = i + 1;
      fused.set(passage.id, entry);
    });
  }
  const sorted = [...fused.values()].sort((a, b) => b.score - a.score);
  sorted.forEach((passage, i) => (passage.ranks.fused = i + 1));
  return sorted;
}
