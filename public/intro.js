// The opening titles of the online version, one continuous shot made of its real data:
//   a question is typed, dots whirl in and open into sheets, one for each chunk, that make a
//   curved wall, two lights run over it
//   looking for the answer, one by meaning and one by exact words, the camera runs with them and
//   dives onto the page that has it, the others turn into dots around the logo, and the screen
//   closes onto the map, which goes on from those same dots.
//
// The words are on the page and the wall is on a canvas. Both follow one clock.

import { coloursOf } from './map.js';
import { el, rise, svg } from './view.js';

// Milliseconds. Every line stays up long enough to be read without hurry.
const LETTER = 40;
const WALL = 3400; // the sheets start to whirl in
const MEANING = 7000; // the first light starts
const WORDS = 8900;
const PUSH = 11100; // the camera dives onto the page
const FOUND = 12500;
const RING = 16000;
const END = 19800;
const SWEEP = 1800; // how long a light takes

const LIT = 10; // sheets that each search lights up, its best ones
const DOT = 4.2; // as on the map

const OUT = 'cubic-bezier(.2, .8, .2, 1)';
const SPRING = 'cubic-bezier(.3, 1.7, .5, 1)';

const clamp = (value) => Math.min(1, Math.max(0, value));
const mix = (a, b, share) => a + (b - a) * share;
const smooth = (value) => clamp(value) ** 3 * (clamp(value) * (clamp(value) * 6 - 15) + 10);

/** Resolves when the page can start: `spot` tells the map where a dot is now, `lift` takes the last frame away. */
export async function playIntro({ points, chunks, questions }) {
  await document.fonts.load('600 20px "Host Grotesk Variable"').catch(() => {}); // the system font will do
  const page = [...document.querySelectorAll('header, main, footer')];
  for (const part of page) part.inert = true;

  const { question, replies, rankings } = questions[0];
  const answer = replies.search.passages[0].id;
  const scene = drawScene(question, chunks[answer], points.length);
  document.body.append(scene.screen, scene.mark, scene.skip);
  scene.play();
  const cards = layWall(points, chunks, rankings, answer, scene.found);
  const canvas = scene.screen.querySelector('canvas');

  let closing = null; // the animation that closes the screen onto the map
  let ringFrom = RING;
  let target = null;
  let dots = [];
  const clock = scene.screen.animate([], { duration: END });
  const time = () => clock.currentTime + (closing?.currentTime ?? 0);

  let running = true;
  requestAnimationFrame(function frame() {
    if (!running) return;
    dots = drawWall(canvas, cards, { t: time(), ringFrom, target, closed: closing?.effect.getComputedTiming().progress ?? 0 });
    requestAnimationFrame(frame);
  });

  const hands = new AbortController();
  await new Promise((resolve) => {
    clock.finished.then(resolve, () => {});
    scene.skip.addEventListener('click', resolve);
    addEventListener('keydown', ({ key }) => key === 'Escape' && resolve(), hands);
  });
  hands.abort();
  ringFrom = Math.min(RING, clock.currentTime);
  clock.pause();

  delete document.documentElement.dataset.intro; // the page is there again, under the screen
  for (const part of page) part.inert = false;
  scrollTo(0, 0);
  target = document.getElementById('stage').getBoundingClientRect();
  closing = scene.close(target, clock.currentTime);
  rise([...document.querySelectorAll('.top > :not(.brand), .library, .ask')], 250, 90);
  rise([...document.querySelectorAll('.asked button')], 700, 35);
  await closing.finished;
  running = false;

  const { left, top } = document.getElementById('stage').getBoundingClientRect();
  const spots = new Map(dots.map(({ id, x, y }) => [id, { x: x - left, y: y - top, radius: DOT, alpha: 0.92 }]));
  return {
    spot: (id) => spots.get(id),
    // Two frames later the map has drawn its own dots in the same places.
    lift: () => requestAnimationFrame(() => requestAnimationFrame(() => scene.screen.remove())),
  };
}

