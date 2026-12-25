// What a student guessed and wrote, kept in this browser. It leaves only as a file they download.

import { el, rise, svg } from './view.js';

const KEY = 'rag-notebook';
const empty = () => ({ name: '', guesses: {}, notes: {} });
const notebook = { ...empty(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
const here = document.title.replace(' | rag-backend', '');
const button = document.getElementById('notebook');

export const recall = (game) => notebook.guesses[game];

/** entry: { question, said, answer, right } */
export function write(game, entry) {
  notebook.guesses[game] = { lesson: here, ...entry };
  save();
  button.firstElementChild.animate([{ scale: 1.7 }, { scale: 1 }], { duration: 500, easing: 'cubic-bezier(.2,.8,.2,1)' });
}

function save() {
  localStorage.setItem(KEY, JSON.stringify(notebook));
  button.firstElementChild.textContent = Object.keys(notebook.guesses).length;
}

function pages() {
  const lessons = new Map([[here, []]]);
  for (const lesson of Object.keys(notebook.notes)) lessons.set(lesson, []);
  for (const guess of Object.values(notebook.guesses)) lessons.set(guess.lesson, [...(lessons.get(guess.lesson) ?? []), guess]);
  return [...lessons];
}

function asMarkdown() {
  const guesses = Object.values(notebook.guesses);
  const lines = ['# RAG notebook', '', `Name: ${notebook.name}`, `Date: ${new Date().toISOString().slice(0, 10)}`, `Right at the first guess: ${guesses.filter((g) => g.right).length} of ${guesses.length}`];
  for (const [lesson, list] of pages()) {
    if (!list.length && !notebook.notes[lesson]) continue;
    lines.push('', `## ${lesson}`);
    for (const { question, said, answer, right } of list) lines.push('', `**${question}**`, '', `- My guess: ${said}${right ? ' (right)' : ''}`, `- What happened: ${answer}`);
    if (notebook.notes[lesson]) lines.push('', '### My notes', '', notebook.notes[lesson]);
  }
  return `${lines.join('\n')}\n`;
}

function download() {
  const link = el('a', { href: URL.createObjectURL(new Blob([asMarkdown()], { type: 'text/markdown' })), download: 'rag-notebook.md' });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

const cross = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' });
cross.append(svg('path', { d: 'M6 6l12 12M18 6L6 18' }));
const dialog = el('dialog', { className: 'notebook', ariaLabel: 'Your notebook' });
document.body.append(dialog);

function open() {
  const name = el('input', { id: 'student', value: notebook.name, autocomplete: 'off', on: { input: () => save((notebook.name = name.value)) } });
  const sheets = pages().map(([lesson, list]) =>
    el(
      'section',
      {},
      el('h3', { textContent: lesson }),
      ...list.map(({ question, said, answer, right }) =>
        el('div', { className: right ? 'guess right' : 'guess' }, el('b', { textContent: question }), el('p', { textContent: right ? `You said it: ${said}` : `You said: ${said}` }), right ? null : el('p', { textContent: `It was: ${answer}` })),
      ),
      el(
        'label',
        { className: 'field-block' },
        el('span', { textContent: 'What surprised you?' }),
        el('textarea', { rows: 2, value: notebook.notes[lesson] ?? '', on: { input: ({ target }) => save((notebook.notes[lesson] = target.value)) } }),
      ),
    ),
  );
  const erase = el('button', { type: 'button', className: 'quiet', textContent: 'Start over', on: { click: startOver, blur: () => calm() } });
  const calm = () => {
    erase.classList.remove('sure');
    erase.textContent = 'Start over';
  };
  function startOver() {
    if (!erase.classList.contains('sure')) {
      erase.classList.add('sure');
      erase.textContent = 'Erase everything?';
      return;
    }
    Object.assign(notebook, empty());
    save();
    location.reload(); // the games go back to asking
  }
  dialog.replaceChildren(
    el('header', {}, el('h2', { textContent: 'Your notebook' }), el('button', { type: 'button', className: 'quiet square', ariaLabel: 'Close', on: { click: () => dialog.close() } }, cross)),
    el('p', { textContent: 'Every guess you make ends up here, the wrong ones too: those are the ones worth reading again. It stays in this browser, and nobody sees it until you hand over the file.' }),
    el('label', { className: 'field-block' }, el('span', { textContent: 'Your name' }), name),
    ...sheets,
    el('menu', {}, erase, el('button', { type: 'button', textContent: 'Download it', on: { click: download } })),
  );
  dialog.showModal();
  rise([...dialog.children]);
}

button.addEventListener('click', open);
save();
