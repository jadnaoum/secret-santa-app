import { OpenSavedPage } from "./open-saved-page";

// "/" must never show the organizer dashboard: anyone can type the site's address.
// Instead it reopens whichever personal page this browser last used.
export default function Home() {
  return (
    <div
      className="min-h-dvh flex flex-col items-center justify-center p-6 text-center gap-3"
      style={{ background: "linear-gradient(180deg, #0A1324 0%, #0F1D38 55%, #1A3260 100%)" }}
    >
      <OpenSavedPage />
      <div className="text-5xl">🎅</div>
      <h1 className="text-2xl font-extrabold text-white">Secret Santa</h1>
      <p className="max-w-xs" style={{ fontSize: 14, color: "rgba(184, 208, 240, 0.6)" }}>
        Open your personal link to get started.
      </p>
    </div>
  );
}