/* The words, the page with the answer and the logo */

function drawScene(question, { source, headings, text }, total) {
  const lines = text.split('\n').filter(Boolean);
  const [, , ...rows] = lines.filter((line) => line.startsWith('|')).map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()));
  const letters = [];
  const words = question.split(' ').flatMap((word) => {
    const spans = [...word].map((letter) => el('span', { textContent: letter }));
    letters.push(...spans);
    return [el('b', {}, ...spans), ' '];
  });

  const typed = el('p', { className: 'intro-question' }, ...words);
  const found = el(
    'article',
    { className: 'intro-page' },
    el('h3', { textContent: source }),
    el('small', { textContent: headings.join(' › ') }),
    el('p', { textContent: lines.filter((line) => !line.startsWith('|')).join(' ') }),
    ...rows.map((cells) => el('div', { className: question.includes(cells[0]) ? 'hit' : '' }, el('i'), ...cells.map((cell) => el('span', { textContent: cell })))),
  );
  const slot = el('div');
  const title = el('div', { className: 'intro-title' }, slot, el('h1', { textContent: 'rag-backend' }), el('p', { textContent: 'Ask your documents.' }), el('p', { textContent: 'See how the answer was made.' }));
  const subtitles = [
    ['First, a question'],
    [`The answer is somewhere in these ${total} pieces of text`],
    ['We look for it by ', el('b', { textContent: 'meaning' }), ' and by ', el('b', { textContent: 'exact words' })],
    ['There it is, and you know where it comes from'],
  ].map((line) => el('p', {}, ...line));
  const asked = el('p', { textContent: question });
  const bars = [el('div', { className: 'intro-bar' }, asked), el('div', { className: 'intro-bar' }, ...subtitles)];
  const layer = el('div', { className: 'intro-words' }, typed, found, title, ...bars);
  const screen = el('div', { className: 'intro', ariaHidden: 'true' }, el('canvas'), layer);
  const skip = el('button', { className: 'intro-skip', type: 'button', textContent: 'Skip the movie' });

  const mark = svg('svg', { viewBox: '0 0 28 28', class: 'intro-mark', 'aria-hidden': 'true' });
  const meaning = svg('circle', { cx: 8.5, cy: 9, r: 3, fill: '#b9a8ff' });
  const exact = svg('circle', { cx: 8.5, cy: 19, r: 3, fill: '#ffa56b' });
  const curves = ['M11.5 9c5 0 3 5 7 5', 'M11.5 19c5 0 3-5 7-5'].map((d) => svg('path', { d, pathLength: 1 }));
  const tile = svg('rect', { width: 28, height: 28, rx: 8, fill: '#17151f', opacity: 0 }); // seen only when the logo leaves the dark
  const node = svg('circle', { cx: 20, cy: 14, r: 3.5, fill: '#fff' });
  mark.append(tile, ...curves, meaning, exact, node);

  const act = (element, frames, delay, duration, easing = OUT, fill = 'both') => element.animate(frames, { delay, duration, easing, fill });

  return { screen, mark, skip, found, play, close };

  function play() {
    bars.forEach((bar, i) => {
      const away = { translate: `0 ${i ? 100 : -100}%` };
      act(bar, [away, { translate: '0 0' }], 0, 800);
      act(bar, [{ translate: '0 0' }, away], RING + 200, 900, 'cubic-bezier(.7, 0, .2, 1)', 'forwards');
    });
    act(skip, [{ opacity: 0 }, { opacity: 1 }], 600, 500);

    [[400, WALL], [WALL + 300, MEANING - 300], [MEANING - 200, PUSH + 300], [PUSH + 1200, RING]].forEach(([from, to], i) =>
      act(subtitles[i], [{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.94 }, { opacity: 0 }], from, to - from, 'linear'),
    );

    // The caret is the shadow of the last letter.
    letters.forEach((letter, i) => {
      const at = 450 + i * LETTER;
      const lasts = i === letters.length - 1 ? 700 : LETTER;
      act(letter, [{ opacity: 0 }, { opacity: 1 }], at, 1);
      act(letter, [{ boxShadow: '.07em 0 0 #b9a8ff' }, { boxShadow: '.07em 0 0 #b9a8ff' }], at, lasts, 'linear', 'none');
    });
    // The question goes up there and stays, so nobody forgets what we are looking for.
    act(typed, [{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.55 }, { transform: 'translateY(-46vh) scale(.22)', opacity: 0 }], WALL - 100, 650, 'cubic-bezier(.7, 0, .2, 1)', 'forwards');
    act(asked, [{ opacity: 0 }, { opacity: 1 }], WALL + 450, 350);

    act(found.querySelector('.hit i'), [{ scale: '0 1' }, { scale: '1 1' }], FOUND + 700, 700, 'cubic-bezier(.6, 0, .1, 1)');
    for (const other of found.children) {
      if (!['hit', 'H3'].some((it) => it === other.className || it === other.tagName)) act(other, [{ opacity: 1 }, { opacity: 0.55 }], FOUND + 700, 700);
    }

    // It becomes the white dot of the logo.
    const { left, top, width: size } = slot.getBoundingClientRect();
    Object.assign(mark.style, { left: `${left}px`, top: `${top}px`, width: `${size}px` });
    const to = `${left + (size * 20) / 28 - innerWidth / 2}px, ${top + size / 2 - innerHeight / 2}px`;
    act(found, [{ borderRadius: '22px' }, { transform: `translate(${to}) scale(.05)`, borderRadius: '50%' }], RING, 520, 'cubic-bezier(.7, 0, .3, 1)', 'forwards');
    act(found, [{ visibility: 'visible' }, { visibility: 'hidden' }], RING + 519, 1, 'linear', 'forwards');
    act(node, [{ scale: 0 }, { scale: 1 }], RING + 440, 520, SPRING);
    curves.forEach((curve, i) => act(curve, [{ strokeDashoffset: -1, opacity: 0 }, { opacity: 1, offset: 0.05 }, { strokeDashoffset: 0, opacity: 1 }], RING + 600 + i * 70, 520, 'cubic-bezier(.5, 0, .2, 1)'));
    [meaning, exact].forEach((dot, i) => act(dot, [{ scale: 0 }, { scale: 1 }], RING + 960 + i * 80, 480, SPRING));

    [...title.children].slice(1).forEach((line, i) =>
      act(line, [{ opacity: 0, translate: '0 .7em', filter: 'blur(10px)' }, { opacity: 1, translate: '0 0', filter: 'blur(0)' }], RING + 700 + i * 190, 760),
    );
  }

  function close({ left, top, right, bottom }, t) {
    const timing = { duration: 950, easing: 'cubic-bezier(.7, 0, .2, 1)', fill: 'forwards' };
    layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' });
    skip.remove();

    const icon = document.querySelector('.brand img');
    if (t > RING + 1300) {
      const from = mark.getBoundingClientRect();
      const to = icon.getBoundingClientRect();
      icon.style.visibility = 'hidden';
      tile.setAttribute('opacity', 1);
      mark.animate([{ transform: 'none' }, { transform: `translate(${to.x - from.x}px, ${to.y - from.y}px) scale(${to.width / from.width})` }], timing).onfinish = () => {
        icon.style.visibility = '';
        mark.remove();
      };
    } else mark.remove();

    const { clientWidth, clientHeight } = document.documentElement;
    return screen.animate(
      [{ clipPath: 'inset(0 round 0)' }, { clipPath: `inset(${top}px ${clientWidth - right}px ${clientHeight - bottom}px ${left}px round 26px)` }],
      timing,
    );
  }
}

