"use client";

import { Modal } from "@/components/Modal";
import Link from "next/link";
import QRCode from "qrcode";
import { useEffect, useMemo, useRef, useState } from "react";
import { markLiveDown, retryLive } from "@/lib/client/live";
import { LiveRequestError, streamText } from "@/lib/client/stream";
import type { Chapter, Moment } from "@/lib/cricket/moments";
import type { MomentCard, Profile } from "@/lib/content/schema";
import { watchUrl } from "@/lib/content/profile";
import { LANG_TAG, type Translate } from "@/lib/i18n/strings";
import { Icon } from "./parts";

// ------------------------------------------------------------------ sheet
export function Sheet({ open, onClose, title, children, t, keepMounted = false }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; t: Translate; keepMounted?: boolean }) {
  return (
    <Modal open={open} onClose={onClose} title={title} keepMounted={keepMounted} className="sheet-modal">
            <span className="mx-auto mt-2.5 block h-1 w-10 shrink-0 rounded-full bg-white/25" aria-hidden />
            <div className="flex items-center justify-between px-5 pb-2 pt-2">
              <h2 className="caps font-display text-3xl font-semibold">{title}</h2>
              {/* an icon, not a pill: so it never looks like one of the suggested questions */}
              <button type="button" onClick={onClose} aria-label={t("close")} title={t("close")} className="grid size-11 shrink-0 place-items-center rounded-full bg-pitch text-chalk hover:bg-plate hover:text-hot">
                {Icon.close}
              </button>
            </div>
            <div className="scroll-quiet overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
    </Modal>
  );
}

