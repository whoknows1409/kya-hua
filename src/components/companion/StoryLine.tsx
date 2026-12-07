"use client";

// The match so far as one line: your team's chance of winning after every
// ball. Above the middle you're ahead (green), below it you're behind (red).
// Dots mark wickets: green when your side took one, red when you lost one.
//
// Spoiler-free by design: the x-axis is always two full innings of 120 balls,
// so the line's length never hints at when (or how early) the match ends.
import { useId } from "react";
import type { Side } from "@/lib/content/schema";
import type { Timeline } from "@/lib/cricket/types";

const BALLS = 240;

export function StoryLine(props: {
  timeline: Timeline;
  pos: number;
  side: Side;
  height: number;
  label: string;
  description?: string;
  /** Labels under the axis (start, innings break, end), for the full-size version. */
  axis?: [string, string, string];
}) {
  const { timeline, pos, side, height } = props;
  const id = useId();
  const W = 1000; // viewBox width; the SVG stretches to its container
  const H = 100;
  const mine = (wpA: number) => (side === "A" ? wpA : 1 - wpA);
  const x = (inning: number, legal: number) => (((inning - 1) * 120 + legal) / BALLS) * W;
  const y = (p: number) => (1 - p) * H;

  const points: [number, number][] = [[0, y(mine(timeline.wpStart))]];
  const wickets: { x: number; y: number; good: boolean }[] = [];
  for (const b of timeline.balls) {
    if (b.i > pos) break;
    const px = x(b.inning, b.legalBalls);
    const py = y(mine(b.wpA));
    points.push([px, py]);
    if (b.wicket) {
      const battingSide: Side = b.inning === 1 ? "A" : "B";
      wickets.push({ x: px, y: py, good: battingSide !== side });
    }
  }
  const last = points[points.length - 1];
  const line = points.map(([px, py], k) => `${k ? "L" : "M"}${px.toFixed(1)},${py.toFixed(1)}`).join(" ");
  const area = `${line} L${last[0].toFixed(1)},${H / 2} L0,${H / 2} Z`;

  return (
    <figure className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" width="100%" height={height} role="img" aria-label={[props.label, props.description].filter(Boolean).join(". ")} className="block overflow-visible">
        <defs>
          <clipPath id={`${id}-up`}>
            <rect x="0" y="0" width={W} height={H / 2} />
          </clipPath>
          <clipPath id={`${id}-down`}>
            <rect x="0" y={H / 2} width={W} height={H / 2} />
          </clipPath>
        </defs>
        <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="rgb(255 255 255 / 0.3)" strokeWidth="1" strokeDasharray="6 6" vectorEffect="non-scaling-stroke" />
        <line x1={W / 2} x2={W / 2} y1="0" y2={H} stroke="rgb(255 255 255 / 0.18)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <path d={area} fill="var(--color-marigold)" fillOpacity="0.35" clipPath={`url(#${id}-up)`} />
        <path d={area} fill="var(--color-plate)" fillOpacity="0.16" clipPath={`url(#${id}-down)`} />
        <path d={line} fill="none" stroke="var(--color-plate)" strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      {/* round markers drawn in HTML so they stay round while the SVG stretches */}
      <div className="relative" style={{ height: 0 }} aria-hidden>
        {wickets.map((w, k) => (
          <span
            key={k}
            className={`absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full ring-1 ring-pitch ${w.good ? "bg-marigold" : "bg-plate"}`}
            style={{ left: `${(w.x / W) * 100}%`, top: `${(w.y / H) * height - height}px` }}
          />
        ))}
        <span
          className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-hot ring-2 ring-plate"
          style={{ left: `${(last[0] / W) * 100}%`, top: `${(last[1] / H) * height - height}px` }}
        />
      </div>
      {props.axis && (
        <figcaption className="mt-1 flex justify-between text-sm text-dim" aria-hidden>
          <span>{props.axis[0]}</span>
          <span>{props.axis[1]}</span>
          <span>{props.axis[2]}</span>
        </figcaption>
      )}
    </figure>
  );
}
