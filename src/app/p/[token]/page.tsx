import { cache } from "react";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { RevealTracker } from "./participant-client";
import { RefreshWhenVisible } from "@/components/refresh-when-visible";
import { RevealVideo } from "./reveal-video";
import { getDraw, getMembersByIds, getParticipantByToken } from "@/lib/db";
import { getRevealVideo } from "@/lib/reveal-videos";

// The reveal. Once someone has seen their match, this is the only thing the app
// shows them (/m redirects here), so it has no navigation and fits on one screen.

// The reveal draws edge to edge, under Android's gesture bar (Chrome otherwise
// lays a coloured strip over the bottom of the page). The video itself stays
// above the bar: see RevealVideo.
export const viewport: Viewport = { viewportFit: "cover" };

const getParticipant = cache(getParticipantByToken);
const getMember = cache(async (memberId: string) => (await getMembersByIds([memberId]))[0] ?? null);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const participant = await getParticipant(token);
  const member = participant ? await getMember(participant.family_member_id) : null;
  // Installing from here should still open the person's permanent page.
  return member ? { manifest: `/m/${member.token}/manifest` } : {};
}

export default async function ParticipantPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const participant = await getParticipant(token);
  if (!participant) notFound();
  const draw = await getDraw(participant.draw_id);
  if (!draw) notFound();

  // Names are stored on the participant, so this works even if the family member
  // was later removed from the roster.
  // Only this giver's receiver's video is looked up and sent to the browser.
  const video = getRevealVideo(participant.receiver_name);
  if (video) {
    return (
      <VideoRevealPage
        giverName={participant.name}
        video={video.video}
        poster={video.poster}
        participantToken={token}
        alreadyWatched={participant.has_revealed}
      />
    );
  }

  return (
    <RevealPage
      giverName={participant.name}
      receiverName={participant.receiver_name}
      drawName={draw.name}
      participantToken={token}
    />
  );
}

// ── Video reveal (everyone with a finished video) ─────────────

