import './footer.js';
import './dock.js';
import { drawFusion } from './fusion.js';
import { openHow } from './how.js';
import { createMap } from './map.js';
import { dial, DIALS, el, format, passageCard, revealWords, rise, typeIn } from './view.js';

const $ = (id) => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)');
const map = createMap($('map'), $('tip'), $('caption'));
let documents = [];
const recorded = 'recorded' in document.documentElement.dataset ? await import('./recorded.js') : null; // the online version
let dots = 0; // on the map, which draws a sample when the chunks are too many

async function api(path, options) {
  if (recorded) return recorded.answer(path, options);
  let response;
  try {
    response = await fetch(path, options);
  } catch {
    throw new Error('The server isn’t answering. Maybe it stopped: check the terminal and start it again with npm start.');
  }
  const body = response.status === 204 ? null : await response.json();
  // An upload where every file failed still says why, file by file.
  if (!response.ok && !body?.errors) throw new Error(body?.error ?? response.statusText);
  return body;
}
const post = (path, body) =>
  api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

async function refresh(spot) {
  try {
    const [list, { points }] = await Promise.all([api('/api/documents'), api('/api/map')]);
    documents = list.documents;
    dots = points.length;
    map.show(points, spot);
    describeMap();
  } catch (error) {
    $('uploads').replaceChildren(el('p', { className: 'bad', textContent: error.message }));
  }
  const total = documents.reduce((sum, d) => sum + d.chunks, 0);
  countTo($('chunk-count'), total);
  countTo($('document-count'), documents.length);

  const empty = documents.length === 0;
  $('empty').hidden = !empty;
  $('counts').hidden = empty;

  $('documents').replaceChildren(...documents.map(documentRow));
}

function describeMap() {
  const total = documents.reduce((sum, d) => sum + d.chunks, 0);
  $('caption').textContent = dots
    ? `Every dot is a chunk, in the colour of its document. Two dots close together are usually about similar things.${dots < total ? ` You’re seeing ${dots} of ${total}.` : ''}`
    : '';
}

function documentRow({ source, chunks, withContext }) {
  const dot = el('i');
  dot.style.setProperty('--dot', map.colourOf(source));
  const detail = count(chunks, 'chunk') + (withContext ? `, ${withContext} with context` : '');
  const light = () => map.point((d) => d.source === source);
  const row = el(
    'li',
    { on: { pointerenter: light, pointerleave: () => map.point(null), focusin: light, focusout: () => map.point(null) } },
    dot,
    el('p', {}, el('b', { textContent: source, title: source }), el('small', { textContent: detail })),
    recorded ? null : el('button', { className: 'quiet', type: 'button', textContent: 'Delete', ariaLabel: `Delete ${source}`, on: { click: remove, blur: calm } }),
  );
  return row;

  function calm({ target }) {
    target.classList.remove('sure');
    target.textContent = 'Delete';
  }
  async function remove({ target }) {
    if (!target.classList.contains('sure')) {
      target.classList.add('sure');
      target.textContent = 'Sure?';
      return;
    }
    row.classList.add('going');
    try {
      await api(`/api/documents/${encodeURIComponent(source)}`, { method: 'DELETE' });
    } catch (error) {
      $('uploads').replaceChildren(el('p', { className: 'bad', textContent: error.message }));
    }
    await refresh();
  }
}

async function upload(files) {
  if (!files.length || recorded) return;
  const form = new FormData();
  for (const file of files) form.append('files', file);
  $('uploads').replaceChildren(
    el('p', { textContent: `We’re reading ${files.length === 1 ? files[0].name : `${files.length} files`}` }),
    el('div', { className: 'ticks' }),
  );
  try {
    const { documents: stored, errors } = await api('/api/upload', { method: 'POST', body: form });
    $('uploads').replaceChildren(
      ...stored.map((d) =>
        el('p', { textContent: d.added || d.removed ? `${d.source}: ${count(d.added, 'new chunk')}, ${d.unchanged} already there` : `${d.source}: it was all there already` }),
      ),
      ...errors.map((e) => el('p', { className: 'bad', textContent: `${e.source}: ${e.error}` })),
    );
  } catch (error) {
    $('uploads').replaceChildren(el('p', { className: 'bad', textContent: error.message }));
  }
  await refresh();
}

