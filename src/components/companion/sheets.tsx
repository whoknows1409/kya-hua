"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import QRCode from "qrcode";
import { useEffect, useMemo, useRef, useState } from "react";
import { markLiveDown } from "@/lib/client/live";
import { streamText } from "@/lib/client/stream";
import type { Chapter, Moment } from "@/lib/cricket/moments";
import type { MomentCard, Profile } from "@/lib/content/schema";
import { watchUrl } from "@/lib/content/profile";
import type { Translate } from "@/lib/i18n/strings";
import { Icon } from "./parts";

// ------------------------------------------------------------------ sheet
export function Sheet({ open, onClose, title, children, t }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; t: Translate }) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    panel.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <div className="absolute inset-0 z-30 flex flex-col justify-end">
          <motion.div className="absolute inset-0 bg-black/55" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            ref={panel}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 420, damping: 40 }}
            className="relative flex max-h-[85%] flex-col rounded-t-2xl border-t border-line bg-pitch outline-none"
          >
            <div className="flex items-center justify-between px-5 pb-2 pt-4">
              <h2 className="font-display text-3xl">{title}</h2>
              <button type="button" onClick={onClose} className="rounded-full px-3 py-1 text-chalk hover:bg-board hover:text-plate">
                {t("close")}
              </button>
            </div>
            <div className="scroll-quiet overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

// ---------------------------------------------------------------- catch-up
export function Catchup(props: {
  profile: Profile;
  from: number;
  to: number;
  missed: { mo: Moment; card: MomentCard }[];
  t: Translate;
}) {
  const { profile, from, to, missed, t } = props;
  const [text, setText] = useState("");
  const [state, setState] = useState<"busy" | "done" | "offline">("busy");
  const nothing = to <= from;

  useEffect(() => {
    if (nothing) return;
    const ctrl = new AbortController();
    streamText("/api/catchup", { profile, from, to }, setText, ctrl.signal)
      .then(() => setState("done"))
      .catch(() => {
        if (ctrl.signal.aborted) return;
        setState("offline");
        markLiveDown();
      });
    return () => ctrl.abort();
  }, [profile, from, to, nothing]);

  if (nothing || (state === "offline" && !missed.length)) return <p className="py-4 text-xl">{t("nothingMissed")}</p>;
  // Without live AI the catch-up is told by the pre-written AI cards of the
  // biggest moments, in the viewer's language: no error message needed.
  const offline = state === "offline";
  return (
    <div className="pb-2">
      {!offline && (
        <p className="min-h-16 text-xl leading-snug text-plate" aria-live="polite">
          {text || <span className="text-dim">{t("aiBusy")}</span>}
        </p>
      )}
      {missed.length > 0 && (
        <ol className={offline ? "" : "mt-5 border-t border-line"}>
          {missed.map(({ mo, card }) => (
            <li key={mo.id} className="border-b border-line py-2.5">
              <p className="font-display text-2xl">{card.headline}</p>
              <p className="text-sm text-chalk">{card.what}</p>
              {offline && <p className="mt-1 text-sm text-plate">{card.why}</p>}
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
}

export function Ask({ profile, at, t, offline }: { profile: Profile; at: number; t: Translate; offline: (question: string) => string }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  // block body on purpose: browsers now return a Promise from scrollIntoView,
  // and React would treat a returned value as the effect's clean-up function
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [turns]);

  const ask = async (q: string) => {
    const question = q.trim().slice(0, 300);
    if (!question || busy) return;
    setInput("");
    setBusy(true);
    const history = turns.slice(-3).map(({ q: hq, a }) => ({ q: hq, a }));
    setTurns((ts) => [...ts, { q: question, a: "" }]);
    const update = (patch: Partial<Turn>) => setTurns((ts) => ts.map((x, k) => (k === ts.length - 1 ? { ...x, ...patch } : x)));
    try {
      await streamText("/api/ask", { profile, at, question, history }, (a) => update({ a }));
    } catch {
      update({ a: offline(question), failed: true });
      markLiveDown();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      {turns.length === 0 && (
        <div className="flex flex-col items-start gap-2 pb-2">
          {["q1", "q2", "q3"].map((k) => (
            <button key={k} type="button" onClick={() => ask(t(k))} className="rounded-full border border-line px-4 py-2 text-left text-plate hover:bg-board">
              {t(k)}
            </button>
          ))}
        </div>
      )}
      <ol className="space-y-4">
        {turns.map((turn, k) => (
          <li key={k}>
            <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-board-2 px-3 py-2 text-plate">{turn.q}</p>
            <p className={`mt-2 max-w-[95%] text-lg leading-snug ${turn.failed ? "text-chalk" : "text-plate"}`} aria-live="polite">
              {turn.a || <span className="text-dim">{t("aiBusy")}</span>}
            </p>
          </li>
        ))}
      </ol>
      <div ref={end} />
      <form
        className="sticky bottom-0 mt-4 flex gap-2 bg-pitch py-2"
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
          className="min-w-0 flex-1 rounded-full border border-line bg-board px-4 py-3 text-plate placeholder:text-dim focus:border-marigold focus:outline-none"
        />
        <button type="submit" disabled={busy || !input.trim()} aria-label={t("send")} className="grid size-12 place-items-center rounded-full bg-marigold text-pitch disabled:opacity-40">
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
    QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: "#0f2a20", light: "#efe6cf" } }).then(setQr);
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
        <button type="button" onClick={copy} className="flex-1 rounded-full border border-line px-4 py-3 text-plate hover:bg-board">
          {copied ? t("copied") : t("copyLink")}
        </button>
        {typeof navigator !== "undefined" && "share" in navigator && (
          <button type="button" onClick={native} className="flex-1 rounded-full bg-marigold px-4 py-3 font-semibold text-pitch">
            {t("share")}
          </button>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- chapters
export function Chapters({ chapters, current, onJump, t, balls }: { chapters: Chapter[]; current: number; onJump: (at: number) => void; t: Translate; balls: { over: number; inning: number }[] }) {
  return (
    <ol className="border-t border-line pb-2">
      {chapters.map((c) => (
        <li key={c.id}>
          <button type="button" onClick={() => onJump(c.at)} className="flex w-full items-baseline justify-between border-b border-line py-3 text-left hover:bg-board">
            <span className={`font-display text-3xl ${c.at === current ? "text-marigold" : "text-plate"}`}>{t(`ch_${c.id}`)}</span>
            {c.at >= 0 && balls[c.at + 1] && <span className="text-sm text-dim">{t("overN", { n: balls[c.at + 1].over + 1 })}</span>}
          </button>
        </li>
      ))}
    </ol>
  );
}

// -------------------------------------------------------------------- menu
export function Menu({ t, onShare }: { t: Translate; onShare: () => void }) {
  const item = "block w-full border-b border-line py-3 text-left text-xl text-plate hover:bg-board";
  return (
    <div className="border-t border-line pb-2">
      <button type="button" onClick={onShare} className={item}>
        {t("share")}
      </button>
      <Link href="/" className={item}>
        {t("newSetup")}
      </Link>
      <Link href="/how-it-works" className={item}>
        {t("howItWorks")}
      </Link>
    </div>
  );
}