function VideoRevealPage({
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
  return (
    // Full screen: the video is the page.
    // Night above, snow below: whatever shows around the video (e.g. behind
    // Android's gesture bar) continues the scene.
    <div
      className="h-dvh relative overflow-hidden"
      style={{ background: "linear-gradient(180deg, #0A1424 0%, #0A1424 50%, #C1D4E7 50%, #C1D4E7 100%)" }}
    >
      <RefreshWhenVisible />
      <RevealVideo
        giverName={giverName}
        video={video}
        poster={poster}
        participantToken={participantToken}
        alreadyWatched={alreadyWatched}
      />
    </div>
  );
}

// ── Polaroid reveal (fallback when someone has no video) ──────

function RevealPage({
  giverName,
  receiverName,
  drawName,
  participantToken,
}: {
  giverName: string;
  receiverName: string;
  drawName: string;
  participantToken: string;
}) {
  // The polaroid shrinks on short screens so everything fits without scrolling.
  const polaroidWidth = "clamp(170px, calc(100dvh - 400px), 260px)";

  return (
    <div
      className="h-dvh relative overflow-hidden flex flex-col items-center justify-center px-6 py-6"
      style={{
        background:
          "linear-gradient(180deg, #0A1324 0%, #0F1D38 55%, #1A3260 100%)",
      }}
    >
      <RevealTracker participantToken={participantToken} />
      <RefreshWhenVisible />
      <RevealDecorations />

      <div className="relative z-10 flex flex-col items-center gap-4 text-center w-full max-w-sm">
        {/* Badge */}
        <div
          className="flex items-center gap-2 px-4 py-1.5"
          style={{
            background: "rgba(255,255,255,0.12)",
            borderRadius: 100,
            color: "#B8D0F0",
            fontSize: 12,
            letterSpacing: "1.5px",
            fontWeight: 600,
          }}
        >
          🎅 {drawName.toUpperCase()}
        </div>

        {/* Heading */}
        <div className="space-y-1">
          <h1
            className="font-extrabold text-white"
            style={{ fontSize: "clamp(26px, 4.2dvh, 36px)", lineHeight: 1.1 }}
          >
            Ho ho ho, {giverName}!
          </h1>
          <p style={{ fontSize: 16, color: "#B8D0F0" }}>You are buying a gift for...</p>
        </div>

        {/* Polaroid */}
        <div className="relative my-1" style={{ width: polaroidWidth }}>
          {/* Back polaroids fanned */}
          <div
            className="absolute inset-0"
            style={{
              background: "#f0ede6",
              borderRadius: 4,
              transform: "rotate(-8deg) translate(-8px, 4px)",
              boxShadow: "0 8px 30px rgba(0,0,0,0.25)",
              zIndex: 1,
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background: "#f5f2eb",
              borderRadius: 4,
              transform: "rotate(5deg) translate(8px, 4px)",
              boxShadow: "0 8px 30px rgba(0,0,0,0.25)",
              zIndex: 2,
            }}
          />

          {/* Main polaroid */}
          <div
            className="relative"
            style={{
              background: "white",
              borderRadius: 4,
              padding: "12px 12px 34px",
              boxShadow: "0 20px 60px rgba(0,0,0,0.35)",
              transform: "rotate(-2deg)",
              zIndex: 3,
            }}
          >
            {/* Yellow tape */}
            <div
              className="absolute"
              style={{
                width: 60,
                height: 20,
                background: "rgba(255, 217, 61, 0.7)",
                top: -10,
                left: "50%",
                transform: "translateX(-50%)",
                borderRadius: 2,
              }}
            />

            {/* Photo area — avatar fallback */}
            <div
              className="flex items-center justify-center font-extrabold"
              style={{
                aspectRatio: "1",
                background: "linear-gradient(135deg, #1E3A6A, #24457A)",
                borderRadius: 2,
                color: "#B8D0F0",
                fontSize: `calc(${polaroidWidth} * 0.27)`,
              }}
            >
              {receiverName[0]?.toUpperCase()}
            </div>

            {/* Name */}
            <p
              className="text-center mt-2"
              style={{
                fontFamily: "'Georgia', serif",
                fontSize: "clamp(22px, 3.4dvh, 28px)",
                lineHeight: 1.15,
                color: "#1E3A6A",
                fontStyle: "italic",
                fontWeight: 800,
              }}
            >
              {receiverName}
            </p>
          </div>
        </div>

        {/* Footer */}
        <p style={{ fontSize: 14, color: "rgba(255,255,255,0.6)" }}>
          Shhh... keep it a secret! 🤫
        </p>
      </div>
    </div>
  );
}

// ── Decorations ───────────────────────────────────────────────

function RevealDecorations() {
  return (
    <div
      className="absolute inset-0 pointer-events-none overflow-hidden"
      aria-hidden="true"
    >
      {/* Aurora waves */}
      <svg
        className="absolute inset-0 w-full h-full"
        viewBox="0 0 390 844"
        preserveAspectRatio="none"
        style={{ opacity: 0.08 }}
      >
        <path d="M-40 200 C100 150, 200 300, 430 180" stroke="#6BCB77" strokeWidth="50" fill="none" />
        <path d="M-40 350 C80 280, 250 420, 430 320" stroke="#E85D5D" strokeWidth="35" fill="none" />
        <path d="M-40 480 C120 400, 280 540, 430 440" stroke="#B8D0F0" strokeWidth="25" fill="none" />
        <path d="M-40 600 C150 520, 300 640, 430 560" stroke="#FFD93D" strokeWidth="20" fill="none" />
      </svg>

      {/* Twinkle stars */}
      {([
        { x: 30, y: 60, s: 18 }, { x: 80, y: 120, s: 14 },
        { x: 160, y: 40, s: 22 }, { x: 250, y: 80, s: 16 },
        { x: 320, y: 50, s: 20 }, { x: 355, y: 140, s: 12 },
        { x: 120, y: 160, s: 14 }, { x: 290, y: 160, s: 18 },
      ] as { x: number; y: number; s: number }[]).map((star, i) => (
        <svg
          key={i}
          style={{
            position: "absolute",
            left: `${star.x}px`,
            top: `${star.y}px`,
            width: star.s,
            height: star.s,
            opacity: 0.2 + (i % 3) * 0.05,
          }}
          viewBox="0 0 24 24"
        >
          <path
            d="M12 2 L13.5 10.5 L22 12 L13.5 13.5 L12 22 L10.5 13.5 L2 12 L10.5 10.5 Z"
            fill="#FFD93D"
          />
        </svg>
      ))}

      {/* Dot stars */}
      {([
        { x: 45, y: 300, r: 2 }, { x: 90, y: 220, r: 1.5 }, { x: 180, y: 180, r: 3 },
        { x: 270, y: 250, r: 2 }, { x: 340, y: 200, r: 1.5 }, { x: 15, y: 380, r: 2 },
        { x: 360, y: 340, r: 2.5 }, { x: 200, y: 310, r: 1.5 }, { x: 130, y: 360, r: 2 },
        { x: 310, y: 390, r: 3 }, { x: 60, y: 430, r: 1.5 }, { x: 230, y: 420, r: 2 },
      ] as { x: number; y: number; r: number }[]).map((dot, i) => (
        <div
          key={i}
          className="absolute rounded-full"
          style={{
            left: dot.x,
            top: dot.y,
            width: dot.r * 2,
            height: dot.r * 2,
            background: i % 3 === 0 ? "#FFD93D" : "white",
            opacity: 0.15 + (i % 4) * 0.05,
          }}
        />
      ))}

      {/* Christmas trees */}
      {([
        { x: 10, scale: 0.6, opacity: 0.08 },
        { x: 60, scale: 0.8, opacity: 0.1 },
        { x: 130, scale: 1.0, opacity: 0.12 },
        { x: 220, scale: 0.7, opacity: 0.07 },
        { x: 290, scale: 1.1, opacity: 0.11 },
        { x: 340, scale: 0.65, opacity: 0.09 },
        { x: 380, scale: 0.9, opacity: 0.08 },
        { x: -20, scale: 0.75, opacity: 0.06 },
      ] as { x: number; scale: number; opacity: number }[]).map((tree, i) => (
        <svg
          key={i}
          viewBox="0 0 60 80"
          style={{
            position: "absolute",
            bottom: -10,
            left: tree.x,
            width: 60 * tree.scale,
            height: 80 * tree.scale,
            opacity: tree.opacity,
          }}
        >
          <polygon points="30,5 10,30 50,30" fill="#24457A" />
          <polygon points="30,20 5,50 55,50" fill="#24457A" />
          <polygon points="30,38 0,70 60,70" fill="#24457A" />
          <rect x="24" y="70" width="12" height="10" fill="#5C3A1E" />
          <polygon points="30,2 31.5,7 37,7 32.5,10 34,15 30,12 26,15 27.5,10 23,7 28.5,7" fill="#FFD93D" />
        </svg>
      ))}

      {/* Snow ground */}
      <div
        className="absolute bottom-0 left-0 right-0"
        style={{
          height: 40,
          background: "linear-gradient(transparent, rgba(255,255,255,0.04))",
        }}
      />
    </div>
  );
}
