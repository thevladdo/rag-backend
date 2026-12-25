// Loaded before the page is drawn, so a saved theme does not flash the other one first.
const root = document.documentElement;
root.style.colorScheme = localStorage.getItem('theme') ?? '';

document.addEventListener('click', ({ target }) => {
  if (!target.closest('#theme')) return;
  const dark = (root.style.colorScheme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';
  root.style.colorScheme = dark ? 'light' : 'dark';
  localStorage.setItem('theme', root.style.colorScheme);
});

// The opening titles of the online version, for who arrives from outside. Decided before the page
// is drawn, or it would show for a moment first. Search engines and the installed app go straight to the page.
if ('recorded' in root.dataset && location.hash === '#intro') {
  history.replaceState(null, '', location.pathname);
  root.dataset.intro = '';
} else if ('recorded' in root.dataset && !location.hash && !matchMedia('(prefers-reduced-motion: reduce), (display-mode: standalone)').matches && !/bot|crawl|spider|lighthouse/i.test(navigator.userAgent)) {
  const [{ type }] = performance.getEntriesByType('navigation');
  const fromOurLessons = document.referrer.startsWith(new URL('lessons', location.href));
  if (type === 'reload' || (type === 'navigate' && !fromOurLessons)) root.dataset.intro = '';
}
