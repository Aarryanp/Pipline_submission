// Pipline's service worker: a small helper the phone keeps after the app is
// installed. It does three things and nothing more:
// 1. Keeps the app's own code files (they never change once built), so
//    screens open faster the second time.
// 2. If the phone has no internet, shows a friendly "You're offline" page
//    instead of the browser's error.
// 3. Everything else (your data, emails, listings) always comes fresh from
//    the internet. Nothing private is stored here.
// 4. Shows Pip's phone alerts (7 Dec), even when the app is closed, and
//    opens the right screen when one is tapped.
const VERSION = "pipline-v4";
const OFFLINE = "/offline.html";
const KEEP = [OFFLINE, "/icon-192.png?v=pip3", "/favicon.ico", "/icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(KEEP)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Opening a screen: always from the internet; offline page if that fails.
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE)));
    return;
  }

  // Pip's tab icons: always fresh from the internet, the saved copy only when offline.
  if (url.pathname === "/favicon.ico" || url.pathname === "/icon.svg") {
    event.respondWith(fetch(req).catch(() => caches.match(url.pathname)));
    return;
  }

  // Built code and fonts have a unique name per version, so a saved copy is safe.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.open(VERSION).then((cache) =>
        cache.match(req).then(
          (hit) =>
            hit ||
            fetch(req).then((res) => {
              if (res.ok) cache.put(req, res.clone());
              return res;
            }),
        ),
      ),
    );
  }
});

// Phone alerts: the server sends { title, body, url, tag } (lib/push.ts).
self.addEventListener("push", (event) => {
  let msg = {};
  try {
    msg = event.data ? event.data.json() : {};
  } catch {}
  const title = msg.title || "Pipline";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: msg.body || "",
      tag: msg.tag || undefined,
      icon: "/icon-192.png?v=pip3",
      badge: "/icon-192.png?v=pip3",
      data: { url: typeof msg.url === "string" && msg.url.startsWith("/") ? msg.url : "/home" },
    }),
  );
});

// Tapping an alert: use an open Pipline window if there is one, else open the app.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "/home", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      const win = wins.find((w) => new URL(w.url).origin === self.location.origin);
      if (win) return win.focus().then((w) => (w && "navigate" in w ? w.navigate(url) : null));
      return self.clients.openWindow(url);
    }),
  );
});
