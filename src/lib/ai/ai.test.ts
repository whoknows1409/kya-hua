import { describe, expect, it } from "vitest";
import final from "@/data/matches/1415755.json";
import indpak from "@/data/matches/1415719.json";
import type { MatchBundle } from "@/lib/match/bundle";
import { digitIssues, genderIssues, languageIssues, spoilerHits, unknownNumbers } from "./checks";
import { oversText } from "@/lib/cricket/engine";
import { ballName, momentFacts, preMatchFacts, rangeFacts, stateFacts } from "./facts";

const bundles = [final, indpak] as unknown as MatchBundle[];

describe("facts never leak the future", () => {
  it.each(bundles.map((b) => [b.timeline.matchId, b] as const))("match %s", (_id, m) => {
    const t = m.timeline;
    const lastBall = t.balls.at(-1)!;
    const result = `${t.result.winner} won by ${t.result.margin}`;
    for (const mo of m.moments) {
      const json = JSON.stringify(momentFacts(m, mo));
      if (mo.kind === "result") {
        expect(json).toContain(result);
        continue;
      }
      expect(json).not.toContain(result);
      expect(json).not.toContain("Player of the match");
      // the final score of the chase is never visible before the end
      if (mo.at < lastBall.i) expect(json).not.toContain(`${t.innings[1].team} ${lastBall.score}/${lastBall.wickets}`);
      // the facts describe exactly the state after this ball, and the last
      // ball they list is this one
      if (mo.at >= 0) {
        const b = t.balls[mo.at];
        const facts = momentFacts(m, mo) as { scoreboard: { score: string }; lastBalls: string[] };
        const team = b.inning === 1 ? t.teams[0] : t.teams[1];
        expect(facts.scoreboard.score.startsWith(`${team} ${b.score}/${b.wickets} after ${oversText(b.legalBalls)} overs`)).toBe(true);
        expect(facts.lastBalls.at(-1)).toContain(`${team} innings, ${ballName(b.label)}: `);
        expect(facts.lastBalls.length).toBeLessThanOrEqual(12);
      }
    }
    expect(JSON.stringify(preMatchFacts(m))).not.toContain(result);
    expect(JSON.stringify(stateFacts(m, -1))).not.toContain(result);
    expect(JSON.stringify(rangeFacts(m, 10, 40))).not.toContain(result);
  });
});

describe("checks", () => {
  const facts = { score: "South Africa 147/4 after 15 overs", need: "30 runs from 30 balls", win: "India 11%" };

  it("flags invented numbers but allows small counts and known ones", () => {
    expect(unknownNumbers("South Africa need 30 from 30, India down to 11%", facts)).toEqual([]);
    expect(unknownNumbers("Klaasen has 7 sixes and 52 runs", facts)).toEqual([52]);
    expect(unknownNumbers("दक्षिण अफ्रीका को ३० रन चाहिए", facts)).toEqual([]);
    expect(unknownNumbers("only 2 fielders outside the 30-yard circle", { score: "45/3" })).toEqual([]);
  });

  it("spots spoilers in each language", () => {
    expect(spoilerHits("India won the final by 7 runs", "en")).not.toEqual([]);
    expect(spoilerHits("India won the toss", "en")).toEqual([]);
    expect(spoilerHits("Their last trophy was the 2013 Champions Trophy", "en")).toEqual([]);
    expect(spoilerHits("India jeet gaya bhai", "hinglish")).not.toEqual([]);
    expect(spoilerHits("Final jeet liya India ne", "hinglish")).not.toEqual([]);
    expect(spoilerHits("India ne toss jeet liya", "hinglish")).toEqual([]);
    expect(spoilerHits("Semi-final jeet liya tha", "hinglish")).toEqual([]);
    expect(spoilerHits("भारत जीत गया", "hi")).not.toEqual([]);
    expect(spoilerHits("भारत ने फ़ाइनल जीत लिया", "hi")).not.toEqual([]);
    expect(spoilerHits("भारत ने टॉस जीत लिया", "hi")).toEqual([]);
    expect(spoilerHits("भारताने सामना जिंकला", "mr")).not.toEqual([]);
    expect(spoilerHits("भारत जिंकला", "mr")).not.toEqual([]);
    expect(spoilerHits("भारताने टॉस जिंकला", "mr")).toEqual([]);
    expect(spoilerHits("दक्षिण आफ्रिकेने सगळे 8 सामने जिंकले", "mr")).toEqual([]);
  });

  it("asks for digits 0-9 in every language", () => {
    expect(digitIssues("5 बॉलमध्ये 16 रन")).toEqual([]);
    expect(digitIssues("५ बॉलमध्ये १६ रन")).not.toEqual([]);
  });

  it("flags wording that assumes the reader's gender", () => {
    expect(genderIssues("तू कहाँ था?", "hi")).not.toEqual([]);
    expect(genderIssues("मैं तो डर गया", "hi")).not.toEqual([]);
    expect(genderIssues("डर लग रहा है, पर भरोसा रखो", "hi")).toEqual([]);
    expect(genderIssues("Main toh dar gayi yaar", "hinglish")).not.toEqual([]);
    expect(genderIssues("Tu dekh raha hai?", "hinglish")).not.toEqual([]);
    expect(genderIssues("Dar lag raha hai, par tum dekhte raho", "hinglish")).toEqual([]);
    expect(genderIssues("तू कुठं गेला होतास?", "mr")).not.toEqual([]);
    expect(genderIssues("तुम्ही कुठं होता? आता नीट बघा", "mr")).toEqual([]);
  });

  it("checks language and script", () => {
    expect(languageIssues("Bhai ye wicket bahut bada hai", "hinglish")).toEqual([]);
    expect(languageIssues("This wicket is huge", "hinglish")).not.toEqual([]);
    expect(languageIssues("यह विकेट बहुत बड़ा है", "hi")).toEqual([]);
    expect(languageIssues("ही विकेट खूप मोठी आहे आणि आता दबाव आहे", "mr")).toEqual([]);
    expect(languageIssues("यह विकेट बहुत बड़ा है और अब दबाव में है", "mr")).not.toEqual([]);
    expect(languageIssues("यह विकेट बहुत बड़ा है", "en")).not.toEqual([]);
  });
});
