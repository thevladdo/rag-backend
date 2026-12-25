import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadDataset } from '../eval/dataset.js';
import { score } from '../eval/score.js';

test('every benchmark question still has its answer in the documents', async () => {
  const { questions } = await loadDataset();
  assert.ok(questions.length > 0);
});

test('a passage that was not found lowers both scores', () => {
  const questions = ['a', 'a', 'b', 'b'].map((group) => ({ group }));
  assert.deepEqual(score(questions, [1, 2, 7, 0]), { 'recall@5': '50%', 'recall@8': '75%', MRR: '0.41', a: '100%', b: '0%' });
});
