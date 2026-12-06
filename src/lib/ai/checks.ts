// Deterministic checks on AI-written text, run before anything is saved.
// They catch the failures that matter most in a live companion: invented
// numbers, spoilers, and the wrong language. An LLM judge runs after these
// for subtler problems (see scripts/generate-cards.ts).
import type { Briefing, Lang, MomentCard } from "@/lib/content/schema";

const DEVANAGARI_DIGITS = "०१२३४५६७८९";

function normaliseDigits(s: string): string {
  return s.replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)));
}

/** All numbers in a text, as numbers ("8.50" and "8.5" are the same). */
export function numbersIn(s: string): number[] {
  return (normaliseDigits(s).match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
}

/** Numbers every cricket fan knows: the 22-yard pitch, the 30-yard circle, fifties and hundreds. */
const CRICKET_CONSTANTS = [22, 30, 50, 100];

/** Numbers the text uses that the facts don't contain. Small counts (0-20) are always allowed. */
export function unknownNumbers(text: string, facts: unknown): number[] {
  const allowed = new Set([...numbersIn(JSON.stringify(facts)), ...CRICKET_CONSTANTS]);
  return [...new Set(numbersIn(text))].filter((n) => !(Number.isInteger(n) && n <= 20) && !allowed.has(n));
}

// Phrases that would give away the result. They target "won the match /
// final / World Cup" and "<team> won", not any form of "win": "won the toss"
// and "won all 8 of their matches" are fine. The LLM judge is the main
// spoiler check; these are a cheap backstop for cards.
const TEAMS_HI = "(भारत|इंडिया|दक्षिण अफ़्रीका|दक्षिण अफ्रीका|साउथ अफ्रीका|पाकिस्तान)";
const TEAMS_MR = "(भारत|दक्षिण आफ्रिका|साऊथ आफ्रिका|पाकिस्तान)";
const SPOILERS: Record<Lang, RegExp[]> = {
  en: [/\bwon the (match|final|title|trophy|world cup|game)\b/i, /\bchampions?\b(?! trophy)/i, /\bwent on to\b/i, /\beventually\b/i, /\bwould (go on|prove|turn out)\b/i, /\bin hindsight\b/i],
  hinglish: [
    /\b(match|(?<!semi[- ]?)final|world cup|trophy|title)\s+(\w+\s+)?jeet\s+(gaya|gayi|gaye|liya|li)\b/i,
    /\b(india|south africa|pakistan)\s+(ne\s+)?(?!toss)(\w+\s+)?jeet\s+(gaya|gayi|gaye|liya|li)\b/i,
    /\bchampion ban (gaya|gaye|gayi)\b/i,
    /\bbaad mein pata chala\b/i,
  ],
  hi: [
    /(मैच|मुकाबला|(?<!सेमी)फ़ाइनल|(?<!सेमी)फाइनल|वर्ल्ड कप|विश्व कप|ट्रॉफी|ख़िताब|खिताब)\s+(\S+\s+)?जीत (गया|गई|गए|लिया|ली)/,
    new RegExp(`${TEAMS_HI}\\s+(ने\\s+)?(?!टॉस)(\\S+\\s+)?जीत (गया|गई|गए|लिया|ली)`),
    /चैंपियन बन (गया|गई|गए)/,
    /विश्व विजेता बन/,
    /आगे चलकर/,
  ],
  mr: [
    /(सामना|मॅच|(?<!सेमी)फायनल|अंतिम सामना|वर्ल्ड कप|विश्वचषक|ट्रॉफी|विजेतेपद)\s+(\S+\s+)?जिंक(ला|ली|ले|लं)/,
    new RegExp(`${TEAMS_MR}\\S*\\s+(?!टॉस)(\\S+\\s+)?जिंक(ला|ली|ले|लं)`),
    /विश्वविजेते? ठर(ला|ली|ले)/,
    /पुढे जाऊन/,
  ],
};

export function spoilerHits(text: string, lang: Lang): string[] {
  const patterns = [...SPOILERS[lang], ...(lang === "en" ? [] : SPOILERS.en)];
  return patterns.flatMap((re) => text.match(re)?.[0] ?? []);
}

const HINDI_MARKERS = /(^|\s)(है|हैं|था|थी|नहीं|अब|में|का|की|के)(?=\s|[,.!?।]|$)/g;
const MARATHI_MARKERS = /(^|\s)(आहे|आहेत|नाही|आता|झाला|झाली|झाले|मध्ये|आणि|पण|होता|होती)(?=\s|[,.!?।]|$)/g;
const HINGLISH_MARKERS = /\b(hai|hain|ka|ki|ke|ko|ne|toh|ab|bhai|yaar|nahi|kya|abhi|bas|aur|pe|se|mein|tha|gaya)\b/i;

export function languageIssues(text: string, lang: Lang): string[] {
  const letters = text.replace(/[^\p{L}]/gu, "");
  if (!letters.length) return ["empty text"];
  const deva = (text.match(/[ऀ-ॿ]/g) ?? []).length / letters.length;
  const issues: string[] = [];
  if ((lang === "hi" || lang === "mr") && deva < 0.6) issues.push(`expected Devanagari script, got ${Math.round(deva * 100)}%`);
  if ((lang === "en" || lang === "hinglish") && deva > 0.02) issues.push("expected Roman script only, found Devanagari");
  if (lang === "hinglish" && !HINGLISH_MARKERS.test(text)) issues.push("doesn't read as Hinglish (no Hindi words in Roman script)");
  if (lang === "mr") {
    const hi = text.match(HINDI_MARKERS)?.length ?? 0;
    const mr = text.match(MARATHI_MARKERS)?.length ?? 0;
    if (hi >= 2 && hi > mr) issues.push("reads as Hindi, not Marathi");
  }
  if (lang === "hi") {
    const hi = text.match(HINDI_MARKERS)?.length ?? 0;
    const mr = text.match(MARATHI_MARKERS)?.length ?? 0;
    if (mr >= 2 && mr > hi) issues.push("reads as Marathi, not Hindi");
  }
  return issues;
}

/**
 * Wording that assumes the reader's gender, or is too familiar ("tu").
 * Catches the obvious cases; the LLM judge looks for subtler ones.
 */
export function genderIssues(text: string, lang: Lang): string[] {
  const issues: string[] = [];
  if ((lang === "hi" || lang === "mr") && /(^|\s)तू(?=\s|[,.!?।]|$)/.test(text)) issues.push("addresses the reader as 'तू'");
  if (lang === "hinglish" && /\btu\b/i.test(text)) issues.push("addresses the reader as 'tu'");
  if (lang === "hi" && /(^|\s)मैं\s[^।!?\n]{0,30}?(गया|गई|गयी|रहा|रही|था|थी)(?=\s|[,.!?।]|$)/.test(text)) issues.push("a first-person line shows gender (मैं ... गया/गई)");
  if (lang === "hinglish" && /\b(main|mai)\b[^.!?\n]{0,30}?\b(gaya|gayi|gyi|raha|rahi|tha|thi)\b/i.test(text)) issues.push("a first-person line shows gender (main ... gaya/gayi)");
  return issues;
}

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

export function cardText(c: MomentCard): string {
  return [c.headline, c.what, c.why, c.sides.A.feel, c.sides.A.say, c.sides.B.feel, c.sides.B.say, ...c.terms.flatMap((t) => [t.term, t.meaning])].join("\n");
}

/** The card as the judge reads it: every part labelled, each side's lines under its team. */
export function labelledCard(c: MomentCard, teams: [string, string]): string {
  return [
    `Headline: ${c.headline}`,
    `What happened: ${c.what}`,
    `Why it matters: ${c.why}`,
    ...(["A", "B"] as const).map((side, k) => `For fans of ${teams[k]} (mood: ${c.sides[side].mood})\n  How to feel: ${c.sides[side].feel}\n  Line to say out loud: ${c.sides[side].say}`),
    ...c.terms.map((t) => `Cricket word explained: ${t.term} = ${t.meaning}`),
  ].join("\n");
}

/** The briefing as the judge reads it, labelled the same way. */
export function labelledBriefing(b: Briefing, teams: [string, string]): string {
  return [
    `Hook: ${b.hook}`,
    `What's at stake: ${b.stakes}`,
    `Why support ${teams[0]}: ${b.teamPitch.A}`,
    `Why support ${teams[1]}: ${b.teamPitch.B}`,
    `How the match works: ${b.howToWatch}`,
    ...b.cast.map((c) => `Player to watch (${c.player}): ${c.tagline}. ${c.story} Watch for: ${c.watchFor}`),
  ].join("\n");
}

export function briefingText(b: Briefing): string {
  return [b.hook, b.stakes, b.teamPitch.A, b.teamPitch.B, b.howToWatch, ...b.cast.flatMap((c) => [c.tagline, c.story, c.watchFor])].join("\n");
}

export interface CheckResult {
  ok: boolean;
  issues: string[];
}

/** The prompts ask for digits 0-9 in every language, so scores read the same everywhere. */
export function digitIssues(text: string): string[] {
  return /[०-९]/.test(text) ? ["uses Devanagari digits: write numbers with 0-9"] : [];
}

export function checkCard(c: MomentCard, facts: unknown, lang: Lang, isResult: boolean): CheckResult {
  const text = cardText(c);
  const issues: string[] = [...digitIssues(text)];
  const unknown = unknownNumbers(text, facts);
  if (unknown.length) issues.push(`uses numbers that are not in the facts: ${unknown.join(", ")}`);
  if (!isResult) {
    const hits = spoilerHits(text, lang);
    if (hits.length) issues.push(`may reveal what happens later: "${hits.join('", "')}"`);
  }
  issues.push(...languageIssues(text, lang), ...genderIssues(text, lang));
  if (words(c.headline) > 10) issues.push("headline is longer than 8 words");
  for (const side of ["A", "B"] as const) if (words(c.sides[side].say) > 18) issues.push(`sides.${side}.say is longer than 15 words`);
  return { ok: issues.length === 0, issues };
}

export function checkBriefing(b: Briefing, facts: unknown, lang: Lang, squadIds: Set<string>): CheckResult {
  const text = briefingText(b);
  const issues: string[] = [...digitIssues(text)];
  const unknown = unknownNumbers(text, facts);
  if (unknown.length) issues.push(`uses numbers that are not in the facts: ${unknown.join(", ")}`);
  // no phrase-based spoiler check here: the briefing's background is full of
  // past wins ("won all 8 matches"), which look like spoilers to a regex. The
  // briefing only ever sees pre-match facts, and the judge checks it.
  issues.push(...languageIssues(text, lang), ...genderIssues(text, lang));
  for (const c of b.cast) if (!squadIds.has(c.player)) issues.push(`cast player "${c.player}" is not a squad id`);
  if (new Set(b.cast.map((c) => c.player)).size !== b.cast.length) issues.push("the same player appears twice in the cast");
  return { ok: issues.length === 0, issues };
}
