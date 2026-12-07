"use client";

import { useEffect } from "react";
import { markRevealed } from "@/app/actions";

/** Records that the person has seen their match (shown on the organizer's draw page as 👀). */
export function RevealTracker({ participantToken }: { participantToken: string }) {
  useEffect(() => {
    markRevealed(participantToken);
  }, [participantToken]);
  return null;
}