$('files').addEventListener('change', async ({ target }) => {
  await upload([...target.files]);
  target.value = ''; // so the same file can be chosen again after an edit
});
for (const event of ['dragenter', 'dragover', 'dragleave', 'drop']) {
  document.addEventListener(event, (e) => {
    if (!e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault(); // or the browser opens the file and leaves the page
    $('drop').classList.toggle('over', event === 'dragenter' || event === 'dragover');
    if (event === 'drop') upload([...e.dataTransfer.files]);
  });
}

$('crawl').addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = event.target.querySelector('button');
  button.disabled = true;
  $('uploads').replaceChildren(el('p', { textContent: 'Opening the page' }), el('div', { className: 'ticks' }));
  try {
    const { url, markdown } = await post('/api/crawl', { url: $('url').value });
    const { hostname, pathname } = new URL(url);
    $('page-name').value = `${(hostname + pathname).replace(/[^\p{L}\p{N}.]+/gu, '-').replace(/-$/, '')}.md`;
    $('page-text').value = markdown;
    $('uploads').replaceChildren();
    $('preview').returnValue = '';
    $('preview').showModal();
  } catch (error) {
    $('uploads').replaceChildren(el('p', { className: 'bad', textContent: error.message }));
  }
  button.disabled = false;
});
$('preview').addEventListener('close', () => {
  if ($('preview').returnValue !== 'add') return;
  $('url').value = '';
  const name = $('page-name').value.trim();
  upload([new File([$('page-text').value], /\.(md|txt)$/i.test(name) ? name : `${name}.md`)]);
});

const HINTS = {
  auto: 'Not sure which one? A small model reads the question and decides for you.',
  search: 'Searches once, then answers. For most questions that’s all it takes.',
  agentic: 'The model searches again until it has what it needs. Good for comparisons, and for the kind of question that hides three more.',
  full: 'No search: the model reads every document, first to last. They have to fit, though: the limit starts at 200,000 tokens, about 500 pages.',
  direct: 'The model answers without opening the documents. Fine for a hello, not for a fact.',
};
const WAYS = { search: 'one search', agentic: 'several searches', full: 'read it all', direct: 'no documents' };

function pickStrategy() {
  const chosen = $('ask').elements.strategy.value;
  const { offsetLeft, offsetWidth } = $('strategies').querySelector('label:has(:checked)');
  $('strategies').style.setProperty('--l', `${offsetLeft}px`);
  $('strategies').style.setProperty('--w', `${offsetWidth}px`);
  $('hint').textContent = HINTS[chosen];
  const searches = chosen !== 'full' && chosen !== 'direct';
  $('hybrid').disabled = $('rerank').disabled = !searches;
}
$('strategies').addEventListener('change', pickStrategy);
new ResizeObserver(pickStrategy).observe($('strategies'));

$('question').addEventListener('keydown', (event) => {
  // isComposing: Enter is also how Chinese and Japanese keyboards confirm a word.
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    $('ask').requestSubmit();
  }
});

let again = false; // online, somebody picked another question before the first one was answered

$('ask').addEventListener('submit', async (event) => {
  event.preventDefault();
  if ($('send').disabled) return void (again = Boolean(recorded));
  const query = $('question').value.trim();
  if (!query) return;

  $('send').disabled = true;
  $('result').hidden = true;
  $('result').ariaLive = 'polite';
  map.think(true);
  const started = Date.now();
  const clock = () => ($('caption').textContent = `Searching and writing, ${Math.round((Date.now() - started) / 1000)} s`);
  clock();
  const timer = setInterval(clock, 1000);

  try {
    const reply = await ask(query);
    if (recorded && !still.matches) await new Promise((resolve) => setTimeout(resolve, 1700)); // one wave across the map
    map.think(false);
    if (!again) showResult(reply);
  } catch (error) {
    map.think(false);
    describeMap();
    $('result').replaceChildren(el('p', { className: 'failed', textContent: error.message }));
  }
  clearInterval(timer);
  $('result').hidden = again;
  $('send').disabled = false;
  if (again) $('ask').requestSubmit();
  again = false;
});

const ask = (query) =>
  post('/api/rag', {
    query,
    strategy: $('ask').elements.strategy.value,
    hybrid: $('hybrid').checked,
    rerank: $('rerank').checked,
    ...settings,
  });

