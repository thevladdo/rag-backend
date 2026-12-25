export const still = matchMedia('(prefers-reduced-motion: reduce)');

/** Text goes in as text and never as HTML, because it comes from files and models. */
export function el(tag, { on = {}, ...properties } = {}, ...children) {
  const element = Object.assign(document.createElement(tag), properties);
  for (const [event, listener] of Object.entries(on)) element.addEventListener(event, listener);
  element.append(...children.filter((child) => child !== null));
  return element;
}

export function svg(tag, attributes = {}, text) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (text !== undefined) element.textContent = text;
  return element;
}

export const DIALS = {
  topK: ['Chunks to read', 'How many reach the model. With more you’re less likely to miss the answer, and you spend more.', 1],
  candidates: ['Candidates', 'How many each search puts forward, before the two rankings merge.', 1],
  rrfK: ['Constant k', 'Low: coming first matters. High: being in both rankings matters.', 1],
  wordsWeight: ['Weight of exact words', 'At 0 they don’t count, at 1 they count as much as meaning.', 0.1],
};

/** `name` is one of DIALS, or a new [label, help, step]. */
export function dial(name, [min, max], value, onChange) {
  const [label, help, step] = DIALS[name] ?? name;
  const show = (number) => Number(number).toLocaleString('en');
  const output = el('output', { textContent: show(value) });
  const input = el('input', { type: 'range', min, max, step });
  input.value = value;
  const paint = () => input.style.setProperty('--fill', (input.value - min) / (max - min));
  input.addEventListener('input', () => {
    output.textContent = show(input.value);
    paint();
    onChange(Number(input.value));
  });
  paint();
  return el('label', {}, el('span', {}, label, output), input, el('small', { textContent: help }));
}

export function switcher(label, checked, onChange) {
  const input = el('input', { type: 'checkbox', checked, on: { change: () => onChange(input.checked) } });
  return el('label', { className: 'switch' }, input, el('i'), label);
}

const ordinals = new Intl.PluralRules('en', { type: 'ordinal' });
export const ordinal = (n) => n + { one: 'st', two: 'nd', few: 'rd', other: 'th' }[ordinals.select(n)];

export function passageCard({ number, source, headings, text, ranks }, onFocus = () => {}) {
  const body = el('p', { className: 'body', textContent: text });
  const more = el('button', {
    className: 'quiet more',
    type: 'button',
    textContent: 'Read the rest',
    on: { click: () => (more.textContent = body.classList.toggle('open') ? 'Show less' : 'Read the rest') },
  });
  const steps = { dense: 'by meaning', lexical: 'by exact words', reranked: 'after reranking' };
  const positions = Object.entries(steps)
    .filter(([step]) => ranks?.[step])
    .map(([step, name]) => el('span', { className: step, textContent: `${ordinal(ranks[step])} ${name}` }));
  const card = el(
    'article',
    { className: 'passage', on: { pointerenter: () => onFocus(number), pointerleave: () => onFocus(null) } },
    el('b', { textContent: number }),
    el('h3', { textContent: source }),
    headings.length ? el('p', { className: 'where', textContent: headings.join(' › ') }) : null,
    positions.length ? el('p', { className: 'ranks' }, ...positions.flatMap((p, i) => (i ? [', ', p] : [p]))) : null,
    body,
    more,
  );
  card.dataset.number = number;
  requestAnimationFrame(() => (more.hidden = body.scrollHeight <= body.clientHeight + 2));
  return card;
}

/** Reads the little Markdown that answers use: paragraphs, lists, bold and citations. */
export function format(answer, { onCite, onFocus }) {
  const blocks = [];
  for (const line of answer.split('\n')) {
    const item = line.match(/^\s*(?:[-*]|\d+[.)])\s+(.*)/);
    if (item) {
      if (blocks.at(-1)?.tagName !== 'UL') blocks.push(el('ul'));
      blocks.at(-1).append(el('li', {}, ...inline(item[1])));
    } else if (line.trim()) blocks.push(el('p', {}, ...inline(line.replace(/^#+\s*/, ''))));
  }
  return blocks;

  function inline(line) {
    return line.split(/(\*\*.+?\*\*|\[\d+(?:\s*,\s*\d+)*\])/).flatMap((part) => {
      if (/^\*\*.+\*\*$/.test(part)) return [el('strong', { textContent: part.slice(2, -2) })];
      if (/^\[\d/.test(part)) return part.match(/\d+/g).map(Number).map(citation);
      return part.split(/(?<=\s)/).filter(Boolean).map((word) => el('span', { textContent: word }));
    });
  }
  function citation(number) {
    return el('button', {
      className: 'cite',
      type: 'button',
      textContent: number,
      ariaLabel: `Go to chunk ${number}`,
      on: { click: () => onCite(number), pointerenter: () => onFocus(number), pointerleave: () => onFocus(null) },
    });
  }
}

/** Brings elements in one after the other, from below. */
export function rise(elements, delay = 0, step = 70) {
  if (still.matches) return;
  elements.forEach((element, i) =>
    element.animate([{ opacity: 0, translate: '0 24px' }, { opacity: 1, translate: '0 0' }], {
      duration: 620, delay: delay + i * step, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards',
    }),
  );
}

/** A handful of dots jump out of an element: the same dots as on the map. */
export function burst(element) {
  if (still.matches) return;
  const { left, top, width, height } = element.getBoundingClientRect();
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2;
    const dot = el('i', { className: 'spark', ariaHidden: 'true' });
    dot.style.cssText = `left:${left + width / 2}px;top:${top + height / 2}px;background:var(--${i % 3 ? 'meaning' : 'words'})`;
    document.body.append(dot);
    const [x, y] = [Math.cos(angle) * (width / 2), Math.sin(angle) * (height / 2)];
    const reach = 1.35 + (i % 4) * 0.22;
    dot.animate([{ translate: `${x}px ${y}px`, scale: 1 }, { translate: `${x * reach}px ${y * reach * 1.7}px`, scale: 0 }], {
      duration: 620 + (i % 5) * 70, easing: 'cubic-bezier(.1,.7,.3,1)',
    }).onfinish = () => dot.remove();
  }
}

/** Writes a text into a field a few letters at a time. A new call on the same field takes over. */
export async function typeIn(field, text) {
  field.typing = text;
  if (!still.matches) {
    for (let i = 0; i < text.length && field.typing === text; i += 2) {
      field.value = text.slice(0, i);
      await new Promise((resolve) => setTimeout(resolve, 18));
    }
  }
  if (field.typing === text) field.value = text;
}

export function revealWords(text, delay = 0) {
  if (still.matches) return;
  const words = text.querySelectorAll('span, strong, button');
  const step = Math.min(18, 900 / words.length);
  words.forEach((word, i) =>
    word.animate([{ opacity: 0, filter: 'blur(5px)' }, { opacity: 1, filter: 'none' }], { duration: 380, delay: delay + i * step, fill: 'backwards' }),
  );
}
