"use client";

import { useEffect } from "react";
import { markMemberInstalled } from "@/app/actions";

// Listens for the browser's appinstalled event on every page and marks the
// person whose page this browser last opened as installed (📲).
export function PwaInstallListener() {
  useEffect(() => {
    const handler = () => {
      try {
        const memberToken = localStorage.getItem("member_token");
        if (memberToken) markMemberInstalled(memberToken);
      } catch {}
    };
    window.addEventListener("appinstalled", handler);
    return () => window.removeEventListener("appinstalled", handler);
  }, []);

  return null;
}
