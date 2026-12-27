// Cache only the static shell. Never cache requests to Supabase.
const assets = new Set(
  files.map((path) => new URL(path, self.registration.scope).href),
);
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(version).then((cache) => cache.addAll(files)));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("chachoux-") && k !== version)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== "GET" ||
    !url.href.startsWith(self.registration.scope)
  )
    return;
  if (
    event.request.mode === "navigate" &&
    url.origin + url.pathname === self.registration.scope
  )
    url.href = self.registration.scope + "index.html";
  if (assets.has(url.href))
    event.respondWith(
      caches
        .open(version)
        .then((cache) => cache.match(url.href))
        .then((found) => found || fetch(event.request)),
    );
});
