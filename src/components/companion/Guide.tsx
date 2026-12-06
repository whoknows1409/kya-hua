"use client";

// A one-time, three-step guide for people new to the app. Each step lifts
// one part of the screen above a dimmed backdrop, with a short explanation
// placed right next to it in the page flow (so it never covers the target).
import type { Translate } from "@/lib/i18n/strings";

export const GUIDE_KEY = "kyahua:guide-seen";
export type GuideStep = 1 | 2 | 3;

export function guideSeen(): boolean {
  try {
    return localStorage.getItem(GUIDE_KEY) === "1";
  } catch {
    return true;
  }
}

export function markGuideSeen(): void {
  try {
    localStorage.setItem(GUIDE_KEY, "1");
  } catch {}
}

/** Classes that lift the highlighted part above the backdrop. */
export function lift(active: boolean): string {
  return active ? "relative z-50 rounded-lg bg-pitch ring-2 ring-marigold" : "";
}

export function GuideBackdrop() {
  return <div className="absolute inset-0 z-40 bg-black/70" aria-hidden />;
}

export function GuideCallout({ step, t, onNext, onDone }: { step: GuideStep; t: Translate; onNext: () => void; onDone: () => void }) {
  return (
    <div role="dialog" aria-modal="true" aria-label="Kya Hua?" className="relative z-50 mx-3 my-2 rounded-lg bg-plate px-4 py-3 text-pitch shadow-lg">
      <p className="text-base font-medium leading-snug">{t(`guide${step}`)}</p>
      <div className="mt-3 flex items-center justify-between">
        <span className="text-sm font-semibold text-pitch/60">{step}/3</span>
        <div className="flex gap-2">
          {step < 3 && (
            <button type="button" onClick={onDone} className="min-h-11 rounded-full px-4 text-base text-pitch/70 hover:text-pitch">
              {t("skip")}
            </button>
          )}
          <button type="button" onClick={step < 3 ? onNext : onDone} autoFocus className="min-h-11 rounded-full bg-pitch px-5 text-base font-semibold text-plate">
            {step < 3 ? t("next") : t("guideOk")}
          </button>
        </div>
      </div>
    </div>
  );
}
