// Finished reveal videos, one per person (the video belongs to the receiver:
// a giver who drew Zoë plays Zoë's video). Server-only: the browser only
// ever gets the one entry for its own receiver, never this list.
//
// Files live in public/reveal/ with a random tag in the name, so nobody can
// guess another person's video URL. List them in src/data/reveal-videos.json as
// { "name", "video", "poster" }. People without a video get the polaroid reveal.

import "server-only";
import manifest from "@/data/reveal-videos.json";

export interface RevealVideo {
  video: string;
  poster: string;
}

/** Lowercase, accents removed, spaces squashed: "Zoë" → "zoe". */
function normalize(name: string) {
  return name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Names the app may use that differ from the manifest's. */
const ALIASES: Record<string, string> = {
  // "grandma jo": "jo",
};

const entries: { name: string; video: string; poster: string }[] = manifest;
const byName = new Map(entries.map((e) => [normalize(e.name), { video: e.video, poster: e.poster }]));

export function getRevealVideo(receiverName: string): RevealVideo | null {
  const key = normalize(receiverName);
  return byName.get(key) ?? byName.get(ALIASES[key] ?? "") ?? null;
}

export function hasRevealVideo(name: string): boolean {
  return getRevealVideo(name) !== null;
}
