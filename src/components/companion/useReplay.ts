"use client";

// Plays a real match back as if it were live. Time is kept as a budget: if the
// phone sleeps or the tab is in the background, the match keeps moving and the
// missed balls are revealed on return, just like a real broadcast. That is
// exactly when someone asks "Kya hua?".
import { useCallback, useEffect, useRef, useState } from "react";
import type { Ball } from "@/lib/cricket/types";

export type Speed = "live" | "quick" | "turbo";
export const SPEEDS: Speed[] = ["quick", "turbo", "live"];

/** Seconds between one ball and the next, roughly following a real broadcast. */
function gap(prev: Ball | undefined, next: Ball, speed: Speed): number {
  const scale = { live: 1, quick: 0.13, turbo: 0.04 }[speed];
  let s = next.legal ? 32 : 16;
  if (prev?.wicket) s += 40;
  if (prev && prev.over !== next.over) s += 30;
  if (prev && prev.inning !== next.inning) s += 120;
  return Math.max(0.35, s * scale);
}

export function useReplay(balls: Ball[], initialAt: number, initialSpeed: Speed = "quick") {
  const [pos, setPos] = useState(initialAt);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(initialSpeed);
  const budget = useRef(0);
  const last = useRef<number | null>(null);
  const posRef = useRef(pos);
  useEffect(() => {
    posRef.current = pos;
  }, [pos]);

  const finished = pos >= balls.length - 1;

  useEffect(() => {
    if (!playing || finished) {
      last.current = null;
      return;
    }
    const id = window.setInterval(() => {
      const now = performance.now();
      budget.current += last.current === null ? 0 : (now - last.current) / 1000;
      last.current = now;
      let p = posRef.current;
      while (p < balls.length - 1) {
        const need = gap(balls[p], balls[p + 1], speed);
        if (budget.current < need) break;
        budget.current -= need;
        p += 1;
      }
      if (p !== posRef.current) setPos(p);
      if (p >= balls.length - 1) setPlaying(false);
    }, 200);
    return () => window.clearInterval(id);
  }, [playing, speed, balls, finished]);

  const seek = useCallback(
    (at: number) => {
      budget.current = 0;
      setPos(Math.max(-1, Math.min(balls.length - 1, at)));
    },
    [balls.length],
  );

  return { pos, playing, setPlaying, speed, setSpeed, seek, finished };
}
