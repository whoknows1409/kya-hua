import { useId } from "react";

// The app mark: a question mark whose dot is a white T20 ball. The same
// drawing as src/app/icon.svg, inline so it can sit beside the name.
export function Logo({ size = 32, className = "" }: { size?: number; className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 512 512" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden focusable="false">
      <defs>
        <linearGradient id={`${id}bg`} x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor="#f2602e" />
          <stop offset="0.5" stopColor="#d91f26" />
          <stop offset="1" stopColor="#8e0f16" />
        </linearGradient>
        <radialGradient id={`${id}ball`} cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.65" stopColor="#fff1ea" />
          <stop offset="1" stopColor="#efc6ba" />
        </radialGradient>
      </defs>
      <rect width="512" height="512" rx="112" fill={`url(#${id}bg)`} />
      <path d="M168 170 A 88 88 0 1 1 300 246 Q 256 270 256 308" fill="none" stroke="#fff6f2" strokeWidth="66" strokeLinecap="round" strokeLinejoin="round" />
      <g transform="rotate(-35 256 412)">
        <circle cx="256" cy="412" r="50" fill={`url(#${id}ball)`} />
        <path d="M250 363 Q 244 412 250 461" fill="none" stroke="#c0141c" strokeWidth="5" />
        <path d="M262 363 Q 268 412 262 461" fill="none" stroke="#c0141c" strokeWidth="5" />
        <path d="M240 366 Q 233 412 240 458" fill="none" stroke="#c0141c" strokeWidth="4" strokeDasharray="5 6" />
        <path d="M272 366 Q 279 412 272 458" fill="none" stroke="#c0141c" strokeWidth="4" strokeDasharray="5 6" />
      </g>
    </svg>
  );
}
