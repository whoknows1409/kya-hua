import { describe, expect, it } from "vitest";
import { parseResume } from "./session";

describe("saved replay recovery", () => {
  const saved = { profile: { matchId: "1415755", side: "A", lang: "hi", level: "new" }, at: 223, seenAt: 219, speed: "quick" };
  it("restores a validated profile and exact progress", () => {
    expect(parseResume(JSON.stringify(saved))).toEqual(saved);
  });
  it("ignores malformed or outdated browser storage", () => {
    for (const raw of [null, "not json", "{}", JSON.stringify({ ...saved, at: 999 }), JSON.stringify({ ...saved, profile: { ...saved.profile, lang: "xx" } })]) expect(parseResume(raw)).toBeNull();
  });
});
