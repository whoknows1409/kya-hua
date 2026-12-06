"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { markLiveDown, useLiveAvailable } from "@/lib/client/live";
import { postJson, streamText } from "@/lib/client/stream";
import { STRUCTURAL, type Moment } from "@/lib/cricket/moments";
import type { Ball } from "@/lib/cricket/types";
import type { MomentCard, Mood, Profile } from "@/lib/content/schema";
import { INTEREST_NAMES, type Translate } from "@/lib/i18n/strings";
import type { MatchBundle } from "@/lib/match/bundle";

const MOOD_BAR: Record<Mood, string> = {
  celebrate: "bg-marigold",
  hopeful: "bg-mint",
  tense: "bg-plate",
  worried: "bg-vermilion",
  gutted: "bg-vermilion",
  calm: "bg-mint",
};
const MOOD_TEXT: Record<Mood, string> = {
  celebrate: "text-marigold",
  hopeful: "text-mint",
  tense: "text-plate",
  worried: "text-vermilion",
  gutted: "text-vermilion",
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
          <span key={x.i} className={`plate min-w-7 px-1 text-center font-display text-xl ${x.wicket ? "!text-vermilion" : ""}`}>
            {ballChip(x)}
          </span>
        ))}
      </span>
    );
  }
  const label = { wicket: "W", six: "6", four: "4", milestone: "50", review: "DRS" }[mo.kind as string];
  if (!label) return null;
  return (
    <span aria-hidden className={`plate px-2 font-display text-3xl ${mo.kind === "wicket" ? "!text-vermilion" : ""}`}>
      {label}
    </span>
  );
}

function Terms({ card }: { card: MomentCard }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!card.terms.length) return null;
  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        {card.terms.map((term, k) => (
          <button
            key={k}
            type="button"
            aria-expanded={open === k}
            onClick={() => setOpen(open === k ? null : k)}
            className="inline-flex min-h-11 items-center rounded-sm border border-dashed border-dim px-3 text-base text-chalk underline decoration-dotted underline-offset-4 hover:text-plate"
          >
            {term.term}
          </button>
        ))}
      </div>
      {open !== null && <p className="mt-2 border-l-2 border-dim pl-3 text-sm text-chalk">{card.terms[open].meaning}</p>}
    </div>
  );
}

function SayLine({ initial, profile, at, t }: { initial: string; profile: Profile; at: number; t: Translate }) {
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
      <figcaption className="text-sm font-semibold text-dim">{t("sayThis")}</figcaption>
      <blockquote className="relative mt-1 rounded-2xl rounded-bl-sm bg-board-2 px-3 py-2 text-lg leading-snug text-plate">
        “{lines.at(-1)}”
      </blockquote>
      {live && (
        <button type="button" onClick={more} disabled={busy} className="-ml-1 inline-flex min-h-11 items-center px-1 text-base text-chalk underline underline-offset-4 hover:text-plate disabled:opacity-50">
          {busy ? t("aiBusy") : t("anotherLine")}
        </button>
      )}
      {error && <p className="text-sm text-vermilion">{t("lineError")}</p>}
    </figure>
  );
}

function Analogy({ profile, mo, t }: { profile: Profile; mo: Moment; t: Translate }) {
  const [text, setText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const live = useLiveAvailable();
  if (!profile.interest || (!live && text === null)) return null;
  const run = async () => {
    setBusy(true);
    setText("");
    try {
      await streamText("/api/analogy", { profile, momentId: mo.id }, setText);
    } catch {
      setText(t("lineError"));
      markLiveDown();
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-3">
      {text === null ? (
        <button type="button" onClick={run} className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-base text-chalk hover:bg-board-2 hover:text-plate">
          {t("explainWith", { interest: INTEREST_NAMES[profile.lang][profile.interest] })}
        </button>
      ) : (
        <p className="border-l-2 border-marigold pl-3 text-base text-plate">{text || (busy ? t("analogyLoading") : "")}</p>
      )}
    </div>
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
}) {
  const { mo, card, bundle, profile, t, expanded } = props;
  const view = card.sides[profile.side];
  const b = mo.at >= 0 ? bundle.timeline.balls[mo.at] : undefined;

  if (STRUCTURAL.has(mo.kind) && mo.kind !== "result") {
    return (
      <motion.li layout initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="list-none px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="h-px flex-1 bg-line" />
          <span className="font-display text-xl text-chalk">{card.headline}</span>
          <span className="h-px flex-1 bg-line" />
        </div>
        {props.latest && <p className="mt-1 line-clamp-2 text-center text-sm text-dim">{card.why || card.what}</p>}
      </motion.li>
    );
  }

  const isResult = mo.kind === "result";
  const open = expanded || isResult;
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: -16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 380, damping: 32 }}
      className={`relative list-none overflow-hidden border-b border-line ${isResult ? "bg-board-2" : props.latest ? "bg-board" : "bg-board/40"}`}
    >
      <span className={`absolute inset-y-0 left-0 w-1.5 ${MOOD_BAR[view.mood]}`} aria-hidden />
      {open ? (
        <article className="py-4 pl-6 pr-4">
          <header className={mo.kind === "big_over" ? "space-y-2" : "flex items-start justify-between gap-3"}>
            {props.latest || isResult ? (
              <h3 className={`font-display ${isResult ? "text-[44px]" : "text-[32px]"} text-plate`}>{card.headline}</h3>
            ) : (
              <h3>
                <button type="button" onClick={props.onToggle} aria-expanded="true" className="text-left font-display text-[32px] text-plate">
                  {card.headline}
                </button>
              </h3>
            )}
            <Marker mo={mo} bundle={bundle} />
          </header>
          {b && <p className="mt-0.5 text-sm text-dim">{t("overN", { n: b.over + 1 })}</p>}
          <p className="mt-2 text-[17px] leading-snug text-plate">{card.what}</p>
          <p className="mt-1.5 text-base leading-snug text-chalk">{card.why}</p>
          <p className={`mt-2 font-semibold ${MOOD_TEXT[view.mood]}`}>{view.feel}</p>
          <SayLine initial={view.say} profile={profile} at={mo.at} t={t} />
          <Terms card={card} />
          <Analogy profile={profile} mo={mo} t={t} />
        </article>
      ) : (
        <h3>
          <button type="button" onClick={props.onToggle} aria-expanded="false" className="flex w-full items-center gap-3 py-3 pl-6 pr-4 text-left hover:bg-board/60">
            <span className="min-w-0 flex-1">
              <span className="block font-display text-2xl leading-tight text-plate">{card.headline}</span>
              <span className="mt-0.5 block truncate text-sm text-chalk">
                {b ? `${t("overN", { n: b.over + 1 })}: ` : ""}
                {card.what}
              </span>
            </span>
            <span className="shrink-0 scale-75">
              <Marker mo={mo} bundle={bundle} compact />
            </span>
          </button>
        </h3>
      )}
    </motion.li>
  );
}
