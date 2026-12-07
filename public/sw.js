// Secret Santa Service Worker
//
// Notifications: the server sends FCM "notification" messages. The Firebase SDK
// below displays them, so this file must NOT show notifications itself (doing so
// caused duplicate / generic notifications). Taps are handled here (see below).
importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js");

firebase.initializeApp({
  // Your Firebase web config (the same values as NEXT_PUBLIC_FIREBASE_* in .env.local;
  // a service worker can't read env vars).
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT",
  storageBucket: "YOUR_PROJECT.firebasestorage.app",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID",
});

// Notification taps. Firebase's own handler finds *any* open window of the app and
// just brings it to the front — so an app left open on someone's page stayed on that
// old page instead of showing their reveal. This listener is added before
// firebase.messaging() so it runs first, takes the tap, and stops Firebase's.
self.addEventListener("notificationclick", (event) => {
  const msg = event.notification.data && event.notification.data.FCM_MSG;
  const link =
    msg && ((msg.fcmOptions && msg.fcmOptions.link) || (msg.data && msg.data.url));
  if (!link) return;
  const url = new URL(link, self.location.origin);
  if (url.origin !== self.location.origin) return;

  event.stopImmediatePropagation();
  event.notification.close();
  event.waitUntil(openOrNavigate(url.href));
});

async function openOrNavigate(url) {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const win = windows.find((w) => new URL(w.url).origin === self.location.origin);
  if (!win) return self.clients.openWindow(url);

  // Load the link in the open window, then bring it to the front. navigate() only
  // works for pages this worker controls; otherwise ask the page to go there itself.
  try {
    const navigated = await win.navigate(url);
    if (navigated) return navigated.focus();
  } catch {
    win.postMessage({ type: "open-url", url });
  }
  return win.focus();
}

firebase.messaging();

// Caching: only immutable build assets and icons are cached. Pages and page data
// always come from the network so dashboards and reveals are never stale.
const CACHE_NAME = "secret-santa-v3"; // v3: night-blue icons

function isCacheable(url) {
  // In local development chunk names don't change between edits, so caching them
  // would serve stale code.
  if (self.location.hostname === "localhost") return false;
  return (
    url.origin === self.location.origin &&
    (url.pathname.startsWith("/_next/static/") ||
      url.pathname.startsWith("/icon") ||
      url.pathname === "/manifest.json")
  );
}

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  // Remove old caches (v1 cached page data indefinitely)
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || !isCacheable(new URL(request.url))) return;

  // Cache-first: these files are content-hashed or rarely change
  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ??
        fetch(request).then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
    )
  );
});
