// A demo match as the app sees it: the timeline plus everything built
// around it by scripts/build-matches.ts.
import type { Chapter, Moment } from "@/lib/cricket/moments";
import type { Timeline } from "@/lib/cricket/types";

export interface PlayerInfo {
  id: string;
  name: string;
  short: string;
  role: string;
}

export interface PlayerForm {
  matches: number;
  runs: number;
  ballsFaced: number;
  outs: number;
  highScore: number;
  wickets: number;
  ballsBowled: number;
  runsConceded: number;
}

export interface MatchBundle {
  timeline: Timeline;
  moments: Moment[];
  chapters: Chapter[];
  form: {
    event: string;
    season: string;
    before: string;
    teams: Record<string, { played: number; won: number; lost: number; noResult: number; superOvers: number }>;
    players: Record<string, PlayerForm>;
    venueHistory: { date: string; innings: string[]; result: string }[];
  };
  curated: {
    title: string;
    formComplete: boolean;
    facts: string[];
    ballNotes: Record<string, string>;
  };
  squads: Record<string, PlayerInfo[]>;
  teamInfo: Record<string, { short: string; flag: string }>;
}

export interface Names {
  full(id: string): string;
  short(id: string): string;
  role(id: string): string;
  teamOf(id: string): string | undefined;
}

export function namesFor(m: MatchBundle): Names {
  const byId = new Map<string, PlayerInfo & { team: string }>();
  for (const [team, players] of Object.entries(m.squads)) for (const p of players) byId.set(p.id, { ...p, team });
  return {
    full: (id) => byId.get(id)?.name ?? id,
    short: (id) => byId.get(id)?.short ?? id,
    role: (id) => byId.get(id)?.role ?? "",
    teamOf: (id) => byId.get(id)?.team,
  };
}
