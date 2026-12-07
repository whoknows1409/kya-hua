// A cricket ball in a glowing circle: the hero image of the big cards, in
// place of player photos (which we have no rights to use).
export function BallArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 240" className={className} aria-hidden focusable="false">
      <defs>
        <radialGradient id="ball-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff" stopOpacity="0.32" />
          <stop offset="0.7" stopColor="#fff" stopOpacity="0.1" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ball-body" cx="0.35" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#ff5a4a" />
          <stop offset="0.55" stopColor="#c0141c" />
          <stop offset="1" stopColor="#5a0a0e" />
        </radialGradient>
      </defs>
      <circle cx="120" cy="120" r="118" fill="url(#ball-glow)" />
      <g transform="rotate(-28 120 120)">
        <circle cx="120" cy="120" r="62" fill="url(#ball-body)" />
        {/* the seam: two rows of stitches either side of a band */}
        <path d="M120 58 C 104 90, 104 150, 120 182" fill="none" stroke="#fff6f2" strokeOpacity="0.85" strokeWidth="3" strokeDasharray="5 5" />
        <path d="M132 58 C 116 90, 116 150, 132 182" fill="none" stroke="#fff6f2" strokeOpacity="0.85" strokeWidth="3" strokeDasharray="5 5" />
        <path d="M126 58 C 110 90, 110 150, 126 182" fill="none" stroke="#7a0a10" strokeWidth="4" />
        <ellipse cx="98" cy="96" rx="16" ry="10" fill="#fff" fillOpacity="0.18" transform="rotate(-30 98 96)" />
      </g>
    </svg>
  );
}
