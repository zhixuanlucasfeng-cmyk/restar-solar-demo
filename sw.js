"use strict";
const cacheName = "restar-demo-v1";
const assets = ["./index.html", "./styles.css?v=5", "./demo.js?v=1", "./manifest.webmanifest", "./icons/restar-192.png?v=5", "./icons/restar-512.png?v=5", "./icons/restar-logo.webp"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(assets)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((names) => Promise.all(
    names.filter((name) => name.startsWith("restar-demo-") && name !== cacheName)
      .map((name) => caches.delete(name))
  )).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;

  if (event.request.mode === "navigate") {
    event.respondWith(fetch(event.request).catch(async () => {
      const cache = await caches.open(cacheName);
      return await cache.match("./index.html");
    }));
    return;
  }

  if (assets.some((asset) => new URL(asset, self.registration.scope).href === url.href)) {
    event.respondWith(caches.open(cacheName).then(async (cache) => {
      return fetch(event.request).catch(() => cache.match(event.request));
    }));
  }
});
