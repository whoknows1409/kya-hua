"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { markLiveDown, useLiveAvailable } from "@/lib/client/live";
import { postJson } from "@/lib/client/stream";
import { STRUCTURAL, type Moment } from "@/lib/cricket/moments";
import type { Ball } from "@/lib/cricket/types";
import type { MomentCard, Mood, Profile } from "@/lib/content/schema";
import type { Translate } from "@/lib/i18n/strings";
import type { MatchBundle } from "@/lib/match/bundle";

const MOOD_EDGE: Record<Mood, string> = {
  celebrate: "border-marigold",
  hopeful: "border-mint",
  tense: "border-plate",
  worried: "border-warning",
  gutted: "border-warning",
  calm: "border-mint",
};
/** The moments that get the big red card; the rest are dark. */
const HOT = new Set<Moment["kind"]>(["wicket", "six", "big_over", "milestone", "result"]);
const MOOD_TEXT: Record<Mood, string> = {
  celebrate: "text-marigold",
  hopeful: "text-mint",
  tense: "text-plate",
  worried: "text-warning",
  gutted: "text-warning",
  calm: "text-mint",
};

function ballChip(b: Ball): string {
  if (b.wicket) return "W";
  if (b.extraType === "wides") return `${b.runs}wd`;
  if (b.extraType === "noballs") return `${b.runs}nb`;
  if (b.runs === 0) return "•";
  return String(b.runs);
}

function Marker({ mo, bundle, compact = false }: { mo: Moment; bundle: MatchBundle; compact?: boolean }) {
  const b = mo.at >= 0 ? bundle.timeline.balls[mo.at] : undefined;
  if (!b) return null;
  if (mo.kind === "big_over" && mo.span) {
    const balls = bundle.timeline.balls.slice(mo.span[0], mo.span[1] + 1);
    if (compact) {
      return (
        <span aria-hidden className="plate px-2 font-display text-3xl">
          {balls.reduce((sum, x) => sum + x.runs, 0)}
        </span>
      );
    }
    return (
      <span className="flex flex-wrap gap-1" aria-hidden>
        {balls.map((x) => (
          <span key={x.i} className={`plate min-w-7 px-1 text-center font-display text-xl ${x.wicket ? "!text-ink-red" : ""}`}>
            {ballChip(x)}
          </span>
        ))}
      </span>
    );
  }
  const label = { wicket: "W", six: "6", four: "4", milestone: "50", review: "DRS" }[mo.kind as string];
  if (!label) return null;
  return (
    <span aria-hidden className={`plate px-2 font-display text-3xl ${mo.kind === "wicket" ? "!text-ink-red" : ""}`}>
      {label}
    </span>
  );
}

function Terms({ card, hot, lang }: { card: MomentCard; hot: boolean; lang?: string }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!card.terms.length) return null;
  return (
    <div className="mt-3" lang={lang}>
      <div className="flex flex-wrap gap-2">
        {card.terms.map((term, k) => (
          <button
            key={k}
            type="button"
            aria-expanded={open === k}
            onClick={() => setOpen(open === k ? null : k)}
            className={`inline-flex min-h-11 items-center rounded-full border border-dashed px-3 text-base underline decoration-dotted underline-offset-4 ${hot ? "border-white/60 text-white hover:bg-white/10" : "border-dim text-chalk hover:text-plate"}`}
          >
            {term.term}
          </button>
        ))}
      </div>
      {open !== null && <p className={`mt-2 border-l-2 pl-3 text-sm ${hot ? "border-white/60 text-white/90" : "border-dim text-chalk"}`}>{card.terms[open].meaning}</p>}
    </div>
  );
}

