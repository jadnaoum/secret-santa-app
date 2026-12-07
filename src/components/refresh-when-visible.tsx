"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Phones keep the app alive in the background, so coming back to it can show the
// page as it was hours ago (e.g. before the draw). Re-fetch it whenever it's shown.
export function RefreshWhenVisible() {
  const router = useRouter();
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onVisible);
    };
  }, [router]);

  return null;
}
