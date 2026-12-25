// The service worker of the online version: it keeps the site on the phone, for when there is no
// internet. Only the installed app asks for it, in public/install.js.
// scripts/build-site.js writes VERSION and FILES above this text.
//
// All the files come from the same build, so an old page never meets a new script. A new version
// downloads in the background and takes over once the app has been closed.

/* global VERSION, FILES */
const PREFIX = 'rag-backend-'; // the other projects on this domain have caches too
const CACHE = PREFIX + VERSION;

addEventListener('install', (event) => {
  const requests = FILES.map((file) => new Request(file, { cache: 'reload' }));
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(requests)));
});

addEventListener('activate', (event) => {
  const clean = async () => {
    const old = (await caches.keys()).filter((name) => name.startsWith(PREFIX) && name !== CACHE);
    await Promise.all(old.map((name) => caches.delete(name)));
  };
  event.waitUntil(clean());
});

addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;

  // Links say /lessons. Without the final slash, the addresses inside that page would be wrong.
  if (url.pathname.endsWith('/lessons')) {
    url.pathname += '/';
    event.respondWith(Response.redirect(url));
    return;
  }
  const kept = caches.match(request, { cacheName: CACHE, ignoreSearch: true, ignoreVary: true });
  event.respondWith(kept.then((response) => response ?? fetch(request)));
});
