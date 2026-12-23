// Keeps the student's dashboard and its scripts on the device, so saved lessons open and play with no connection.
// How it works (the same idea as a streaming app's offline mode):
//  - the dashboard page and every script, style and font it needs are stored when the student is online
//  - with no connection (or a connection that hangs) the stored dashboard opens at once
//  - the saved lesson videos themselves live in the browser's own storage, not here (see lib/offline.js)
const SHELL = "aivid-shell-v2";
const STATIC = /^\/(_next\/static\/|motion\/|courses\/)|\.(png|jpe?g|webp|svg|gif|ico|woff2?|css|js)$/;

self.addEventListener("install", (e) => {
  self.skipWaiting();
  // store the dashboard straight away when the student is signed in (a signed-out visitor is redirected, and that is not stored)
  e.waitUntil(caches.open(SHELL).then(async (c) => {
    try { const res = await fetch("/dashboard"); if (res.ok && !res.redirected) await c.put("/dashboard", res); } catch {}
  }));
});
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("aivid-shell") && k !== SHELL) await caches.delete(k); // an older copy may be missing files
    await self.clients.claim();
  })());
});

// the page tells us which files it is using right now, so the very first visit is stored too
self.addEventListener("message", (e) => {
  if (e.data?.type !== "cache" || !Array.isArray(e.data.urls)) return;
  e.waitUntil(caches.open(SHELL).then(async (c) => {
    for (const u of e.data.urls.slice(0, 200)) {
      try {
        const url = new URL(u, self.location.origin);
        if (url.origin !== self.location.origin || !STATIC.test(url.pathname) || (await c.match(url.pathname + url.search))) continue;
        const res = await fetch(url.href);
        if (res.ok) await c.put(url.pathname + url.search, res);
      } catch {}
    }
  }));
});

const fetchWithin = (req, ms) => {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  return fetch(req, { signal: ctl.signal }).finally(() => clearTimeout(t));
};
const offlinePage = () => new Response(
  '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline</title><body style="font-family:system-ui;background:#0a0f0d;color:#f4f4f0;padding:32px;line-height:1.6"><h1>You are offline</h1><p>Open your saved lessons from your dashboard once you have opened it online at least once on this device.</p><p><a style="color:#58E17F" href="/dashboard">Open my dashboard</a></p>',
  { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }
);

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;

  // scripts, styles, fonts and pictures: use the stored copy, store it the first time
  if (STATIC.test(url.pathname) && req.mode !== "navigate") {
    e.respondWith(caches.open(SHELL).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }

  if (req.mode === "navigate") {
    const dashboard = url.pathname.startsWith("/dashboard");
    e.respondWith((async () => {
      const c = await caches.open(SHELL);
      const shell = await c.match("/dashboard");
      try {
        // a connection that only pretends to work must not leave a student waiting: after 5 seconds the stored dashboard opens
        const res = dashboard && shell ? await fetchWithin(req, 5000) : await fetch(req);
        if (dashboard && res.ok && !res.redirected) c.put("/dashboard", res.clone());
        return res;
      } catch {
        return shell || (dashboard ? offlinePage() : offlinePage());
      }
    })());
  }
});
