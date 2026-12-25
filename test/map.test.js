import assert from 'node:assert/strict';
import { test } from 'node:test';
import { project } from '../server/rag/map.js';

test('the first axis follows the widest difference, the second what is left', () => {
  const vectors = [[0, 0, 5], [100, 0, 5], [0, 10, 5], [100, 10, 5]];
  const [a, b, c, d] = project(vectors).map(([x, y]) => [Math.round(x), Math.round(y)]);
  assert.equal(a[0], c[0]);
  assert.equal(b[0], d[0]);
  assert.equal(a[0], -b[0]);
  assert.equal(a[1], b[1]);
  assert.equal(a[1], -c[1]);
});

test('empty, single and identical inputs give finite places', () => {
  assert.deepEqual(project([]), []);
  for (const vectors of [[[1, 2]], [[1, 2], [1, 2]]]) {
    for (const place of project(vectors)) assert.ok(place.every(Number.isFinite));
  }
});