/* The wall. One unit is the width of a sheet. */

const WIDTH = 260;
const HEIGHT = 168;
const MARGIN = 16; // around a blurred sheet, for its soft edge
const STEP = { x: 1.14, y: HEIGHT / WIDTH + 0.14 };

/** Gives each chunk its sheet and its place on the wall. */
function layWall(points, chunks, { dense, lexical }, answer, found) {
  const colours = coloursOf(points);
  const total = points.length;

  // As many columns as suit the screen, with the fewest holes in the last row.
  const ideal = Math.round(Math.sqrt((total * STEP.y * innerWidth) / (STEP.x * innerHeight * 0.74)));
  const holes = (columns) => Math.ceil(total / columns) * columns - total;
  const columns = [ideal, ideal - 1, ideal + 1, ideal - 2].filter((n) => n > 1).sort((a, b) => holes(a) - holes(b))[0];
  const rows = Math.ceil(total / columns);
  const at = (i) => ({ x: ((i % columns) - (columns - 1) / 2) * STEP.x, y: (Math.floor(i / columns) - (rows - 1) / 2) * STEP.y });

  const goal = at(points.findIndex(({ id }) => id === answer));
  const start = { x: -Math.sign(goal.x || 1) * columns * 0.2, y: -Math.sign(goal.y || 1) * rows * 0.16 };
  const ratio = found.offsetHeight / found.offsetWidth;

  const cards = points.map(({ id, source }, i) => {
    const place = at(i);
    const away = Math.hypot(place.x - start.x, place.y - start.y);
    const card = {
      id,
      ...place,
      colour: colours.get(source),
      angle: i * 2.39996, // around the logo, later
      tilt: Math.sin(i * 7.3) * 0.035,
      lands: WALL + 100 + away * 130,
      meaning: dense.indexOf(id) >= 0 && dense.indexOf(id) < LIT,
      words: lexical.indexOf(id) >= 0 && lexical.indexOf(id) < LIT,
      width: 1,
      height: HEIGHT / WIDTH,
    };
    // This one is on the page, to be read well: it has its own proportions.
    if (id === answer) {
      const width = Math.min(1, (STEP.y - 0.06) / ratio);
      return { ...card, found, tilt: 0, width, height: width * ratio };
    }
    const sharp = paper(chunks[id], card.colour, away < 2.4 ? 3 : 1.5); // the first ones are seen from close up
    return { ...card, sharp, blurred: blur(sharp) };
  });
  return { list: cards, goal: cards.find((card) => card.found), start, wide: columns * STEP.x, tall: rows * STEP.y };
}