function SayLine({ initial, profile, at, t, hot, lang }: { initial: string; profile: Profile; at: number; t: Translate; hot: boolean; lang?: string }) {
  const [lines, setLines] = useState([initial]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const live = useLiveAvailable();
  const more = async () => {
    setBusy(true);
    setError(false);
    try {
      const { line } = await postJson<{ line: string }>("/api/line", { profile, at, used: lines });
      setLines((l) => [...l, line]);
    } catch {
      setError(true);
      markLiveDown();
    } finally {
      setBusy(false);
    }
  };
  return (
    <figure className="mt-3">
      <figcaption className={`text-sm font-semibold ${hot ? "text-white/90" : "text-dim"}`}>{t("sayThis")}</figcaption>
      <blockquote lang={lines.length === 1 ? lang : undefined} className={`relative mt-1 rounded-2xl rounded-bl-sm px-3 py-2 text-lg leading-snug text-plate ${hot ? "bg-pitch/35" : "bg-board-2"}`}>
        “{lines.at(-1)}”
      </blockquote>
      {live && (
        <button type="button" onClick={more} disabled={busy} className={`-ml-1 inline-flex min-h-11 items-center px-1 text-base underline underline-offset-4 disabled:opacity-50 ${hot ? "text-white" : "text-chalk hover:text-plate"}`}>
          {busy ? t("aiBusy") : t("anotherLine")}
        </button>
      )}
      {error && <p className={`text-sm ${hot ? "text-white" : "text-warning"}`}>{t("lineError")}</p>}
    </figure>
  );
}

export function FeedItem(props: {
  mo: Moment;
  card: MomentCard;
  bundle: MatchBundle;
  profile: Profile;
  t: Translate;
  latest: boolean;
  /** Older cards fold to a headline; the newest is always open. */
  expanded: boolean;
  onToggle: () => void;
  /** Set when this card is the English fallback inside another language. */
  contentLang?: string;
}) {
  const { mo, card, bundle, profile, t, expanded } = props;
  const cl = props.contentLang;
  const view = card.sides[profile.side];
  const b = mo.at >= 0 ? bundle.timeline.balls[mo.at] : undefined;

  if (STRUCTURAL.has(mo.kind) && mo.kind !== "result") {
    return (
      <motion.li layout initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="list-none px-4 pb-3">
        <div className="flex items-center gap-3">
          <span className="h-px flex-1 bg-white/10" />
          <span lang={cl} className="glass rounded-full px-4 pb-0.5 pt-1 text-center font-display text-xl leading-tight text-plate">{card.headline}</span>
          <span className="h-px flex-1 bg-white/10" />
        </div>
        {props.latest && <p lang={cl} className="mt-1 line-clamp-2 text-center text-sm text-dim">{card.why || card.what}</p>}
      </motion.li>
    );
  }

  const isResult = mo.kind === "result";
  const open = expanded || isResult;
  const hot = open && HOT.has(mo.kind);
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: -16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 380, damping: 32 }}
      className="list-none px-3 pb-3"
    >
      {open ? (
        <article className={`overflow-hidden rounded-[28px] p-5 ${hot ? "card-score" : props.latest ? "bg-board shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]" : "bg-board/60"}`}>
          <header className={mo.kind === "big_over" ? "space-y-2" : "flex items-start justify-between gap-3"}>
            {props.latest || isResult ? (
              <h2 lang={cl} className={`font-display font-semibold leading-[0.95] ${hot ? "caps" : ""} ${isResult ? "text-[44px]" : hot ? "text-[30px] sm:text-[36px]" : "text-[28px] sm:text-[32px]"} text-plate`}>{card.headline}</h2>
            ) : (
              <h2>
                <button type="button" onClick={props.onToggle} aria-expanded="true" lang={cl} className={`text-left font-display font-semibold leading-[0.95] text-plate ${hot ? "caps text-[30px] sm:text-[36px]" : "text-[28px] sm:text-[32px]"}`}>
                  {card.headline}
                </button>
              </h2>
            )}
            <Marker mo={mo} bundle={bundle} />
          </header>
          {b && <p className={`mt-1 text-sm ${hot ? "text-white" : "text-dim"}`}>{t("overN", { n: b.over + 1 })}</p>}
          <p lang={cl} className="mt-2 text-[17px] leading-snug text-plate">{card.what}</p>
          <p lang={cl} className={`mt-1.5 text-base leading-snug ${hot ? "text-white/90" : "text-chalk"}`}>{card.why}</p>
          {/* the mood colours sit on a dark inset, so they read on the red cards too */}
          <p lang={cl} className={`mt-3 rounded-2xl border-l-4 px-3 py-2 font-semibold ${hot ? "bg-pitch/45" : "bg-pitch/50"} ${MOOD_EDGE[view.mood]} ${MOOD_TEXT[view.mood]}`}>{view.feel}</p>
          <SayLine initial={view.say} profile={profile} at={mo.at} t={t} hot={hot} lang={cl} />
          <Terms card={card} hot={hot} lang={cl} />
        </article>
      ) : (
        <h2>
          <button type="button" onClick={props.onToggle} aria-expanded="false" className="flex w-full items-center gap-3 rounded-2xl bg-board/60 px-4 py-3 text-left hover:bg-board">
            <span className="min-w-0 flex-1">
              <span lang={cl} className="block font-display text-2xl leading-tight text-plate">{card.headline}</span>
              <span className="mt-0.5 block truncate text-sm text-chalk">
                {b ? `${t("overN", { n: b.over + 1 })}: ` : ""}
                <span lang={cl}>{card.what}</span>
              </span>
            </span>
            <span className="shrink-0 scale-75">
              <Marker mo={mo} bundle={bundle} compact />
            </span>
          </button>
        </h2>
      )}
    </motion.li>
  );
}
