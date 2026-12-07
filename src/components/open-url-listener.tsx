"use client";

import { useEffect } from "react";

// When a notification is tapped while the app is already open, the service worker
// asks the open page to go to the notification's link (see notificationclick in sw.js).
export function OpenUrlListener() {
  useEffect(() => {
    const sw = navigator.serviceWorker;
    if (!sw) return;
    const onMessage = (event: MessageEvent) => {
      const { type, url } = (event.data ?? {}) as { type?: string; url?: string };
      if (type !== "open-url" || !url) return;
      const target = new URL(url, location.origin);
      if (target.origin === location.origin && target.href !== location.href) {
        location.assign(target.href);
      }
    };
    sw.addEventListener("message", onMessage);
    return () => sw.removeEventListener("message", onMessage);
  }, []);

  return null;
}