function paper({ source, headings, text }, colour, detail) {
  const canvas = el('canvas', { width: WIDTH * detail, height: HEIGHT * detail });
  const context = canvas.getContext('2d');
  context.scale(detail, detail);
  context.fillStyle = '#fff';
  context.beginPath();
  context.roundRect(0, 0, WIDTH, HEIGHT, 12);
  context.fill();
  context.fillStyle = colour;
  context.beginPath();
  context.arc(22, 23, 5, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#17151f';
  const font = (weight, size) => (context.font = `${weight} ${size}px "Host Grotesk Variable", sans-serif`);
  font(600, 12);
  context.fillText(source, 34, 27, WIDTH - 50);
  font(600, 11);
  context.fillText(headings.at(-1) ?? '', 16, 48, WIDTH - 32);
  font(400, 10);
  let line = '';
  let y = 66;
  for (const word of text.split(/[\s|]+(?:[-:]{3,}[\s|]+)*/)) {
    if (context.measureText(`${line} ${word}`).width > WIDTH - 32) {
      context.fillText(line, 16, y);
      line = '';
      y += 14;
      if (y > HEIGHT - 10) break;
    }
    line += `${line && ' '}${word}`;
  }
  if (y <= HEIGHT - 10) context.fillText(line, 16, y);
  return canvas;
}

/** Done once for each sheet: blurring every frame would be too much for a small laptop. */
function blur(sheet) {
  const canvas = el('canvas', { width: (WIDTH + 2 * MARGIN) / 2, height: (HEIGHT + 2 * MARGIN) / 2 });
  const context = canvas.getContext('2d');
  context.filter = 'blur(3px)';
  context.drawImage(sheet, MARGIN / 2, MARGIN / 2, WIDTH / 2, HEIGHT / 2);
  return canvas;
}

/** Where the camera looks on the wall, from how far and at what angle. It never stops until it is in front of the page. */
function camera(t, { goal, start, wide, tall }, { width, height, lens }) {
  const far = Math.max((wide * lens) / (width * 0.92), (tall * lens) / (height * 0.72));
  const path = [
    [WALL + 200, start.x, start.y, lens / Math.min(430, width * 0.62), 0.75, 0.5, -0.24],
    [WALL + 1700, -start.x * 0.7, 0, far * 0.52, -0.6, 0.3, 0.14],
    [MEANING - 250, 0, 0, far * 0.98, 0.12, 0.12, -0.04],
    [MEANING + 550, wide * -0.24, tall * 0.08, far * 0.5, -0.55, 0.22, 0.1],
    [MEANING + 1350, wide * 0.24, tall * -0.04, far * 0.5, -0.5, 0.1, 0.05],
    [WORDS + 500, wide * 0.12, tall * -0.2, far * 0.55, 0.3, -0.45, -0.1],
    [WORDS + 1300, wide * -0.06, tall * 0.18, far * 0.58, 0.15, -0.4, -0.04],
    [PUSH, 0, 0, far * 0.98, -0.15, 0.1, 0.05],
    [PUSH + 550, goal.x * 0.85, goal.y * 0.85, far * 0.6, -0.4, 0.25, 0.12],
    [FOUND, goal.x, goal.y, (goal.width * lens) / goal.found.offsetWidth, 0, 0, 0],
  ].map(([at, x, y, distance, ...turns]) => [at, x, y, Math.log(distance), ...turns]); // or it would rush when it is close

  const next = path.findIndex(([at]) => t < at);
  const pose = next === 0 ? path[0] : next < 0 ? path.at(-1) : path[next].map((_, part) => through(path, next, part, t));
  const [, x, y, distance, yaw, pitch, roll] = pose;
  return { x, y, distance: Math.exp(distance), yaw, pitch, roll };
}

/** A curve that passes by every point without slowing down (a cubic Hermite spline). */
function through(path, next, part, t) {
  const slope = (i) => (path[i - 1] && path[i + 1] ? (path[i + 1][part] - path[i - 1][part]) / (path[i + 1][0] - path[i - 1][0]) : 0);
  const [a, b] = [path[next - 1], path[next]];
  const span = b[0] - a[0];
  const u = (t - a[0]) / span;
  return (1 + 2 * u) * (1 - u) ** 2 * a[part] + u * (1 - u) ** 2 * span * slope(next - 1) + u * u * (3 - 2 * u) * b[part] + u * u * (u - 1) * span * slope(next);
}

/** From the wall to the screen. `z` is how far a sheet stands out, `bend` how much the wall curves around the camera. */
function lookFrom({ x: cx, y: cy, distance, yaw, pitch, roll }, bend, { width, height, lens }) {
  const around = (x, z) => (bend < 1e-4 ? [x, z] : [Math.sin(x * bend) * (1 / bend - z), 1 / bend - Math.cos(x * bend) * (1 / bend - z)]);
  const [ax, az] = around(cx, 0);
  const turn = yaw + cx * bend;
  const [sy, cosy, sp, cp, sr, cr] = [Math.sin(turn), Math.cos(turn), Math.sin(pitch), Math.cos(pitch), Math.sin(roll), Math.cos(roll)];
  return (px, py, out = 0) => {
    const [wx, wz] = around(px, out);
    const [dx, dy, dz] = [wx - ax, py - cy, wz - az];
    const x = dx * cosy + dz * sy;
    const back = dz * cosy - dx * sy;
    const y = dy * cp - back * sp;
    const depth = Math.max(0.05, distance - dy * sp - back * cp);
    return { x: width / 2 + (lens * (x * cr - y * sr)) / depth, y: height / 2 + (lens * (x * sr + y * cr)) / depth, depth };
  };
}

/** Where a sheet is while it whirls in from the dark, first as a dot, and hits the wall. */
function whirl(card, i, t) {
  const landing = clamp((t - card.lands) / 1500);
  const left = (1 - landing) ** 3;
  const thud = left - 1.3 * landing * (1 - landing) ** 2; // a little too far, then back
  const side = i % 2 ? 1 : -1;
  return {
    landing,
    x: card.x + Math.cos(card.angle + left * 4) * left * 6,
    y: card.y + Math.sin(card.angle + left * 4) * left * 4,
    z: -13 * Math.max(0, thud) - 0.8 * Math.min(0, thud),
    spin: card.tilt + left * 3 * side,
    fold: Math.cos(left * 7), // it tumbles
  };
}

/** Draws one frame and returns where the dots are. */
function drawWall(canvas, wall, { t, ringFrom, target, closed }) {
  const { clientWidth: width, clientHeight: height } = canvas;
  const ratio = Math.min(2, devicePixelRatio || 1);
  if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio);
  if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio);
  const context = canvas.getContext('2d');
  const flat = () => context.setTransform(ratio, 0, 0, ratio, 0, 0);
  flat();
  context.clearRect(0, 0, width, height);

  const view = { width, height, lens: Math.max(width, height) * 0.8 };
  const now = Math.min(t, ringFrom);
  const focus = smooth((now - PUSH) / (FOUND - PUSH));
  const eye = camera(now, wall, view);
  const project = lookFrom(eye, (1 - focus) / (wall.wide * 0.62), view);
  const lights = [
    { colour: '#b9a8ff', across: 'x', size: wall.wide, share: (now - MEANING) / SWEEP },
    { colour: '#ffa56b', across: 'y', size: wall.tall, share: (now - WORDS) / SWEEP },
  ].map((light) => ({ ...light, at: mix(-light.size / 2 - 1, light.size / 2 + 1.5, smooth(light.share)), strength: Math.min(1, Math.sin(Math.PI * clamp(light.share)) * 3) }));
  const passed = ({ across, at }, card) => clamp((at - card[across]) / 0.7);
  const hurry = ringFrom < RING ? 0.4 : 1; // skipped: the dots have less time to get there

  const seen = wall.list.map((card, i) => {
    const place = whirl(card, i, now);
    const [a, b] = lights.map((light) => passed(light, card));
    const lit = Math.max(card.meaning * a, card.words * b);
    // The wall swells where a light is, and what it finds jumps out.
    const swell = lights.reduce((sum, { across, at, strength }) => sum + Math.exp(-(((at - card[across]) / 1.1) ** 2)) * strength, 0);
    const z = place.z + swell * (lit ? 1.1 : 0.6) + lit * 0.4 * (1 - focus) - (card.found ? 0 : focus * 5);
    const turn = clamp((t - ringFrom - (i % 23) * 18 * hurry) / (900 * hurry));
    const spot = project(place.x, place.y, z);
    // It is bright only where the camera looks, and what is too close to the lens fades away.
    const shade = 1 - 0.75 * clamp(Math.hypot(card.x - eye.x, card.y - eye.y) / (wall.wide * 0.6)) * (1 - lit);
    const near = clamp((spot.depth / eye.distance - 0.35) * 4);
    const bright = (1 - (1 - lit) * (0.5 * a + 0.34 * b)) * (card.found ? 1 : shade * (1 - focus * 0.7));
    // In the dark a sheet is covered, not transparent, or the ones behind would show through.
    const cover = card.found ? 0 : (1 - bright) * (1 - focus);
    const alpha = (clamp(place.landing * 3 - 0.8) * bright) / (1 - cover) * (card.found ? 1 : near);
    return { ...place, card, i, a, b, z, turn, near, spot, cover, alpha };
  });
  seen.sort((one, other) => other.spot.depth - one.spot.depth);

  // The sheet as the camera sees it: how one unit across and one unit down fall on the screen.
  const seenAs = ({ x, y, z, spin, fold }, spot) => {
    const [cos, sin, tiny] = [Math.cos(spin), Math.sin(spin), 0.01];
    const right = project(x + cos * tiny, y + sin * tiny, z);
    const down = project(x - sin * tiny, y + cos * tiny, z);
    const flip = Math.max(0.04, Math.abs(fold)) / tiny;
    return [(right.x - spot.x) * flip, (right.y - spot.y) * flip, (down.x - spot.x) / tiny, (down.y - spot.y) / tiny];
  };

  for (const sheet of seen) {
    const { card, i, alpha, turn, spot, landing, near } = sheet;
    const matrix = seenAs(sheet, spot);

    // The dot that opens into this sheet, with its trail. The dots around the logo are the same ones.
    const dot = clamp(landing * 8) * (1 - clamp(landing * 2 - 0.9)) * near;
    if (dot > 0.01) {
      const before = whirl(card, i, now - 50);
      const from = project(before.x, before.y, before.z);
      flat();
      context.strokeStyle = card.colour;
      context.fillStyle = card.colour;
      context.globalAlpha = dot * 0.4;
      context.lineWidth = DOT;
      context.beginPath();
      context.moveTo(from.x, from.y);
      context.lineTo(spot.x, spot.y);
      context.stroke();
      context.globalAlpha = dot;
      context.beginPath();
      context.arc(spot.x, spot.y, DOT, 0, Math.PI * 2);
      context.fill();
    }

    if (card.found) {
      const size = card.width / card.found.offsetWidth;
      card.found.style.transform = `matrix(${matrix.map((part) => part * size)}, ${spot.x - width / 2}, ${spot.y - height / 2})`;
      card.found.style.opacity = alpha;
    }
    const reach = Math.hypot(matrix[0], matrix[1]) + Math.hypot(matrix[2], matrix[3]);
    if (alpha <= 0.01 || turn >= 0.4 || spot.x + reach < 0 || spot.x - reach > width || spot.y + reach < 0 || spot.y - reach > height) continue;
    const shrink = 1 - turn * 2.4;
    const stand = ([a, b, c, d], { x, y }) => context.setTransform(a * ratio * shrink, b * ratio * shrink, c * ratio * shrink, d * ratio * shrink, x * ratio, y * ratio);

    stand(matrix, spot);

    // Lilac for meaning, apricot for exact words, half and half for both: the same as on the map.
    const [w, h] = [card.width + 0.13, card.height + 0.13];
    const halo = (colour, strength, left, share) => {
      if (strength <= 0.01) return;
      context.globalAlpha = alpha * strength * shrink * (1 - focus);
      context.fillStyle = colour;
      context.beginPath();
      context.roundRect(-w / 2 + w * left, -h / 2, w * share, h, left ? [0, 0.1, 0.1, 0] : share < 1 ? [0.1, 0, 0, 0.1] : 0.1);
      context.fill();
    };
    if (card.meaning) halo(lights[0].colour, sheet.a, 0, 1);
    if (card.words) halo(lights[1].colour, sheet.b, card.meaning ? 0.5 : 0, card.meaning ? 0.5 : 1);

    // Found: a ring spreads from the sheet while the light goes on.
    lights.forEach(({ colour, across, at, strength }, n) => {
      const spread = clamp((at - card[across]) / 3.5);
      if (!(n ? card.words : card.meaning) || !spread || spread === 1) return;
      const grown = spread * 0.9;
      context.globalAlpha = (1 - spread) * strength;
      context.strokeStyle = colour;
      context.lineWidth = 0.05 * (1 - spread);
      context.beginPath();
      context.roundRect(-(w + grown) / 2, -(h + grown) / 2, w + grown, h + grown, 0.1 + grown / 3);
      context.stroke();
    });
    if (card.found) continue;

    for (const [image, strength] of [[card.sharp, 1 - focus], [card.blurred, focus]]) {
      if (strength <= 0.01) continue;
      const margin = image === card.blurred ? (2 * MARGIN) / WIDTH : 0;
      context.globalAlpha = alpha * strength * shrink;
      context.drawImage(image, -(card.width + margin) / 2, -(card.height + margin) / 2, card.width + margin, card.height + margin);
    }
    if (sheet.cover > 0.01) {
      context.globalAlpha = sheet.cover * alpha * shrink;
      context.fillStyle = '#17151f';
      context.beginPath();
      context.roundRect(-card.width / 2, -card.height / 2, card.width, card.height, 12 / WIDTH);
      context.fill();
    }
  }
  flat();
  for (const light of lights) drawLight(context, light, wall, project);

  const centre = { x: width / 2, y: height / 2, rx: Math.min(width * 0.43, 660), ry: Math.min(height * 0.37, 420) };
  if (target) {
    centre.x = mix(centre.x, (target.left + target.right) / 2, closed);
    centre.y = mix(centre.y, (target.top + target.bottom) / 2, closed);
    centre.rx = mix(centre.rx, target.width * 0.3, closed);
    centre.ry = mix(centre.ry, target.height * 0.27, closed);
  }
  return seen.map(({ card, i, spot, turn }) => {
    // The sheets out of the picture come back from its edges.
    const [x, y] = [spot.x - width / 2, spot.y - height / 2];
    const pull = Math.min(1, (Math.hypot(width, height) * 0.6) / (Math.hypot(x, y) || 1));
    const ease = 1 - (1 - turn) ** 4;
    const angle = card.angle - (1 - ease) * 1.3 + Math.max(0, t - ringFrom) * 0.00016;
    const wide = 1 + (((i * 0.37) % 1) - 0.5) * 0.36;
    const dot = {
      id: card.id,
      x: mix(width / 2 + x * pull, centre.x + Math.cos(angle) * centre.rx * wide, ease),
      y: mix(height / 2 + y * pull, centre.y + Math.sin(angle) * centre.ry * wide, ease),
    };
    if (turn) {
      context.globalAlpha = 0.92 * clamp(turn * 4);
      context.fillStyle = card.colour;
      context.beginPath();
      context.arc(dot.x, dot.y, DOT * (1 + (1 - ease) * 1.6), 0, Math.PI * 2);
      context.fill();
    }
    return dot;
  });
}

