import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseModel } from '../server/llm/factory.js';
import { fuseRankings } from '../server/rag/fuse.js';
import { checkAnswer } from '../server/rag/grounding.js';
import { applyRanking } from '../server/rag/retrieve.js';

const passage = (number, text) => ({ number, source: 'doc.md', headings: [], text });

test('citations are matched against the passages the model received', () => {
  const checks = checkAnswer('Yes [1], and also [2, 7].', [passage(1, 'x'), passage(2, 'y')]);
  assert.deepEqual(checks.cited, [1, 2]);
  assert.deepEqual(checks.invalidCitations, [7]);
});

test('a figure that appears nowhere is reported', () => {
  const passages = [passage(1, 'The fee is 1,250 euro, due by 09:30.')];
  assert.deepEqual(checkAnswer('It costs 1.250 euro at 9:30 [1].', passages).unsupportedNumbers, []);
  assert.deepEqual(checkAnswer('It costs 1300 euro [1].', passages).unsupportedNumbers, ['1300']);
  assert.deepEqual(checkAnswer('Until 22:30 [1].', passages).unsupportedNumbers, ['22:30']);
  assert.deepEqual(checkAnswer('In 2027 it stays.', passages, 'And in 2027?').unsupportedNumbers, []);
  assert.deepEqual(checkAnswer('1. first\n2. second', passages).unsupportedNumbers, []); // numbers of a list
});

test('fusion rewards agreement, and a small k protects the first place', () => {
  const list = (...ids) => ids.map((id) => ({ id, score: 0.5 }));
  const order = (settings) =>
    fuseRankings({ dense: list('best', 'x', 'both'), lexical: list('y', 'z', 'both') }, settings).map((p) => p.id);
  assert.equal(order({ rrfK: 60, wordsWeight: 1 })[0], 'both');
  assert.equal(order({ rrfK: 2, wordsWeight: 0.5 })[0], 'best');
});

test('reranking survives a model that repeats, invents and forgets numbers', () => {
  const passages = ['a', 'b', 'c', 'd'].map((id) => ({ id, ranks: { fused: 1 } }));
  const result = applyRanking(passages, [3, 3, 99, 0, 1]);
  assert.deepEqual(result.map((p) => p.id), ['c', 'a', 'b', 'd']);
});

test('only the first colon separates provider and model', () => {
  assert.deepEqual(parseModel('ollama:qwen3.5:4b'), { provider: 'ollama', model: 'qwen3.5:4b' });
  for (const wrong of ['gpt-6-luna', ':x', 'openai:', 'acme:x', 'toString:x']) {
    assert.throws(() => parseModel(wrong), { status: 500 }, wrong);
  }
});
