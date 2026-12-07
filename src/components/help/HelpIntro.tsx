"use client";

// The top of the help page, in the viewer's language: how to use the app,
// and a way back to the exact moment they left. The method below it stays
// in English and says so.
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { LANGS, type Lang } from "@/lib/content/schema";
import { LANG_TAG, translator } from "@/lib/i18n/strings";

export function HelpIntro() {
  const params = useSearchParams();
  const asked = params.get("lang");
  const lang: Lang = (LANGS as readonly string[]).includes(asked ?? "") ? (asked as Lang) : "en";
  // only ever back to a match page on this site
  const back = params.get("return");
  const backHref = back && back.startsWith("/watch/") && !back.startsWith("//") ? back : null;
  const t = translator(lang);
  return (
    <section lang={LANG_TAG[lang]} aria-labelledby="help-title" className="card-deep mt-8 rounded-[28px] p-6">
      <h2 id="help-title" className="caps font-display text-3xl font-semibold">
        {t("helpTitle")}
      </h2>
      <ol className="mt-3 space-y-2 text-lg leading-snug text-plate">
        {[1, 2, 3, 4].map((n) => (
          <li key={n} className="flex gap-3">
            <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-plate font-display text-lg font-semibold text-hot" aria-hidden>
              {n}
            </span>
            <span>{t(`help${n}`)}</span>
          </li>
        ))}
      </ol>
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        {backHref && (
          <Link href={backHref} className="inline-flex min-h-11 items-center rounded-full bg-plate px-5 font-semibold text-hot hover:brightness-95">
            {t("backToMatch")}
          </Link>
        )}
        {lang !== "en" && <p className="text-sm text-chalk">{t("helpRest")}</p>}
      </div>
    </section>
  );
}
