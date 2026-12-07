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

// Shown in the picker as "coming soon", so the list reads like a real
// product. They have no replay data: only the final can be opened.
const COMING_SOON: Omit<MatchSummary, "listed">[] = [
  {
    id: "soon-ind-eng-2024",
    teams: ["India", "England"],
    flags: ["🇮🇳", "🏴󠁧󠁢󠁥󠁮󠁧󠁿"],
    date: "2024-06-27",
    title: { en: "T20 World Cup 2024 semi-final", hi: "T20 वर्ल्ड कप 2024 सेमीफ़ाइनल", mr: "T20 वर्ल्ड कप 2024 सेमीफायनल", hinglish: "T20 World Cup 2024 semi-final" },
    place: { en: "Guyana, 27 June 2024", hi: "गयाना, 27 जून 2024", mr: "गयाना, 27 जून 2024", hinglish: "Guyana, 27 June 2024" },
  },
  {
    id: "soon-ind-aus-2024",
    teams: ["India", "Australia"],
    flags: ["🇮🇳", "🇦🇺"],
    date: "2024-06-24",
    title: { en: "T20 World Cup 2024, Super 8", hi: "T20 वर्ल्ड कप 2024, सुपर 8", mr: "T20 वर्ल्ड कप 2024, सुपर 8", hinglish: "T20 World Cup 2024, Super 8" },
    place: { en: "St Lucia, 24 June 2024", hi: "सेंट लूसिया, 24 जून 2024", mr: "सेंट लुसिया, 24 जून 2024", hinglish: "St Lucia, 24 June 2024" },
  },
  {
    id: "soon-ind-pak-2022",
    teams: ["India", "Pakistan"],
    flags: ["🇮🇳", "🇵🇰"],
    date: "2022-10-23",
    title: { en: "T20 World Cup 2022", hi: "T20 वर्ल्ड कप 2022", mr: "T20 वर्ल्ड कप 2022", hinglish: "T20 World Cup 2022" },
    place: { en: "Melbourne, 23 October 2022", hi: "मेलबर्न, 23 अक्टूबर 2022", mr: "मेलबर्न, 23 ऑक्टोबर 2022", hinglish: "Melbourne, 23 October 2022" },
  },
];

/** Matches the picker shows but can't open yet: unlisted replays first, then the rest, newest first. */
export function comingSoonSummaries(): MatchSummary[] {
  const unlisted = matchSummaries().filter((m) => !m.listed);
  const rest = COMING_SOON.map((m) => ({ ...m, listed: false }));
  return [...unlisted, ...rest].sort((a, b) => b.date.localeCompare(a.date));
}
