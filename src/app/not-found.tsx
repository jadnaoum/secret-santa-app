// Shown for unknown or old links, e.g. if someone was removed and re-added to the
// family list (which gives them a new personal link).
export default function NotFound() {
  return (
    <div
      className="min-h-dvh flex flex-col items-center justify-center p-6 text-center gap-3"
      style={{ background: "linear-gradient(180deg, #0A1324 0%, #0F1D38 55%, #1A3260 100%)" }}
    >
      <div className="text-5xl">🎅</div>
      <h1 className="text-xl font-extrabold text-white">This link doesn&apos;t work</h1>
      <p className="max-w-xs" style={{ fontSize: 14, color: "rgba(184, 208, 240, 0.6)" }}>
        It may be old. Ask the organizer to send you your personal Secret Santa link
        again.
      </p>
    </div>
  );
}