// The dials start from the values in .env, and change them for the next questions only.
let settings = {};

async function loadSettings() {
  const { models, retrieval, limits } = await api('/api/settings');
  settings = { ...retrieval };
  $('models').textContent = recorded
    ? `The search is really running, here in your browser. Move a slider after a question and the chunks change places. The answers were written beforehand by ${models.answer}, so those stay put.`
    : `The sliders last as long as this page is open: to keep your values, write them in the .env file. That’s also where you choose the models. Right now ${models.answer} writes the answers, ${models.fast} does the quick jobs and ${models.embedding} places the dots on the map.`;
  $('dials').replaceChildren(
    ...Object.keys(DIALS).map((name) => dial(name, limits[name], settings[name], (value) => rankAgain((settings[name] = value)))),
  );
}
loadSettings().catch(() => {}); // the server uses its own values, and refresh() already reports the problem

function showResult({ answer, strategy, searches, passages, checks, lost = [] }, live = false) {
  if (passages.length) {
    map.find(passages);
    if (strategy === 'full') $('caption').textContent = 'The model read every document, first to last.';
    else
      $('caption').replaceChildren(
        `The model read ${count(passages.length, 'chunk')}.`,
        el('span', { className: 'key', textContent: 'Found by meaning' }),
        el('span', { className: 'key words', textContent: 'Found by exact words' }),
      );
  } else describeMap();

  const text = el('div', { className: 'text' }, ...format(answer, { onCite: goTo, onFocus: focusOn }));
  const steps = el('p', { className: 'path' }, el('span', {}, 'Route: ', el('b', { textContent: WAYS[strategy] })));
  if (searches.length) steps.append(el('span', {}, searches.length === 1 ? 'Search: ' : 'Searches: ', el('b', { textContent: searches.join(' / ') })));

  const problems = [];
  if (checks.invalidCitations.length) problems.push(`The answer cites chunks that don’t exist: ${checks.invalidCitations.join(', ')}. Take it with a pinch of salt.`);
  if (checks.unsupportedNumbers.length) problems.push(`These figures aren’t in any chunk: ${checks.unsupportedNumbers.join(', ')}. Check them before you trust them.`);
  if (lost.length) problems.push(`With these settings the model would no longer read chunk ${lost.join(' and ')}, the one this answer stands on.`);
  if (passages.length && !checks.cited.length) problems.push('The answer cites no chunk. See below whether it adds up.');

  const blocks = [el('article', { className: 'answer' }, text, ...problems.map((p) => el('p', { className: 'warning', textContent: p })), steps)];
  if (strategy === 'search') {
    blocks.push(
      el(
        'section',
        { className: 'chart' },
        el('h2', { textContent: 'Why these chunks' }),
        drawFusion(passages, settings.candidates, !live),
        el('p', { textContent: 'Two searches, two rankings. A chunk with a line on both sides was found twice, and that helps it climb.' }),
      ),
    );
  }
  if (passages.length) {
    blocks.push(el('section', { className: 'passages' }, el('h2', { textContent: 'What the model read' }), ...passages.map((passage) => passageCard(passage, focusOn))));
  }
  const before = live ? places() : new Map();
  $('result').replaceChildren(...blocks);
  $('result').hidden = false;
  if (live) slide(before);
  else reveal(text, ...blocks);
}

const cards = () => [...$('result').querySelectorAll('.passage')];
const places = () => new Map(cards().map((card) => [card.dataset.number, card.offsetTop]));

