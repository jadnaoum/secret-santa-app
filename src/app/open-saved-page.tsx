"use client";

import { useEffect } from "react";

/** Sends this browser back to the personal (or organizer) page it last opened. */
export function OpenSavedPage() {
  useEffect(() => {
    try {
      const organizer = localStorage.getItem("organizer_token");
      const member = localStorage.getItem("member_token");
      if (organizer) window.location.replace(`/organizer/${organizer}`);
      else if (member) window.location.replace(`/m/${member}`);
    } catch {}
  }, []);
  return null;
}
