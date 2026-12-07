import { useId } from "react";

// Country flags drawn as SVG. Windows has no colour flag emoji (Edge and
// Chrome there show the letters "IN", "ZA"), so the flag emojis used in the
// match data are drawn here instead. Any other emoji is shown as it is.

const EMOJI = {
  "\u{1F1EE}\u{1F1F3}": "in",
  "\u{1F1FF}\u{1F1E6}": "za",
  "\u{1F1F5}\u{1F1F0}": "pk",
  "\u{1F1E6}\u{1F1FA}": "au",
  "\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}": "eng",
} as const;

/** Points of an n-pointed star, for <polygon points>. */
function star(cx: number, cy: number, outer: number, inner: number, n = 5, rotate = -90): string {
  const pts: string[] = [];
  for (let k = 0; k < n * 2; k++) {
    const r = k % 2 === 0 ? outer : inner;
    const a = ((rotate + (k * 180) / n) * Math.PI) / 180;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(3)},${(cy + r * Math.sin(a)).toFixed(3)}`);
  }
  return pts.join(" ");
}

function India() {
  return (
    <>
      <rect width="30" height="6.67" fill="#FF9933" />
      <rect y="6.67" width="30" height="6.67" fill="#FFFFFF" />
      <rect y="13.33" width="30" height="6.67" fill="#138808" />
      {/* the Ashoka chakra: a navy wheel with 24 spokes */}
      <circle cx="15" cy="10" r="2.9" fill="none" stroke="#000080" strokeWidth="0.45" />
      <g stroke="#000080" strokeWidth="0.16">
        {Array.from({ length: 24 }, (_, k) => {
          const a = (k * Math.PI) / 12;
          return <line key={k} x1="15" y1="10" x2={(15 + 2.9 * Math.cos(a)).toFixed(3)} y2={(10 + 2.9 * Math.sin(a)).toFixed(3)} />;
        })}
      </g>
      <circle cx="15" cy="10" r="0.55" fill="#000080" />
    </>
  );
}

function SouthAfrica() {
  // viewBox 9 × 6. The green Y with white borders outside and a gold border
  // round the black triangle inside (triangles inset from the Y's centre lines).
  const y = "M0,0 L4.5,3 L0,6 M4.5,3 L9,3";
  return (
    <>
      <rect width="9" height="3" fill="#E03C31" />
      <rect y="3" width="9" height="3" fill="#001489" />
      <path d={y} fill="none" stroke="#FFFFFF" strokeWidth="2" />
      <path d={y} fill="none" stroke="#007749" strokeWidth="1.2" />
      <polygon points="0,0.721 3.418,3 0,5.279" fill="#FFB81C" />
      <polygon points="0,1.202 2.697,3 0,4.798" fill="#000000" />
    </>
  );
}

function Pakistan() {
  return (
    <>
      <rect width="7.5" height="20" fill="#FFFFFF" />
      <rect x="7.5" width="22.5" height="20" fill="#01411C" />
      {/* white crescent opening to the upper right, and a star */}
      <circle cx="19.2" cy="10.6" r="6" fill="#FFFFFF" />
      <circle cx="20.8" cy="9.1" r="5.2" fill="#01411C" />
      <polygon points={star(22.1, 7.4, 2, 0.8, 5, -55)} fill="#FFFFFF" />
    </>
  );
}

function England() {
  return (
    <>
      <rect width="30" height="20" fill="#FFFFFF" />
      <rect x="13" width="4" height="20" fill="#CE1124" />
      <rect y="8" width="30" height="4" fill="#CE1124" />
    </>
  );
}

function Australia() {
  const clip = useId();
  return (
    <>
      <rect width="30" height="20" fill="#012169" />
      {/* the Union Jack in the canton */}
      <clipPath id={clip}>
        <rect width="15" height="10" />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <path d="M0,0 L15,10 M15,0 L0,10" stroke="#FFFFFF" strokeWidth="2" />
        <path d="M0,0 L15,10 M15,0 L0,10" stroke="#C8102E" strokeWidth="0.8" />
        <rect x="6" width="3" height="10" fill="#FFFFFF" />
        <rect y="3.5" width="15" height="3" fill="#FFFFFF" />
        <rect x="6.75" width="1.5" height="10" fill="#C8102E" />
        <rect y="4.25" width="15" height="1.5" fill="#C8102E" />
      </g>
      {/* the Commonwealth star and the Southern Cross */}
      <g fill="#FFFFFF">
        <polygon points={star(7.5, 15, 2.4, 1.05, 7)} />
        <polygon points={star(22.5, 16.4, 1.15, 0.5, 7)} />
        <polygon points={star(18.6, 9.2, 1.05, 0.45, 7)} />
        <polygon points={star(22.5, 3.8, 1.05, 0.45, 7)} />
        <polygon points={star(26.3, 8.2, 1.05, 0.45, 7)} />
        <polygon points={star(24.2, 11.4, 0.6, 0.26, 5)} />
      </g>
    </>
  );
}

const DRAW = {
  in: { box: "0 0 30 20", Body: India },
  za: { box: "0 0 9 6", Body: SouthAfrica },
  pk: { box: "0 0 30 20", Body: Pakistan },
  eng: { box: "0 0 30 20", Body: England },
  au: { box: "0 0 30 20", Body: Australia },
} as const;

/** A flag, drawn the same on every system. Decorative: the team's name is always shown in text nearby. */
export function Flag({ emoji, className = "" }: { emoji: string; className?: string }) {
  const code = EMOJI[emoji as keyof typeof EMOJI];
  if (!code) return <span aria-hidden>{emoji}</span>;
  const { box, Body } = DRAW[code];
  return (
    <svg
      viewBox={box}
      preserveAspectRatio="none"
      className={`aspect-[3/2] h-auto shrink-0 overflow-hidden rounded-[2px] shadow-[0_0_0_0.5px_rgb(0_0_0/0.25)] ${className}`}
      aria-hidden
      focusable="false"
      data-flag={code}
    >
      <Body />
    </svg>
  );
}
