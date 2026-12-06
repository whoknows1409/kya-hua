"use client";

import { useId, useState } from "react";
import { LANGS, INTERESTS, type Profile } from "@/lib/content/schema";
import { INTEREST_NAMES, LANGUAGE_NAMES, teamName, type Translate } from "@/lib/i18n/strings";

export function Preferences({ profile, teams, onSave, t }: { profile: Profile; teams: [string, string]; onSave: (profile: Profile) => void; t: Translate }) {
  const [draft, setDraft] = useState(profile);
  const id = useId();
  const field = "mt-1 min-h-12 w-full rounded-md border border-dim bg-board px-3 text-plate";
  return (
    <form className="space-y-5 pb-2" onSubmit={(event) => { event.preventDefault(); onSave(draft); }}>
      <label className="block" htmlFor={`${id}-language`}>{t("pickLanguage")}
        <select id={`${id}-language`} className={field} value={draft.lang} onChange={(e) => setDraft({ ...draft, lang: e.target.value as Profile["lang"] })}>
          {LANGS.map((lang) => <option key={lang} value={lang}>{LANGUAGE_NAMES[lang]}</option>)}
        </select>
      </label>
      <label className="block" htmlFor={`${id}-level`}>{t("levelQ")}
        <select id={`${id}-level`} className={field} value={draft.level} onChange={(e) => setDraft({ ...draft, level: e.target.value as Profile["level"] })}>
          <option value="new">{t("levelNew")}</option><option value="basics">{t("levelBasics")}</option>
        </select>
      </label>
      <label className="block" htmlFor={`${id}-side`}>{t("teamQ")}
        <select id={`${id}-side`} className={field} value={draft.side} onChange={(e) => setDraft({ ...draft, side: e.target.value as Profile["side"] })}>
          {teams.map((team, i) => <option key={team} value={i === 0 ? "A" : "B"}>{teamName(team, profile.lang)}</option>)}
        </select>
      </label>
      <label className="block" htmlFor={`${id}-interest`}>{t("interestQ")}
        <select id={`${id}-interest`} className={field} value={draft.interest ?? ""} onChange={(e) => setDraft({ ...draft, interest: (e.target.value || undefined) as Profile["interest"] })}>
          <option value="">{t("noInterest")}</option>
          {INTERESTS.map((interest) => <option key={interest} value={interest}>{INTEREST_NAMES[profile.lang][interest]}</option>)}
        </select>
      </label>
      <button type="submit" className="min-h-12 w-full rounded-full bg-marigold px-5 font-semibold text-pitch">{t("savePreferences")}</button>
    </form>
  );
}
