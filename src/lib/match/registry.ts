// The demo matches. Bundles are imported statically so they work the same
// in pages, route handlers and on any host.
import final from "@/data/matches/1415755.json";
import indpak from "@/data/matches/1415719.json";
import type { Lang } from "@/lib/content/schema";
import type { MatchBundle } from "./bundle";

const BUNDLES: Record<string, MatchBundle> = {
  "1415755": final as unknown as MatchBundle,
  "1415719": indpak as unknown as MatchBundle,
};

export const MATCH_IDS = Object.keys(BUNDLES);

export function getBundle(id: string): MatchBundle | undefined {
  return BUNDLES[id];
}

/** What the setup screen needs to show a match, without the ball data. */
export interface MatchSummary {
  id: string;
  teams: [string, string];
  flags: [string, string];
  date: string;
  title: Record<Lang, string>;
  place: Record<Lang, string>;
  /** Shown in the match picker. Off until every language has its AI cards. */
  listed: boolean;
}

const TITLES: Record<string, { title: Record<Lang, string>; place: Record<Lang, string>; listed: boolean }> = {
  "1415755": {
    listed: true,
    title: { en: "T20 World Cup 2024 final", hi: "T20 वर्ल्ड कप 2024 फ़ाइनल", mr: "T20 वर्ल्ड कप 2024 फायनल", hinglish: "T20 World Cup 2024 final" },
    place: { en: "Barbados, 29 June 2024", hi: "बारबाडोस, 29 जून 2024", mr: "बार्बाडोस, 29 जून 2024", hinglish: "Barbados, 29 June 2024" },
  },
  // Cards are only partly generated (the Gemini spending cap was reached), so
  // it stays off the list rather than mixing languages mid-match.
  "1415719": {
    listed: false,
    title: { en: "India vs Pakistan, T20 World Cup", hi: "भारत बनाम पाकिस्तान, T20 वर्ल्ड कप", mr: "भारत विरुद्ध पाकिस्तान, T20 वर्ल्ड कप", hinglish: "India vs Pakistan, T20 World Cup" },
    place: { en: "New York, 9 June 2024", hi: "न्यूयॉर्क, 9 जून 2024", mr: "न्यूयॉर्क, 9 जून 2024", hinglish: "New York, 9 June 2024" },
  },
};

export function matchSummaries(): MatchSummary[] {
  return MATCH_IDS.map((id) => {
    const b = BUNDLES[id];
    const t = b.timeline;
    return {
      id,
      teams: t.teams,
      flags: [b.teamInfo[t.teams[0]].flag, b.teamInfo[t.teams[1]].flag],
      date: t.date,
      ...TITLES[id],
    };
  });
}

export function listedSummaries(): MatchSummary[] {
  return matchSummaries().filter((m) => m.listed);
}
