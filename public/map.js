// One dot per chunk, on a canvas, in three states:
//   rest      every dot has the colour of its document
//   thinking  a wave crosses the dots while the server works
//   found     the camera moves to the passages the model has read, the others fade
//
// Every value drifts towards a target. A new question in the middle of a movement changes the
// targets, and nothing has to be stopped or restarted.

const PALETTE = ['#b9a8ff', '#ffa56b', '#7fd9bd', '#83c5ff', '#ff94b8', '#f0d36e', '#d5d2e3', '#8f7bf0'];
export const MEANING = '#b9a8ff';
export const WORDS = '#ffa56b';

const still = matchMedia('(prefers-reduced-motion: reduce)');

/** One colour per document. */
export const coloursOf = (points) => new Map([...new Set(points.map((p) => p.source))].sort().map((s, i) => [s, PALETTE[i % PALETTE.length]]));

/** `caption`, if there is one, is the text at the bottom of the canvas: the dots stay above it. */
export function createMap(canvas, tip, caption) {
  const context = canvas.getContext('2d');
  const camera = { x: 0, y: 0, zoom: 1 };
  let aim = { x: 0, y: 0, zoom: 1 };
  let dots = [];
  let colours = new Map();
  let hovered = null;
  let thinkingSince = 0;
  let running = false;
  let last = 0;
  let floor = 72;

  const size = () => ({ width: canvas.clientWidth, height: canvas.clientHeight });

  function edges() {
    const { width, height } = size();
    return { width, height, margin: { x: Math.min(110, width * 0.1), top: 96, bottom: floor } };
  }

  function place(x, y) {
    const { width, height, margin } = edges();
    return {
      x: width / 2 + (x - camera.x) * camera.zoom * (width / 2 - margin.x),
      y: margin.top + (height - margin.top - margin.bottom) * (0.5 - ((y - camera.y) * camera.zoom) / 2),
    };
  }

  /** The opposite of place(), with the camera at rest. */
  function unplace({ x, y, ...look }) {
    const { width, height, margin } = edges();
    return { ...look, x: (x - width / 2) / (width / 2 - margin.x), y: 1 - (2 * (y - margin.top)) / (height - margin.top - margin.bottom) };
  }

  function draw(now) {
    const { width, height } = size();
    const ratio = devicePixelRatio || 1;
    if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio);
    if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);

    const step = Math.min(50, now - last);
    last = now;
    let moving = thinkingSince > 0;
    // Covers the same share of the distance per second at any refresh rate.
    const drift = (value, target, speed) => {
      if (still.matches || Math.abs(target - value) < 0.0004) return target;
      moving = true;
      return value + (target - value) * (1 - Math.exp((-speed * step) / 1000));
    };

    for (const key of ['x', 'y', 'zoom']) camera[key] = drift(camera[key], aim[key], 3.2);

    if (caption) floor = drift(floor, Math.max(72, height - caption.offsetTop + 16), 4.5);

    const wave = thinkingSince ? (((now - thinkingSince) / 1700) % 1) * Math.hypot(width, height) * 0.62 : 0;
    const labels = [];
    for (const dot of dots) {
      if (now < dot.wakes && !still.matches) moving = true;
      else for (const key of ['x', 'y', 'radius', 'alpha']) dot[key] = drift(dot[key], dot.to[key], 4.5);

      const { x, y } = place(dot.x, dot.y);
      let { radius, alpha } = dot;
      if (thinkingSince) {
        const distance = Math.abs(Math.hypot(x - width / 2, y - height / 2) - wave);
        const lift = Math.max(0, 1 - distance / 70);
        radius += lift * 2.6;
        alpha = Math.min(1, alpha * 0.45 + lift * 0.8);
      }
      if (dot === hovered) radius += 2;

      context.globalAlpha = alpha;
      context.fillStyle = dot.found && !dot.found.meaning ? WORDS : dot.found ? MEANING : dot.colour;
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
      if (dot.found?.meaning && dot.found.words) {
        context.fillStyle = WORDS;
        context.beginPath();
        context.arc(x, y, radius, -Math.PI / 2, Math.PI / 2);
        context.fill();
      }
      if (dot.found) labels.push({ x, y, alpha, text: dot.found.number });
    }

    context.fillStyle = '#17151f';
    context.font = '600 12px "Host Grotesk Variable", sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    for (const { x, y, alpha, text } of labels) {
      context.globalAlpha = alpha;
      context.fillText(text, x, y + 0.5);
    }
    context.globalAlpha = 1;

    running = moving;
    if (moving) requestAnimationFrame(draw);
  }

  function wake() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(draw);
  }

  function rest() {
    aim = { x: 0, y: 0, zoom: 1 };
    for (const dot of dots) {
      dot.found = null;
      dot.to.radius = dots.length > 600 ? 2.6 : 4.2;
      dot.to.alpha = 0.92;
    }
  }

  canvas.addEventListener('pointermove', ({ offsetX, offsetY }) => {
    let nearest = null;
    let best = 16;
    for (const dot of dots) {
      const { x, y } = place(dot.x, dot.y);
      const distance = Math.hypot(x - offsetX, y - offsetY);
      if (distance < best) [nearest, best] = [dot, distance];
    }
    if (nearest === hovered) return;
    hovered = nearest;
    tip.hidden = !nearest;
    if (nearest) {
      const { x, y } = place(nearest.x, nearest.y);
      tip.textContent = [nearest.source, ...nearest.headings.slice(-1)].join(', ');
      tip.style.setProperty('--x', `${Math.min(Math.max(x, 130), canvas.clientWidth - 130)}px`);
      tip.style.setProperty('--y', `${y}px`);
    }
    wake();
  });
  canvas.addEventListener('pointerleave', () => {
    hovered = null;
    tip.hidden = true;
    wake();
  });
  const resized = new ResizeObserver(wake);
  resized.observe(canvas);
  if (caption) resized.observe(caption);

  return {
    colourOf: (source) => colours.get(source) ?? PALETTE[6],

    /** `spot` gives the place on the canvas, in pixels, where a new dot starts from. */
    show(points, spot) {
      colours = coloursOf(points);
      const known = new Map(dots.map((dot) => [dot.id, dot]));
      const now = performance.now();
      dots = points.map((point, i) => {
        const old = known.get(point.id) ?? (spot && unplace(spot(point.id)));
        const line = { x: -0.16 + ((i * 7) % 23) * 0.0146, y: 0.62 - (i % 11) * 0.124 };
        return {
          ...point,
          x: old?.x ?? line.x,
          y: old?.y ?? line.y,
          radius: old?.radius ?? 0,
          alpha: old?.alpha ?? 0,
          colour: colours.get(point.source),
          wakes: known.has(point.id) ? 0 : now + 150 + (i % 11) * 60 + (i / points.length) * 350,
          to: { x: point.x, y: point.y, radius: 0, alpha: 0 },
        };
      });
      rest();
      wake();
    },

    think(on) {
      thinkingSince = on ? performance.now() : 0;
      if (on) rest();
      wake();
    },

    /** passages: as the server returns them. With the "full" strategy a passage is a whole document. */
    find(passages) {
      rest();
      const found = [];
      for (const dot of dots) {
        const passage = passages.find((p) => (p.id ? p.id === dot.id : p.source === dot.source));
        dot.to.alpha = passage ? 1 : 0.16;
        if (!passage) continue;
        const ranks = passage.ranks ?? { dense: 1 };
        dot.found = { number: passage.number, meaning: Boolean(ranks.dense), words: Boolean(ranks.lexical) };
        dot.to.radius = passage.id ? 11 : 8;
        found.push(dot);
      }
      if (found.length) {
        const range = (key) => [Math.min(...found.map((d) => d.to[key])), Math.max(...found.map((d) => d.to[key]))];
        const [[left, right], [bottom, top]] = [range('x'), range('y')];
        aim = {
          x: (left + right) / 2,
          y: (bottom + top) / 2,
          zoom: Math.min(2.6, Math.max(1, 1.7 / Math.max(right - left, top - bottom, 0.01))),
        };
        dots = [...dots.filter((dot) => !dot.found), ...found]; // the found ones are drawn on top
      }
      wake();
    },

    rest() {
      rest();
      wake();
    },

    point(matches) {
      for (const dot of dots) {
        if (matches) dot.to.alpha = matches(dot) ? 1 : 0.12;
        else dot.to.alpha = dots.some((d) => d.found) ? (dot.found ? 1 : 0.16) : 0.92;
      }
      wake();
    },
  };
}
