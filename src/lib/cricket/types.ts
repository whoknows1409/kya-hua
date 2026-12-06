// ---------------------------------------------------------------- Cricsheet
// Subset of the Cricsheet JSON format (https://cricsheet.org/format/json/)
// that the engine reads.

export interface CsDelivery {
  batter: string;
  bowler: string;
  non_striker: string;
  runs: { batter: number; extras: number; total: number; non_boundary?: boolean };
  extras?: Partial<Record<"wides" | "noballs" | "byes" | "legbyes" | "penalty", number>>;
  wickets?: { player_out: string; kind: string; fielders?: { name?: string; substitute?: boolean }[] }[];
  review?: { by: string; umpire?: string; batter: string; decision: "upheld" | "struck down"; type?: string };
}

export interface CsInnings {
  team: string;
  overs: { over: number; deliveries: CsDelivery[] }[];
  target?: { overs: number; runs: number };
  super_over?: boolean;
}

export interface CsMatch {
  info: {
    dates: string[];
    event?: { name?: string; stage?: string; match_number?: number };
    venue?: string;
    city?: string;
    teams: string[];
    players: Record<string, string[]>;
    toss: { winner: string; decision: "bat" | "field" };
    outcome: { winner?: string; eliminator?: string; by?: { runs?: number; wickets?: number }; result?: string; method?: string };
    player_of_match?: string[];
    overs?: number;
  };
  innings: CsInnings[];
}

// ------------------------------------------------------------------ engine
export type ExtraType = "wides" | "noballs" | "byes" | "legbyes" | "penalty";
export type Phase = "powerplay" | "middle" | "death";

export interface Ball {
  /** Position in the match timeline, starting at 0. */
  i: number;
  inning: 1 | 2;
  /** 0-based over number, as Cricsheet stores it. */
  over: number;
  /** Scoreboard label of this delivery, e.g. "15.3". */
  label: string;
  batter: string;
  bowler: string;
  nonStriker: string;
  runs: number;
  batterRuns: number;
  extras: number;
  extraType?: ExtraType;
  legal: boolean;
  four: boolean;
  six: boolean;
  wicket?: { kind: string; playerOut: string; fielders: string[] };
  review?: { by: string; batter: string; successful: boolean };

  // state after this delivery
  score: number;
  wickets: number;
  legalBalls: number;
  ballsLeft: number;
  target?: number;
  runsNeeded?: number;
  /** The batter who faced this ball, with figures after it. */
  striker: BatterFigures;
  bowlerFig: BowlerFigures;
  partnership: { runs: number; balls: number };
  phase: Phase;
  /** Chance that the team batting first wins, after this ball. */
  wpA: number;
}

export interface BatterFigures {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
}

export interface BowlerFigures {
  name: string;
  balls: number;
  runs: number;
  wickets: number;
}

export interface InningsSummary {
  team: string;
  score: number;
  wickets: number;
  legalBalls: number;
  topBatters: BatterFigures[];
  topBowlers: BowlerFigures[];
}

export interface Timeline {
  matchId: string;
  /** teams[0] batted first. */
  teams: [string, string];
  toss: { winner: string; decision: "bat" | "field" };
  event: string;
  stage: string;
  venue: string;
  city: string;
  date: string;
  /** Expected first-innings total in these conditions. */
  par: number;
  target: number;
  /** Chance that teams[0] wins before a ball is bowled. */
  wpStart: number;
  balls: Ball[];
  innings: [InningsSummary, InningsSummary];
  result: { winner: string; margin: string };
  playerOfMatch: string[];
}
