// Keeps a copy of the page on the device, so it still opens without internet.
// Online: always fetch the newest page (new winning numbers) and refresh the saved copy.
// Offline: use the saved copy.
const CACHE = "fp-offline-v1";
const FILES = ["./", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith("fp-offline-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  const scope = new URL("./", location.href).pathname;
  const isPage = req.mode === "navigate" || url.pathname === scope || url.pathname === scope + "index.html";
  if (isPage) {
    e.respondWith(
      fetch(url.pathname, { cache: "no-store" })
        .then(r => {
          if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put("./", copy)); }
          return r;
        })
        .catch(() => caches.open(CACHE).then(c => c.match("./")).then(r => r || Response.error()))
    );
    return;
  }
  if (url.pathname.endsWith("numbers.json")) return; // optional file, network only
  e.respondWith(
    caches.open(CACHE).then(c => c.match(req).then(hit => hit || fetch(req).then(r => {
      if (r.ok) c.put(req, r.clone());
      return r;
    })))
  );
});
