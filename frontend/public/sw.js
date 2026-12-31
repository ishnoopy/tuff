// Bump to drop everything cached by earlier versions.
const CACHE_NAME = "tuff-shell-v5";
const STATIC_ASSETS = ["/"];

// Pages that must open with no signal. The query string only picks a view, so one copy serves them all.
const OFFLINE_PAGES = ["/food"];
const NAVIGATION_TIMEOUT_MS = 3000;

const isOfflinePage = (pathname) => OFFLINE_PAGES.includes(pathname);

/** Stores a page and the scripts and styles it names, so it can start with no signal. */
async function cachePage(pathname) {
  const response = await fetch(pathname);
  // A redirect means the session ended; storing it would show the login page offline.
  if (!response.ok || response.redirected) return;

  const cache = await caches.open(CACHE_NAME);
  const html = await response.clone().text();
  await cache.put(pathname, response);

  const assets = new Set(html.match(/\/_next\/static\/[^"'\\\s)]+/g) || []);
  await Promise.all(
    [...assets].map(async (asset) => {
      if (await cache.match(asset)) return;
      const assetResponse = await fetch(asset);
      if (assetResponse.ok) await cache.put(asset, assetResponse);
    }),
  );
}

/** Network first: cache-first kept serving the previous deploy's HTML. A stored copy wins after 3 seconds of weak signal. */
async function openPage(request) {
  const { pathname } = new URL(request.url);
  const offlinePage = isOfflinePage(pathname);

  const network = fetch(request).then((response) => {
    if (response.ok) {
      const copy = response.clone();
      caches
        .open(CACHE_NAME)
        .then((cache) => cache.put(offlinePage ? pathname : request, copy));
    }
    return response;
  });

  const stored = await caches.match(request, { ignoreSearch: offlinePage });
  if (!stored) {
    return network.catch(
      async () => (await caches.match("/")) || Response.error(),
    );
  }

  const timeout = new Promise((resolve) =>
    setTimeout(() => resolve(stored), NAVIGATION_TIMEOUT_MS),
  );
  return Promise.race([network.catch(() => stored), timeout]);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter(
              // Other caches hold data the app stores itself, such as the food table.
              (cacheName) =>
                cacheName.startsWith("tuff-shell-") && cacheName !== CACHE_NAME,
            )
            .map((cacheName) => caches.delete(cacheName)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/")
  ) {
    return;
  }

  // In-app navigation fetches each route's payload at the same URL on every deploy.
  // Cached, it would keep serving the previous version's screens, so it always goes to the network.
  if (url.searchParams.has("_rsc") || request.headers.get("RSC")) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(openPage(request));
    return;
  }

  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(request).then((networkResponse) => {
        if (networkResponse.ok) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, responseToCache);
          });
        }

        return networkResponse;
      });
    }),
  );
});

// Moving to a page inside the app never loads its HTML, so the page asks for a copy to be stored.
self.addEventListener("message", (event) => {
  const { type, path } = event.data || {};
  if (type !== "cache-page" || !isOfflinePage(path)) return;

  event.waitUntil(
    cachePage(path).catch((error) => {
      console.warn("Could not store the page for offline use:", error);
    }),
  );
});

// iOS requires every push to show a notification, so there is no silent path here.
self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : "" };
  }

  event.waitUntil(
    self.registration.showNotification(payload.title || "TUFF", {
      body: payload.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: payload.tag || "tuff",
      data: { url: payload.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windows) => {
        const open = windows.find((client) => "focus" in client);
        if (open) {
          // Only move the app if it is somewhere else; never interrupt the log screen.
          if (!new URL(open.url).pathname.startsWith(url) && "navigate" in open) {
            open.navigate(url);
          }
          return open.focus();
        }
        return self.clients.openWindow(url);
      }),
  );
});