/** The cards travel to their new places, so you can follow a chunk with your eyes. */
function slide(before) {
  if (still.matches) return;
  for (const card of cards()) {
    const from = before.get(card.dataset.number);
    const start = from === undefined ? { opacity: 0, translate: '40px 0' } : { translate: `0 ${from - card.offsetTop}px` };
    card.animate([start, { opacity: 1, translate: '0 0' }], { duration: 500, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
}

/** The same passage lights up in the map, in the chart and in the list. */
function focusOn(number) {
  map.point(number === null ? null : (dot) => dot.found?.number === number);
  $('result').querySelector('.fusion')?.classList.toggle('focus', number !== null);
  for (const route of $('result').querySelectorAll('.route')) route.classList.toggle('lit', Number(route.dataset.number) === number);
  for (const card of $('result').querySelectorAll('.passage')) card.classList.toggle('lit', Number(card.dataset.number) === number);
}

function goTo(number) {
  $('result').querySelector(`.passage[data-number="${number}"]`)?.scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth', block: 'center' });
  focusOn(number);
}

/** The answer first, then the rest one piece at a time. Each piece waits until you can see it. */
function reveal(text, answer, ...sections) {
  if (still.matches) return;
  rise([answer]);
  revealWords(text);
  rise([...answer.children].slice(1), 650, 120);

  let turn = performance.now() + 800; // when the next piece comes in
  const waiting = new Map();
  const seen = new IntersectionObserver(
    (entries) =>
      entries
        .filter(({ isIntersecting }) => isIntersecting)
        .forEach(({ target }) => {
          seen.unobserve(target);
          const now = performance.now();
          turn = Math.max(now, Math.min(turn + 130, now + 2000)); // one queue, but never a long one for who scrolls fast
          setTimeout(() => waiting.get(target).forEach((animation) => animation.play()), turn - now);
        }),
    { rootMargin: '0px 0px -8% 0px' },
  );
  for (const piece of sections.flatMap((section) => [section, ...section.children])) {
    const lines = piece.matches('.fusion') ? piece.getAnimations({ subtree: true }) : []; // the chart draws itself
    const entrance = piece.animate([{ opacity: 0, translate: '0 28px', scale: 0.97 }, { opacity: 1, translate: '0 0', scale: 1 }], {
      duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards',
    });
    waiting.set(piece, [entrance, ...lines]);
    for (const animation of waiting.get(piece)) animation.pause();
    seen.observe(piece);
  }
}

function countTo(element, value) {
  const from = Number(element.textContent);
  if (still.matches || from === value) return (element.textContent = value);
  const start = performance.now();
  requestAnimationFrame(function frame(now) {
    const progress = Math.min(1, Math.max(0, (now - start) / 1100));
    element.textContent = Math.round(from + (value - from) * (1 - (1 - progress) ** 4));
    if (progress < 1) requestAnimationFrame(frame);
  });
}

/* The online version: the questions are the recorded ones, and the sliders act at once. */

let shown = null; // the question on the page

async function rankAgain() {
  if (!recorded || !shown || $('send').disabled) return;
  $('result').ariaLive = 'off'; // or a screen reader would read everything at every step of a slider
  showResult(await ask(shown), true);
}

function setUpRecorded() {
  $('drop').hidden = $('crawl').hidden = $('send').hidden = true;
  $('rerank').parentElement.hidden = true;
  $('visit').hidden = $('asked').hidden = false;
  $('question').readOnly = true;
  $('question').placeholder = 'Pick a question';
  $('asked').append(
    ...recorded.questions.map(({ question, replies }) => el('button', { type: 'button', className: 'chip', textContent: question, on: { click: ({ target }) => pick(target, question, replies) } })),
  );
  $('hybrid').addEventListener('change', rankAgain);
  $('strategies').addEventListener('change', () => shown && $('ask').requestSubmit());
  offer(['search']);
}

function offer(strategies) {
  for (const input of $('strategies').querySelectorAll('input')) input.parentElement.hidden = !strategies.includes(input.value);
  $('strategies').querySelector(`[value=${strategies[0]}]`).checked = true;
  pickStrategy();
}

async function pick(button, question, replies) {
  for (const chip of $('asked').children) chip.ariaPressed = chip === button;
  shown = question;
  offer(Object.keys(replies));
  await typeIn($('question'), question);
  if (shown === question) $('ask').requestSubmit();
}

if (recorded) setUpRecorded();
addEventListener('hashchange', () => location.hash === '#intro' && location.reload()); // from the link in the footer
if ('intro' in document.documentElement.dataset) {
  const { playIntro } = await import('./intro.js');
  const { spot, lift } = await playIntro(recorded);
  await refresh(spot);
  lift();
  rise([$('counts'), $('caption'), ...$('documents').children], 0, 45);
} else refresh();
if (location.hash === '#how') {
  history.replaceState(null, '', location.pathname); // or every reload would open it again
  openHow();
}
