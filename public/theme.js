// Loaded before the page is drawn, so a saved theme does not flash the other one first.
const root = document.documentElement;
root.style.colorScheme = localStorage.getItem('theme') ?? '';

document.addEventListener('click', ({ target }) => {
  if (!target.closest('#theme')) return;
  const dark = (root.style.colorScheme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';
  root.style.colorScheme = dark ? 'light' : 'dark';
  localStorage.setItem('theme', root.style.colorScheme);
});
