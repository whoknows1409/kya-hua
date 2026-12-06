// Answers for "Ask" when live AI is unavailable, built only from text the AI
// already wrote and checked (cards and briefing), so it is always in the
// viewer's language and never invents anything.
import type { Briefing, MomentCard, Side } from "./schema";

export interface OfflineContext {
  /** Cards shown so far, newest first. */
  latest: MomentCard[];
  briefing: Briefing | null;
  /** Player ids batting or bowling right now. */
  involved: string[];
  nameOf: (id: string) => string;
  side: Side;
  /** The suggested questions, as shown on screen in this language. */
  suggestions: { tense: string; watch: string; score: string };
  /** One line saying live answers are resting, in this language. */
  note: string;
  /** Fresh deterministic state at the question's ball, never a card's old numbers. */
  current: string;
  previousLabel: string;
}

export function offlineAnswer(question: string, ctx: OfflineContext): string {
  const q = question.trim().toLowerCase();
  const now = ctx.latest[0];

  // a cricket word the cards have already explained
  for (const card of ctx.latest) {
    for (const term of card.terms) {
      if (term.term.length >= 2 && q.includes(term.term.toLowerCase())) return term.meaning;
    }
  }
  if (!now) return `${ctx.note} ${ctx.current}`;

  if (question === ctx.suggestions.tense || question === ctx.suggestions.score) {
    return ctx.current;
  }
  if (question === ctx.suggestions.watch) {
    const cast = ctx.briefing?.cast.filter((c) => ctx.involved.includes(c.player)) ?? [];
    if (cast.length) return cast.map((c) => `${ctx.nameOf(c.player)}: ${c.watchFor}`).join(" ");
    return ctx.current;
  }
  return `${ctx.current}\n\n${ctx.previousLabel}: ${now.headline}. ${now.what}`;
}