/** A blade of light that runs over the wall, with a glow behind it. */
function drawLight(context, { colour, across, at, share, strength }, { wide, tall }, project) {
  if (share <= 0 || share >= 1) return;
  const length = (across === 'x' ? tall : wide) / 2 + 0.6;
  // Many short pieces, because the wall is curved.
  const line = (behind) => Array.from({ length: 25 }, (_, i) => (i / 12 - 1) * length).map((side) => (across === 'x' ? project(at - behind, side, 0.7) : project(side, at - behind, 0.7)));
  const trace = (points) => {
    context.beginPath();
    for (const { x, y } of points) context.lineTo(x, y);
  };
  const front = line(0);
  context.fillStyle = colour;
  for (const behind of [0.15, 0.3, 0.45, 0.6, 0.8, 1, 1.2, 1.4, 1.65, 1.9, 2.15, 2.4]) {
    context.globalAlpha = strength * 0.05;
    trace([...front, ...line(behind).reverse()]);
    context.fill();
  }
  context.strokeStyle = colour;
  for (const [thick, alpha] of [[16, 0.16], [7, 0.3], [2.5, 1]]) {
    context.globalAlpha = strength * alpha;
    context.lineWidth = thick;
    trace(front);
    context.stroke();
  }
  context.globalAlpha = 1;
}
