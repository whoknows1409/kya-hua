"use client";

// Loads the AI-written cards for one match, language and level. They are
// static files (generated offline and checked), so this never calls the AI.
import { useEffect, useState } from "react";
import type { CardSet, Lang, Level } from "@/lib/content/schema";

export type CardsState = { status: "loading" } | { status: "ready"; set: CardSet } | { status: "missing" };

export function useCards(matchId: string, lang: Lang, level: Level): CardsState {
  const key = `${matchId}/${lang}.${level}`;
  const [result, setResult] = useState<{ key: string; state: CardsState } | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(`/cards/${key}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((set: CardSet | null) => alive && setResult({ key, state: set ? { status: "ready", set } : { status: "missing" } }))
      .catch(() => alive && setResult({ key, state: { status: "missing" } }));
    return () => {
      alive = false;
    };
  }, [key]);
  return result?.key === key ? result.state : { status: "loading" };
}
