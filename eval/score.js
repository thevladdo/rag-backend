/** positions: for each question, the place of the right passage (1 is first, 0 is not found). */
export function score(questions, positions) {
  const recall = (list, k) => percent(list.filter((p) => p > 0 && p <= k).length / list.length);
  const result = {
    'recall@5': recall(positions, 5),
    'recall@8': recall(positions, 8),
    MRR: (positions.reduce((sum, p) => sum + (p && 1 / p), 0) / positions.length).toFixed(2),
  };
  for (const group of new Set(questions.map((q) => q.group))) {
    result[group] = recall(positions.filter((_, i) => questions[i].group === group), 5);
  }
  return result;
}

const percent = (share) => `${Math.round(share * 100)}%`;
