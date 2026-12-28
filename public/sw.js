// Service worker: lets the site install as an app (Android app built with
// PWABuilder, or "Add to Home screen") and shows a friendly page instead of
// a browser error when there is no internet.
//
// Pages, products and prices always come fresh from the network, so customers
// never see old data. What it keeps: the offline page, and the site's own code,
// fonts and icons after their first download. Code files get new names on
// every deploy, so a kept copy is never out of date; if you replace a font or
// a category icon, change CACHE so phones fetch the new one. Keeping these
// makes the second visit and the Android app open much faster.
const CACHE = "ktech-v2";
const STATIC = /^\/(assets|fonts|icons)\//;
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll([OFFLINE_URL, "/icon-192.png"]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  // Site code, fonts, icons: from the saved copy if there is one.
  if (url.origin === self.location.origin && STATIC.test(url.pathname)) {
    event.respondWith(
      caches.open(CACHE).then((cache) =>
        cache.match(request).then(
          (saved) =>
            saved ||
            fetch(request).then((response) => {
              if (response.ok) cache.put(request, response.clone());
              return response;
            }),
        ),
      ),
    );
    return;
  }

  // Page loads: network, or the offline page. Supabase, product photos and
  // everything else go straight to the network.
  if (request.mode !== "navigate") return;
  event.respondWith(
    fetch(request).catch(() => caches.match(OFFLINE_URL).then((page) => page || Response.error())),
  );
});
