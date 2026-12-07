"use client";

import { useEffect } from "react";

/** Lets "/" reopen the dashboard in a browser where the organizer link was used. */
export function RememberOrganizer({ token }: { token: string }) {
  useEffect(() => {
    try {
      localStorage.setItem("organizer_token", token);
    } catch {}
  }, [token]);
  return null;
}
