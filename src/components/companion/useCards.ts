"use client";

// Loads the AI-written cards for one match and language. They are static
// files (generated offline and checked), so this never calls the AI.
// Both levels are loaded: a moment missing at the chosen level is filled
// from the other level in the same language, never from another language.
import { useEffect, useState } from "react";
import type { CardSet, Lang, Level } from "@/lib/content/schema";

export type CardsState = { status: "loading" } | { status: "ready"; set: CardSet } | { status: "missing" };

async function load(url: string): Promise<CardSet | null> {
  try {
    const r = await fetch(url);
    return r.ok ? ((await r.json()) as CardSet) : null;
  } catch {
    return null;
  }
}

export function useCards(matchId: string, lang: Lang, level: Level): CardsState {
  const key = `${matchId}/${lang}.${level}`;
  const [result, setResult] = useState<{ key: string; state: CardsState } | null>(null);
  useEffect(() => {
    let alive = true;
    const other: Level = level === "new" ? "basics" : "new";
    Promise.all([load(`/cards/${matchId}/${lang}.${level}.json`), load(`/cards/${matchId}/${lang}.${other}.json`)]).then(([chosen, backup]) => {
      if (!alive) return;
      const base = chosen ?? backup;
      if (!base) return setResult({ key, state: { status: "missing" } });
      const set: CardSet = {
        ...base,
        level,
        briefing: chosen?.briefing ?? backup!.briefing,
        cards: { ...(backup?.cards ?? {}), ...(chosen?.cards ?? {}) },
      };
      setResult({ key, state: { status: "ready", set } });
    });
    return () => {
      alive = false;
    };
  }, [key, matchId, lang, level]);
  return result?.key === key ? result.state : { status: "loading" };
}
