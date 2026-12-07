// Festive decorations (styles in globals.css). Both are purely visual and are
// hidden for people who turn on "Reduce Motion".

// A fixed "random" sequence, so the server and the phone draw the same snow.
// Integer maths only: Math.sin can differ in the last decimals between the
// server and a phone, which made the snow's styles mismatch on load.
function seeded(i: number, salt: number) {
  let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(salt + 1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Gentle snow falling behind the page content (the page needs `isolate`). */
export function Snow({ count = 28 }: { count?: number }) {
  return (
    <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => {
        const size = 2 + seeded(i, 1) * 4;
        return (
          <span
            key={i}
            className="ss-snowflake absolute rounded-full bg-white"
            style={
              {
                left: `${seeded(i, 2) * 100}%`,
                top: 0,
                width: size,
                height: size,
                opacity: 0.15 + seeded(i, 3) * 0.35,
                animationDuration: `${9 + seeded(i, 4) * 10}s`,
                // Negative delays: the snow is already falling when the page opens.
                animationDelay: `-${seeded(i, 5) * 19}s`,
                "--drift": `${(seeded(i, 6) - 0.5) * 80}px`,
              } as React.CSSProperties
            }
          />
        );
      })}
    </div>
  );
}

const CONFETTI_COLORS = ["#FFD93D", "#E85D5D", "#6BCB77", "#B8D0F0", "#FFFFFF"];

/** A one-off burst of confetti from the centre of its parent (which needs `relative`). */
export function ConfettiBurst({ pieces = 36 }: { pieces?: number }) {
  return (
    <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
      {Array.from({ length: pieces }, (_, i) => {
        const angle = (i / pieces) * Math.PI * 2 + seeded(i, 7) * 0.4;
        const distance = 70 + seeded(i, 8) * 90;
        return (
          <span
            key={i}
            className="ss-confetti absolute"
            style={
              {
                left: "50%",
                top: "50%",
                width: 6,
                height: i % 3 === 0 ? 6 : 10,
                borderRadius: i % 3 === 0 ? "50%" : 1,
                background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                animationDelay: `${seeded(i, 9) * 0.15}s`,
                "--x": `${Math.cos(angle) * distance}px`,
                // A little extra drop, so it falls like real confetti.
                "--y": `${Math.sin(angle) * distance + 40}px`,
                "--r": `${(seeded(i, 10) - 0.5) * 720}deg`,
              } as React.CSSProperties
            }
          />
        );
      })}
    </div>
  );
}
