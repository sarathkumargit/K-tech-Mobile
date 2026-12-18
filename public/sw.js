// Service worker: lets the site install as an app (Android app built with
// PWABuilder, or "Add to Home screen") and shows a friendly page instead of
// a browser error when there is no internet.
//
// It deliberately caches almost nothing: pages, products and prices always
// come fresh from the network, so customers never see old data. Only the
// offline page and its icon are stored. Change CACHE to force an update.
const CACHE = "ktech-offline-v1";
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
  // Only page loads. Supabase, images, scripts and everything else go
  // straight to the network exactly as before.
  if (request.method !== "GET" || request.mode !== "navigate") return;
  event.respondWith(
    fetch(request).catch(() => caches.match(OFFLINE_URL).then((page) => page || Response.error())),
  );
});
