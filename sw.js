"use strict";

const scope = self.registration.scope;
const prefix = `writing-companion:${scope}:`;
const cacheName = `${prefix}v4-writing-drafts`;
const page = new URL("index.html", scope).href;
const shell = [
  "index.html", "styles.css", "app.js", "pixel.js", "manifest.webmanifest",
  "assets/pixelify-sans.ttf", "assets/icon-192.png", "assets/icon-512.png", "assets/apple-touch-icon.png"
].map(path => new URL(path, scope).href);
const assets = new Set(shell);

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(shell.map(url => new Request(url, { cache: "reload" })));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  url.search = "";
  const requested = url.href;
  let cacheKey;
  if (event.request.mode === "navigate" && (requested === scope || requested === page)) {
    cacheKey = page;
  } else if (assets.has(requested)) {
    cacheKey = requested;
  }
  if (!cacheKey) return;

  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return (await cache.match(cacheKey)) ?? fetch(event.request);
  })());
});
