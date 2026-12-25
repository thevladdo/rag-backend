// Left, the ranking by meaning. Right, the one by exact words. In the middle, the passages the
// model has read. A line on both sides means that both searches found the passage.

const SVG = 'http://www.w3.org/2000/svg';
const BOX = { width: 640, height: 440, top: 34, bottom: 14 };
const SIDES = {
  dense: { x: 96, edge: -1, title: 'Meaning' },
  lexical: { x: 544, edge: 1, title: 'Exact words' },
};

/** positions: how many places each ranking has, the `candidates` setting. */
export function drawFusion(passages, positions, animate = true) {
  const svg = make('svg', { viewBox: `0 0 ${BOX.width} ${BOX.height}`, class: 'fusion', role: 'img' });
  svg.append(make('title', {}, 'The place of each chunk in the two rankings, and in the final one'));
  const still = !animate || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const room = BOX.height - BOX.top - BOX.bottom;
  const rankY = (rank) => BOX.top + ((rank - 0.5) / positions) * room;
  const slotY = (slot) => BOX.top + ((slot + 0.5) / passages.length) * room;
  const middle = BOX.width / 2;
  // With many candidates the numbers would overlap, so only the ones with room are written.
  const written = { dense: [], lexical: [] };
  const hasRoom = (name, y) => written[name].every((other) => Math.abs(other - y) > 11) && written[name].push(y);

  for (const [name, { x, edge, title }] of Object.entries(SIDES)) {
    const used = passages.some((p) => p.ranks[name]);
    svg.append(make('text', { x, y: 18, class: `title ${name}`, 'text-anchor': 'middle' }, used ? title : `${title}: off`));
    for (let rank = 1; rank <= positions; rank++) {
      const found = passages.some((p) => p.ranks[name] === rank);
      const length = found ? 26 : 14;
      svg.append(make('line', { x1: x, x2: x + edge * length, y1: rankY(rank), y2: rankY(rank), class: found ? `tick ${name}` : 'tick' }));
    }
  }
  svg.append(make('text', { x: middle, y: 18, class: 'title', 'text-anchor': 'middle' }, 'Read by the model'));

  passages.forEach((passage, slot) => {
    const group = make('g', { class: 'route', 'data-number': passage.number });
    for (const [name, { x, edge }] of Object.entries(SIDES)) {
      const rank = passage.ranks[name];
      if (!rank) continue;
      const from = { x: x - edge * 4, y: rankY(rank) };
      const to = { x: middle + edge * 15, y: slotY(slot) };
      const bend = (from.x + to.x) / 2;
      const line = make('path', { d: `M${from.x} ${from.y}C${bend} ${from.y} ${bend} ${to.y} ${to.x} ${to.y}`, class: name, pathLength: 1 });
      group.append(line);
      if (hasRoom(name, from.y)) {
        group.append(make('text', { x: x + edge * 34, y: from.y + 4, class: 'rank', 'text-anchor': edge < 0 ? 'end' : 'start' }, rank));
      }
      if (!still) {
        line.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
          duration: 900, delay: slot * 70, easing: 'cubic-bezier(.6,0,.1,1)', fill: 'backwards',
        });
      }
    }
    const node = make('g', { class: 'node' });
    node.append(make('circle', { cx: middle, cy: slotY(slot), r: 14 }));
    node.append(make('text', { x: middle, y: slotY(slot) + 4.5, 'text-anchor': 'middle' }, passage.number));
    if (!still) {
      node.animate([{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'none' }], {
        duration: 420, delay: 620 + slot * 70, easing: 'cubic-bezier(.2,1.5,.4,1)', fill: 'backwards',
      });
    }
    group.append(node);
    svg.append(group);
  });
  return svg;
}

function make(tag, attributes, text) {
  const element = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (text !== undefined) element.textContent = text;
  return element;
}
