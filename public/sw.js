// Offline support: pages and the manifest come from the network when it answers within a moment,
// else from the cache; hashed assets always come from the cache.
// Registered as sw.js?v=<build>, so every deploy installs afresh into its own cache.
const BUILD = new URL(location.href).searchParams.get('v') || 'dev';
const CACHE = 'nine-peaks-' + BUILD;
const SHELL = ['./', './index.html', './manifest.webmanifest', './favicon.svg', './icon-192.png', './icon-512.png', './fonts/mashanzheng-subset.woff2'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then(async (c) => {
        await c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })));
        // The whole build, so the 3D board, the hidden paths and the engines work offline
        // even if they were never opened online.
        try {
          const list = await (await fetch('./precache.json', { cache: 'no-store' })).json();
          await c.addAll(list.map((f) => new Request('./' + f, { cache: 'reload' })));
        } catch {
          /* no list (dev): files are cached as they are used */
        }
      })
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// How long a page or the manifest may keep us waiting before the saved copy is used. A crawling
// connection never fails outright, so without this the app would sit on a blank screen.
const NET_WAIT = 2500;

/** The network's copy, read to the end (a stalled body counts as slow too) and saved for next time. */
function fromNetwork(req, key) {
  return fetch(req).then(async (res) => {
    const body = await res.arrayBuffer();
    const copy = new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers });
    if (res.ok) await (await caches.open(CACHE)).put(key, copy.clone());
    return copy;
  });
}

/**
 * Fresh when the network answers quickly; otherwise the saved copy at once, while the network
 * keeps going in the background so the next visit is up to date.
 */
function freshOrSaved(e, key) {
  const net = fromNetwork(e.request, key);
  e.waitUntil(net.catch(() => {}));
  e.respondWith(
    caches.match(key, { ignoreVary: true }).then(async (saved) => {
      if (!saved) return net;
      if (self.navigator && self.navigator.onLine === false) return saved;
      const slow = new Promise((r) => setTimeout(() => r(null), NET_WAIT));
      const res = await Promise.race([net.catch(() => null), slow]);
      return res && res.ok ? res : saved;
    }),
  );
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  if (req.mode === 'navigate') return freshOrSaved(e, './index.html');

  // The manifest isn't hashed, so it is fetched fresh when the network allows (its id and colours can change).
  if (new URL(req.url).pathname.endsWith('.webmanifest')) return freshOrSaved(e, './manifest.webmanifest');

  // Hashed files never vary, and a Vary: Origin header would stop crossorigin scripts matching.
  e.respondWith(
    caches.match(req, { ignoreVary: true }).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