// ---------------------------------------------------------------- catch-up
export function Catchup(props: {
  profile: Profile;
  from: number;
  to: number;
  missed: { mo: Moment; card: MomentCard }[];
  /** Set when the saved cards are the English fallback. */
  contentLang?: string;
  t: Translate;
  onReady: (to: number) => void;
}) {
  const { profile, from, to, missed, t, onReady } = props;
  const [text, setText] = useState("");
  const [state, setState] = useState<"busy" | "done" | "offline">("busy");
  const nothing = to <= from;

  useEffect(() => {
    if (nothing) return;
    const ctrl = new AbortController();
    streamText("/api/catchup", { profile, from, to }, setText, ctrl.signal)
      .then(() => setState("done"))
      .catch((error) => {
        if (ctrl.signal.aborted) return;
        setState("offline");
        markLiveDown(error);
      });
    return () => ctrl.abort();
  }, [profile, from, to, nothing]);

  useEffect(() => {
    if (nothing || state === "done" || (state === "offline" && missed.length > 0)) onReady(to);
  }, [nothing, state, missed.length, onReady, to]);

  if (nothing || (state === "offline" && !missed.length)) return <p className="py-4 text-xl">{t("nothingMissed")}</p>;
  // Without live AI the catch-up is told by the pre-written AI cards of the
  // biggest moments, in the viewer's language: no error message needed.
  const offline = state === "offline";
  return (
    <div className="pb-2">
      {offline && <p role="status" className="mb-3 text-chalk">{t("savedAnswers")}</p>}
      {!offline && (
        <p className="min-h-16 text-xl leading-snug text-plate" aria-live="polite">
          {text || <span className="text-dim">{t("aiBusy")}</span>}
        </p>
      )}
      {missed.length > 0 && (
        <ol className={offline ? "" : "mt-5 border-t border-white/10"}>
          {missed.map(({ mo, card }) => (
            <li key={mo.id} className="border-b border-white/10 py-2.5">
              <p lang={props.contentLang} className="font-display text-2xl">{card.headline}</p>
              <p lang={props.contentLang} className="text-sm text-chalk">{card.what}</p>
              {offline && <p lang={props.contentLang} className="mt-1 text-sm text-plate">{card.why}</p>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

// --------------------------------------------------------------------- ask
interface Turn {
  q: string;
  a: string;
  failed?: boolean;
  rateLimited?: boolean;
  at: number;
  context: string;
  lang: Profile["lang"];
}

export function Ask({ profile, at, t, offline, active }: { profile: Profile; at: number; t: Translate; offline: (question: string, at: number) => string; active: boolean }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  // block body on purpose: browsers now return a Promise from scrollIntoView,
  // and React would treat a returned value as the effect's clean-up function
  useEffect(() => {
    if (active) end.current?.scrollIntoView({ block: "end" });
  }, [turns, active]);

  const ask = async (q: string) => {
    const question = q.trim().slice(0, 300);
    if (!question || busy) return;
    setInput("");
    setBusy(true);
    const requestAt = at;
    const context = JSON.stringify(profile);
    const history = turns.filter((turn) => turn.at <= requestAt && turn.context === context).slice(-3).map(({ q: hq, a }) => ({ q: hq, a }));
    setTurns((ts) => [...ts, { q: question, a: "", at: requestAt, context, lang: profile.lang }]);
    const update = (patch: Partial<Turn>) => setTurns((ts) => ts.map((x, k) => (k === ts.length - 1 ? { ...x, ...patch } : x)));
    try {
      const ctrl = new AbortController();
      request.current = ctrl;
      await streamText("/api/ask", { profile, at: requestAt, question, history }, (a) => update({ a }), ctrl.signal);
    } catch (error) {
      if (request.current?.signal.aborted) return;
      update({ a: offline(question, requestAt), failed: true, rateLimited: error instanceof LiveRequestError && error.status === 429 });
      markLiveDown(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      {turns.length === 0 && (
        <div className="flex flex-col items-start gap-2 pb-2">
          {["q1", "q2", "q3"].map((k) => (
            <button key={k} type="button" onClick={() => ask(t(k))} className="glass rounded-full px-4 py-2 text-left text-plate hover:bg-white/20">
              {t(k)}
            </button>
          ))}
        </div>
      )}
      <ol className="space-y-4">
        {turns.map((turn, k) => (
          <li key={k} lang={LANG_TAG[turn.lang]}>
            <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-board-2 px-3 py-2 text-plate">{turn.q}</p>
            <p className={`mt-2 max-w-[95%] text-lg leading-snug ${turn.failed ? "text-chalk" : "text-plate"}`} aria-live="polite">
              {turn.a || <span className="text-dim">{t("aiBusy")}</span>}
            </p>
            {turn.failed && <div className="mt-2 border-l-2 border-marigold pl-3 text-sm text-chalk"><p>{t(turn.rateLimited ? "rateLimited" : "savedAnswers")}</p><button type="button" disabled={busy} className="min-h-11 underline underline-offset-4" onClick={() => { retryLive(); ask(turn.q); }}>{t("retryAI")}</button></div>}
          </li>
        ))}
      </ol>
      <div ref={end} />
      <form
        className="sticky bottom-0 mt-4 flex gap-2 bg-board py-2"
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={300}
          placeholder={t("askPlaceholder")}
          aria-label={t("askPlaceholder")}
          className="min-w-0 flex-1 rounded-full border border-white/15 bg-pitch px-4 py-3 text-plate placeholder:text-dim focus:border-plate focus:outline-none"
        />
        <button type="submit" disabled={busy || !input.trim()} aria-label={t("send")} className="grid size-12 place-items-center rounded-full bg-plate text-hot disabled:opacity-40">
          {Icon.send}
        </button>
      </form>
    </div>
  );
}

// ------------------------------------------------------------------- share
export function Share({ profile, at, t }: { profile: Profile; at: number; t: Translate }) {
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  // only ever rendered in the browser, inside an open sheet
  const url = useMemo(() => `${window.location.origin}${watchUrl(profile, at)}`, [profile, at]);
  useEffect(() => {
    QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: "#140708", light: "#fff6f2" } }).then(setQr);
  }, [url]);
  const copy = async () => {
    await navigator.clipboard.writeText(url);
    setCopied(true);
  };
  const native = async () => {
    try {
      await navigator.share({ title: "Kya Hua?", url });
    } catch {}
  };
  return (
    <div className="pb-2">
      <p className="text-chalk">{t("shareHint")}</p>
      {qr && (
        <figure className="mt-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt={t("scanToJoin")} width={220} height={220} className="mx-auto rounded-md" />
          <figcaption className="mt-2 text-center text-sm text-dim">{t("scanToJoin")}</figcaption>
        </figure>
      )}
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={copy} className="glass flex-1 rounded-full px-4 py-3 text-plate hover:bg-white/20">
          {copied ? t("copied") : t("copyLink")}
        </button>
        {typeof navigator !== "undefined" && "share" in navigator && (
          <button type="button" onClick={native} className="flex-1 rounded-full bg-plate px-4 py-3 font-semibold text-hot hover:brightness-95">
            {t("share")}
          </button>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- chapters
/** A chapter's name. With `team`, first-innings chapters say whose innings they are ("India: Last 5 overs"). */
export function chapterLabel(c: Chapter, t: Translate, team?: string): string {
  const label = t(c.id === "last5_first" ? "ch_last5" : `ch_${c.id}`);
  return team && c.inning === 1 && c.id !== "start" ? `${team}: ${label}` : label;
}

/** Jump targets grouped by innings, under headings that name the batting team. */
export function Chapters({ chapters, current, onJump, t, balls, teams }: { chapters: Chapter[]; current: number; onJump: (at: number) => void; t: Translate; balls: { over: number; inning: number }[]; teams: [string, string] }) {
  const groups = ([1, 2] as const).map((inning) => ({ inning, items: chapters.filter((c) => c.inning === inning) })).filter((g) => g.items.length);
  return (
    <div className="pb-2">
      {groups.map((g) => (
        <section key={g.inning} aria-labelledby={`innings-${g.inning}`} className="mt-2 first:mt-0">
          <h3 id={`innings-${g.inning}`} className="pb-1 pt-2 text-sm font-semibold text-chalk">
            {t(g.inning === 1 ? "inningsBatting" : "inningsChasing", { team: teams[g.inning - 1] })}
          </h3>
          <ol className="space-y-2">
            {g.items.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => onJump(c.at)} className="flex w-full items-baseline justify-between rounded-2xl bg-pitch/60 px-4 py-3 text-left hover:bg-board-2">
                  <span className={`font-display text-3xl ${c.at === current ? "text-marigold" : "text-plate"}`}>{chapterLabel(c, t)}</span>
                  {c.at >= 0 && balls[c.at + 1] && <span className="text-sm text-dim">{t("overN", { n: balls[c.at + 1].over + 1 })}</span>}
                </button>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

// -------------------------------------------------------------------- menu
export function Menu({ t, onShare, onPreferences, onGuide, profile, at }: { t: Translate; onShare: () => void; onPreferences: () => void; onGuide?: () => void; profile: Profile; at: number }) {
  const item = "block w-full rounded-2xl px-3 py-3 text-left text-xl text-plate hover:bg-board-2";
  return (
    <div className="pb-2">
      <button type="button" onClick={onShare} className={item}>
        {t("share")}
      </button>
      <button type="button" onClick={onPreferences} className={item}>{t("preferences")}</button>
      {onGuide && (
        <button type="button" onClick={onGuide} className={item}>
          {t("showGuide")}
        </button>
      )}
      <Link href={`/how-it-works?lang=${profile.lang}&return=${encodeURIComponent(watchUrl(profile, at))}`} className={item}>
        {t("howItWorks")}
      </Link>
      <Link href="/" className={item}>
        {t("backToStart")}
      </Link>
    </div>
  );
}
