// Keeps the app shell available offline so saved lessons can be opened without a connection.
const SHELL = "aivid-shell-v1";
self.addEventListener("install", (e) => { self.skipWaiting(); });
self.addEventListener("activate", (e) => { e.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  const isStatic = url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/motion/") || url.pathname.startsWith("/courses/") || /\.(png|jpg|jpeg|webp|svg|woff2?)$/.test(url.pathname);
  if (isStatic) {
    e.respondWith(caches.open(SHELL).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req); if (res.ok) c.put(req, res.clone()); return res;
    }));
    return;
  }
  if (req.mode === "navigate" && url.pathname.startsWith("/dashboard")) {
    e.respondWith(fetch(req).then((res) => { if (res.ok && !res.redirected) caches.open(SHELL).then((c) => c.put("/dashboard", res.clone())); return res; })
      .catch(async () => (await caches.match("/dashboard")) || new Response("You're offline.", { status: 503 })));
  }
});
