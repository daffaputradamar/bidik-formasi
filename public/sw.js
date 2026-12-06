// Bump VERSI when this file or offline.html changes: activate drops every other cache.
const VERSI = "bidik-v1"
const OFFLINE = "/offline.html"

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSI).then((cache) => cache.addAll([OFFLINE, "/icon-192.png"])))
  self.skipWaiting()
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== VERSI).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

function statis(url) {
  return url.pathname.startsWith("/_next/static/") || /^\/(icon|apple-icon)/.test(url.pathname)
}

self.addEventListener("fetch", (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== "GET" || url.origin !== self.location.origin) return

  // Pages carry the signed-in user's data: always from the network, never stored.
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE)))
    return
  }

  if (statis(url)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const salinan = response.clone()
              caches.open(VERSI).then((cache) => cache.put(request, salinan))
            }
            return response
          }),
      ),
    )
  }
})
