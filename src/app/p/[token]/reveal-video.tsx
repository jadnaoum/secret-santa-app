"use client";

// Plays the receiver's finished reveal video, full screen: the video's night
// sky and snow are the page.
//
// First visit: the video's first frame (no name yet) with "Ho ho ho, {giver}!"
// and a "Tap to open" button. The poster is the last frame and shows the name,
// so it's only used once they've watched. Playback starts from the tap so
// iPhone allows sound; if the phone still refuses, it plays muted with a
// "Sound on" button. When it ends, the person counts as having seen their
// match (👁️); later visits show the poster with a small "Watch again".

import { useRef, useState } from "react";
import { markRevealed } from "@/app/actions";

type State = "cover" | "playing" | "done";

// The video's top edge is always night (#0A1424) and its bottom edge always
// snow (#C1D4E7), so any space above or below it blends into the page.
// On tall phones it fills a box no taller than width / 0.52 (cropping at most
// ~8% of the sides, so nothing feels too zoomed in), centred, with night above
// and snow below. On screens wider than the video (computers) it fits inside.
const FIT = "object-cover [@media(min-aspect-ratio:9/16)]:object-contain";
const BOX: React.CSSProperties = {
  height: "min(100%, calc(100vw / 0.52))",
  top: "50%",
  transform: "translateY(-50%)",
};
const NIGHT_AND_SNOW =
  "linear-gradient(180deg, #0A1424 0%, #0A1424 50%, #C1D4E7 50%, #C1D4E7 100%)";

export function RevealVideo({
  giverName,
  video,
  poster,
  participantToken,
  alreadyWatched,
}: {
  giverName: string;
  video: string;
  poster: string;
  participantToken: string;
  alreadyWatched: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<State>(alreadyWatched ? "done" : "cover");
  const [muted, setMuted] = useState(false);

  async function play() {
    const v = ref.current;
    if (!v) return;
    v.currentTime = 0;
    v.muted = false;
    setMuted(false);
    setState("playing");
    try {
      await v.play();
    } catch {
      // Sound not allowed: play muted instead.
      v.muted = true;
      setMuted(true);
      try {
        await v.play();
      } catch {
        setState(alreadyWatched ? "done" : "cover");
      }
    }
  }

  function ended() {
    setState("done");
    markRevealed(participantToken);
  }

  function soundOn() {
    const v = ref.current;
    if (!v) return;
    v.muted = false;
    setMuted(false);
  }

  const cornerButton: React.CSSProperties = {
    top: 12,
    right: 12,
    background: "rgba(0,0,0,0.45)",
    border: "1px solid rgba(255,255,255,0.25)",
    color: "white",
    borderRadius: 999,
  };

  return (
    // Ends above the phone's gesture bar / home indicator, so nothing at the
    // bottom of the video (the "Shhh…" line) sits under it.
    <div
      className="absolute inset-x-0 top-0"
      style={{
        bottom: "env(safe-area-inset-bottom, 0px)",
        background: NIGHT_AND_SNOW,
      }}
    >
      <div className="absolute inset-x-0" style={BOX}>
        <video
          ref={ref}
          // "#t=0.001" makes phones show the first frame before playing (iPhone
          // shows nothing otherwise). The src never changes, or playback would reset.
          src={`${video}#t=0.001`}
          poster={state === "cover" ? undefined : poster}
          playsInline
          preload={alreadyWatched ? "none" : "auto"}
          onEnded={ended}
          className={`absolute inset-0 w-full h-full ${FIT}`}
        />

        {/* Once watched: the last frame (name and costume), drawn as an image on
          top because browsers that have loaded a frame show it instead of the poster. */}
        {state === "done" && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={poster}
            alt=""
            className={`absolute inset-0 w-full h-full ${FIT}`}
          />
        )}
      </div>

      {/* Before the tap: greeting at the top, button near the bottom */}
      <div
        className="absolute inset-0 flex flex-col items-center justify-between text-center px-6 transition-opacity duration-500"
        style={{
          opacity: state === "cover" ? 1 : 0,
          pointerEvents: state === "cover" ? "auto" : "none",
          paddingTop: 48,
          paddingBottom: "18dvh",
          background:
            "linear-gradient(180deg, rgba(5,10,25,0.55) 0%, rgba(5,10,25,0) 40%)",
        }}
      >
        <h1
          className="font-extrabold text-white"
          style={{
            fontSize: "clamp(26px, 4.4dvh, 36px)",
            lineHeight: 1.1,
            textShadow: "0 2px 12px rgba(0,0,0,0.5)",
          }}
        >
          Ho ho ho, {giverName}!
        </h1>
        <button
          type="button"
          onClick={play}
          className="ss-glow px-6 py-3.5 font-bold"
          style={{
            background: "linear-gradient(135deg, #FFD93D, #F5B700)",
            color: "#5C1A1A",
            borderRadius: 999,
            fontSize: 17,
            boxShadow: "0 6px 24px rgba(255, 217, 61, 0.35)",
          }}
        >
          Tap to open your Secret Santa 🎁
        </button>
      </div>

      {state === "playing" && muted && (
        <button
          type="button"
          onClick={soundOn}
          className="absolute px-3 py-1.5 text-sm font-semibold"
          style={cornerButton}
        >
          🔇 Sound on
        </button>
      )}

      {/* Small and round, so it stays clear of the "You're buying a gift for…" line */}
      {state === "done" && (
        <button
          type="button"
          onClick={play}
          aria-label="Watch again"
          title="Watch again"
          className="absolute flex items-center justify-center text-lg"
          style={{ ...cornerButton, width: 40, height: 40 }}
        >
          ↻
        </button>
      )}
    </div>
  );
}
