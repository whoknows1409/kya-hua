import { expect, test } from "@playwright/test";

// The first-time guide has its own test; elsewhere, start as a returning viewer.
test.beforeEach(async ({ page }, info) => {
  // Exercise the same UI without spending live AI quota in regression runs.
  await page.route("**/api/**", (route) => route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "Test fallback" }) }));
  if (!info.title.includes("guide")) await page.addInitScript(() => localStorage.setItem("kyahua:guide-seen", "1"));
});

test("an occasional fan can set up, jump to the drama and catch up", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Pick your language/ })).toBeVisible();
  await page.getByRole("button", { name: "English" }).click();
  await page.getByRole("button", { name: /T20 World Cup 2024 final/ }).click();
  // how much you know sits on the team screen, preselected
  await expect(page.getByRole("radio", { name: /Almost nothing/ })).toBeChecked();
  // choosing a side ends setup and opens the match
  await page.getByRole("button", { name: /India/ }).first().click();

  // briefing, then jump to the last 5 overs
  await expect(page.getByRole("button", { name: "Start watching" })).toBeVisible();
  // exact: the first innings has "India: Last 5 overs" too
  await page.getByRole("button", { name: "Last 5 overs", exact: true }).click();

  // the live screen: score, win chance, feed
  await expect(page.getByRole("meter")).toBeVisible();
  await expect(page.getByText(/South Africa need \d+ runs from \d+ balls/)).toBeVisible();
  await expect(page.locator("main li").first()).toBeVisible();

  // Kya hua? always answers, from the AI or from the feed
  await page.getByRole("button", { name: /Kya hua\?/ }).click();
  const sheet = page.getByRole("dialog", { name: "Since you looked away" });
  await expect(sheet).toBeVisible();
  await expect(sheet.locator("li").first()).toBeVisible();
});

test("the interface speaks Marathi", async ({ page }) => {
  await page.goto("/watch/1415719?side=A&lang=mr&level=new&t=200");
  await expect(page.getByRole("button", { name: /काय झालं\?/ })).toBeVisible();
  await expect(page.getByText(/पाकिस्तानला \d+ चेंडूंमध्ये \d+ रन हवेत/)).toBeVisible();
});

test("a broken link sends people to set up", async ({ page }) => {
  await page.goto("/watch/1415755?lang=xx");
  await expect(page.getByRole("link", { name: "Set up" })).toBeVisible();
});

test("Ask opens, takes a suggested question and never crashes the page", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/watch/1415755?side=A&lang=en&level=new&t=60");
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await page.getByRole("button", { name: "Why is everyone so tense?" }).click();
  const sheet = page.getByRole("dialog", { name: "Ask" });
  // the question shows, then an answer (from the AI, or the offline message without a key)
  await expect(sheet.getByText("Why is everyone so tense?")).toBeVisible();
  await expect(sheet.locator("ol li p").nth(1)).not.toHaveText(/^\s*$/, { timeout: 20_000 });
  expect(errors).toEqual([]);
});

test("the first-time guide walks through three steps once, then never again", async ({ page }) => {
  await page.goto("/watch/1415755?side=A&lang=en&level=new&t=100");
  const guide = page.getByRole("dialog", { name: "Kya Hua?" });
  await expect(guide).toContainText("This card is the match right now");
  await guide.getByRole("button", { name: "Next" }).click();
  await expect(guide).toContainText("Only the big moments show up here");
  await guide.getByRole("button", { name: "Next" }).click();
  await guide.getByRole("button", { name: "Got it" }).click();
  await expect(guide).toHaveCount(0);
  await page.reload();
  await page.waitForTimeout(1500);
  await expect(page.getByRole("dialog", { name: "Kya Hua?" })).toHaveCount(0);
});

test("the guide can be opened again from the menu, and a paused replay stays paused", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("kyahua:guide-seen", "1"));
  await page.goto("/watch/1415755?side=A&lang=en&level=new&t=100");
  const toggle = page.locator("[data-replay-toggle]");
  await expect(toggle).toHaveAttribute("aria-label", "Play");
  await page.getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("button", { name: "Show the guide again" }).click();
  const guide = page.getByRole("dialog", { name: "Kya Hua?" });
  await expect(guide).toContainText("This card is the match right now");
  await guide.getByRole("button", { name: "Skip" }).click();
  await expect(guide).toHaveCount(0);
  await expect(toggle).toHaveAttribute("aria-label", "Play");
});
