// The picture on the home page: every chunk as a dot, near the chunks that mean similar things.
//
// A vector has hundreds of numbers and a screen has two directions. PCA (principal component
// analysis) finds the two directions along which the chunks differ most, and drops the rest.
// Dots that look close may be far apart, like in a shadow. The search uses the full vectors.

import * as store from './store.js';

const MAX_DOTS = 2000;
const ROUNDS = 40;

export async function drawMap() {
  const chunks = await store.sampleVectors(MAX_DOTS);
  const places = project(chunks.map((chunk) => chunk.vector));
  return chunks.map(({ id, source, headings }, i) => ({ id, source, headings, x: places[i][0], y: places[i][1] }));
}

/** Array of vectors -> array of [x, y], each between -1 and 1. */
export function project(vectors) {
  if (!vectors.length) return [];
  const size = vectors[0].length;
  const mean = new Float64Array(size);
  for (const vector of vectors) for (let i = 0; i < size; i++) mean[i] += vector[i] / vectors.length;
  let rows = vectors.map((vector) => Float64Array.from(vector, (value, i) => value - mean[i]));

  const axes = [];
  for (let n = 0; n < 2; n++) {
    const direction = widestDirection(rows, size);
    const along = rows.map((row) => dot(row, direction));
    axes.push(along);
    // Remove what this axis already shows, so the next one shows something else.
    rows = rows.map((row, r) => row.map((value, i) => value - along[r] * direction[i]));
  }
  const reach = axes.map((axis) => Math.max(...axis.map(Math.abs)) || 1);
  return vectors.map((_, r) => [axes[0][r] / reach[0], axes[1][r] / reach[1]]);
}

/** Power iteration: keep multiplying a vector by the data and it turns towards the widest direction. */
function widestDirection(rows, size) {
  let direction = Float64Array.from({ length: size }, (_, i) => Math.sin(i + 1)); // any fixed start: same map every time
  for (let round = 0; round < ROUNDS; round++) {
    const next = new Float64Array(size);
    for (const row of rows) {
      const weight = dot(row, direction);
      for (let i = 0; i < size; i++) next[i] += weight * row[i];
    }
    const length = Math.hypot(...next);
    if (length < 1e-12) return new Float64Array(size); // all the vectors are the same
    direction = next.map((value) => value / length);
  }
  return direction;
}

function dot(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}
