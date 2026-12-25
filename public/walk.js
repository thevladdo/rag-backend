// The game of lesson 6: finding the nearest chunk by walking on a graph, as HNSW does on its
// lowest level. The points are made up, the search is the real algorithm in thirty lines.

import { burst, dial, el, ordinal, rise, still, svg } from './view.js';

const COUNT = 140;
const NEAREST = 3; // links from each point to its closest ones

/** The same numbers every time, so that a class sees the same map. */
function random(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function makeGraph() {
  const next = random(20);
  const points = [];
  while (points.length < COUNT) {
    const point = { x: 20 + next() * 600, y: 20 + next() * 340 };
    if (points.every((other) => distance(point, other) > 21)) points.push({ ...point, index: points.length, links: new Set() });
  }
  const link = (a, b) => a.links.add(b.index) && b.links.add(a.index);
  for (const point of points) {
    const others = points.filter((p) => p !== point).sort((a, b) => distance(point, a) - distance(point, b));
    for (const other of others.slice(0, NEAREST)) link(point, other);
    if (point.index % 9 === 0) link(point, others[60 + Math.floor(next() * 60)]); // a few long shortcuts
  }
  return points;
}

/**
 * Walks from `entry` towards `question`, keeping the `width` best points found so far. It stops
 * when none of them has a neighbour closer than the worst of the list.
 */
export function walk(points, entry, question, width) {
  const seen = new Set([entry]);
  const from = new Map(); // which chunk led to which
  const far = (index) => distance(points[index], question);
  let open = [entry];
  let best = [entry];
  const path = [];
  while (open.length) {
    open.sort((a, b) => far(a) - far(b));
    const here = open.shift();
    if (best.length >= width && far(here) > far(best.at(-1))) break;
    path.push(here);
    for (const neighbour of points[here].links) {
      if (seen.has(neighbour)) continue;
      seen.add(neighbour);
      from.set(neighbour, here);
      if (best.length < width || far(neighbour) < far(best.at(-1))) {
        open.push(neighbour);
        best = [...best, neighbour].sort((a, b) => far(a) - far(b)).slice(0, width);
      }
    }
  }
  return { found: best[0], seen, path, from };
}

const nearest = (points, question) => points.reduce((best, p) => (distance(p, question) < distance(best, question) ? p : best)).index;

export function walkGame() {
  const points = makeGraph();
  const next = random(5332);
  const ENTRY = 0;
  let question, here, looked, steps, width = 1;

  const lines = svg('g', { class: 'links' });
  const trail = svg('g', { class: 'trail' });
  const star = svg('g', { class: 'target' });
  star.append(svg('circle', { r: 17 }), svg('circle', { r: 6 }));
  for (const point of points) for (const other of point.links) if (other > point.index) lines.append(svg('line', { x1: point.x, y1: point.y, x2: points[other].x, y2: points[other].y }));
  const dots = points.map((point) => {
    const dot = svg('g', { class: 'stop' });
    dot.append(svg('circle', { cx: point.x, cy: point.y, r: 17, class: 'reach' }), svg('circle', { cx: point.x, cy: point.y, r: 5 }));
    dot.addEventListener('click', () => step(point.index));
    dot.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      step(point.index);
    });
    return dot;
  });
  const drawing = svg('svg', { viewBox: '0 0 640 380', class: 'walk', role: 'group', 'aria-label': 'A map of 140 chunks joined by lines. You start from one and move to its neighbours.' });
  drawing.append(lines, trail, star, ...dots);

  const numbers = el('dl', { className: 'numbers' });
  const verdict = el('p', { className: 'verdict', role: 'status' });
  const stats = el('p', { className: 'verdict' });
  const figure = (label, value) => el('div', {}, el('dd', { textContent: value }), el('dt', { textContent: label }));

  function paint() {
    const near = points[here].links;
    dots.forEach((dot, i) => {
      const reachable = near.has(i);
      dot.setAttribute('class', `stop${i === here ? ' here' : reachable ? ' near' : looked.has(i) ? ' seen' : ''}`);
      for (const [name, value] of Object.entries({ tabindex: 0, role: 'button', 'aria-label': `Neighbour ${Math.round(distance(points[i], question))} away from the question` })) {
        if (reachable) dot.setAttribute(name, value);
        else dot.removeAttribute(name);
      }
    });
    numbers.replaceChildren(figure('away from the question', Math.round(distance(points[here], question))), figure(`chunks looked at, of ${COUNT}`, looked.size), figure('steps', steps));
  }

  function look() {
    for (const i of points[here].links) looked.add(i);
    paint();
    const closer = [...points[here].links].some((i) => distance(points[i], question) < distance(points[here], question));
    if (closer) {
      verdict.textContent = steps ? 'One of the neighbours is closer. Keep going.' : 'You’re the lit dot, the question is the orange target. Press the neighbour that gets you closest.';
      verdict.classList.remove('off');
      return;
    }
    const place = points.map((p) => distance(p, question)).sort((a, b) => a - b).indexOf(distance(points[here], question)) + 1;
    verdict.textContent = place === 1 ? `That’s the one. You looked at ${looked.size} chunks and skipped ${COUNT - looked.size}.` : `No neighbour is closer, so you’d stop here. But this is only the ${ordinal(place)} closest: the best one is behind a corner.`;
    verdict.classList.toggle('off', place !== 1);
    if (place === 1) burst(dots[here]);
  }

  function draw(from, to) {
    const line = svg('line', { x1: points[from].x, y1: points[from].y, x2: points[to].x, y2: points[to].y, pathLength: 1 });
    trail.append(line);
    if (!still.matches) line.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 320, easing: 'ease-out' });
  }

  function step(index) {
    if (!points[here].links.has(index)) return;
    draw(here, index);
    here = index;
    steps++;
    look();
  }

  let run = 0;
  async function letItWalk() {
    const mine = ++run;
    restart();
    const { found, seen, path, from } = walk(points, ENTRY, question, width);
    for (const index of path) {
      if (from.has(index)) draw(from.get(index), index);
      here = index;
      for (const i of points[here].links) looked.add(i);
      steps++;
      paint();
      if (!still.matches) await new Promise((resolve) => setTimeout(resolve, 210));
      if (mine !== run) return;
    }
    here = found;
    looked = seen;
    paint();
    const right = found === nearest(points, question);
    verdict.textContent = right ? `Found it. It opened ${path.length} chunks and looked at ${seen.size} of ${COUNT}.` : `It stopped at a chunk that isn’t the closest, after looking at ${seen.size}. Give it a longer list and try again.`;
    verdict.classList.toggle('off', !right);
    if (right) burst(dots[here]);
  }

  function restart() {
    [here, looked, steps] = [ENTRY, new Set([ENTRY]), 0];
    trail.replaceChildren();
    look();
  }

  function ask() {
    run++;
    do question = { x: 40 + next() * 560, y: 40 + next() * 300 };
    while (distance(question, points[ENTRY]) < 260);
    star.setAttribute('transform', `translate(${question.x} ${question.y})`);
    if (!still.matches) star.firstChild.animate([{ scale: 3, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 600, easing: 'cubic-bezier(.2,.8,.2,1)' });
    restart();
  }

  function measure() {
    const pick = random(5);
    const rounds = 300;
    let right = 0;
    let looks = 0;
    for (let i = 0; i < rounds; i++) {
      const question = { x: 20 + pick() * 600, y: 20 + pick() * 340 };
      const { found, seen } = walk(points, ENTRY, question, width);
      right += found === nearest(points, question);
      looks += seen.size;
    }
    stats.textContent = `On ${rounds} questions, with a list of ${width}: it finds the closest chunk ${Math.round((right / rounds) * 100)}% of the time, and looks at ${Math.round(looks / rounds)} chunks on average.`;
  }

  ask();
  measure();
  const nodes = [
    drawing,
    verdict,
    numbers,
    el('div', { className: 'row' }, el('button', { type: 'button', className: 'chip', textContent: 'Let the program walk', on: { click: letItWalk } }), el('button', { type: 'button', className: 'chip', textContent: 'Another question', on: { click: ask } })),
    el('div', { className: 'dials' }, dial(['Length of the list', 'How many good chunks it keeps in mind while it walks. In Qdrant this is hnsw_ef.', 1], [1, 20], width, (value) => measure((width = value)))),
    stats,
  ];
  rise([numbers, verdict]);
  return nodes;
}
