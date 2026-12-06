import { expect, test } from "@playwright/test";

const watch = "/watch/1415755?side=A&lang=en&level=new&t=223";
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("kyahua:guide-seen", "1"));
  await page.route("**/api/**", (route) => route.fulfill({ status: 503, contentType: "application/json", body: '{"error":"Test fallback"}' }));
});

test("preferences preserve ball, pause state, speed and reload position", async ({ page }) => {
  await page.goto(watch);
  await page.getByRole("button", { name: "Quick", exact: true }).click();
  await page.getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("button", { name: "Preferences", exact: true }).click();
  await page.getByLabel("Pick your language").selectOption("hi");
  // the lists follow the language being picked, before saving
  await expect(page.getByLabel("Who are you with tonight?").locator("option").first()).toHaveText("भारत");
  await page.getByRole("button", { name: "Save preferences", exact: true }).click();
  await expect(page).toHaveURL(/lang=hi.*t=223/);
  await expect(page.getByRole("button", { name: "चलाएँ", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "बहुत तेज़", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "चलाएँ", exact: true })).toBeVisible();
  await expect(page.getByText("15 ओवर और 4 गेंदें पूरी", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "बहुत तेज़", exact: true })).toBeVisible();
  await page.goto("/");
  await page.getByRole("button", { name: "अपना रीप्ले जारी रखें", exact: true }).click();
  await expect(page).toHaveURL(/lang=hi.*t=223/);
  await expect(page.getByText("15 ओवर और 4 गेंदें पूरी", { exact: true })).toBeVisible();
});

test("catch-up snapshots one interval while replay advances", async ({ page }) => {
  const requests: { from: number; to: number }[] = [];
  await page.route("**/api/catchup", async (route) => {
    requests.push(route.request().postDataJSON());
    await route.fulfill({ status: 200, contentType: "text/plain", body: "A stable summary of this interval." });
  });
  await page.goto(watch);
  await page.getByRole("button", { name: "Quick", exact: true }).click();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.getByRole("button", { name: /^Kya hua/ }).click();
  await expect(page.getByRole("dialog")).toContainText("A stable summary");
  await expect.poll(() => new URL(page.url()).searchParams.get("t")).not.toBe(String(requests[0].to));
  expect(requests).toHaveLength(1);
  await expect(page.getByRole("button", { name: "Catch up to now", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("kyahua:resume")!));
  expect(stored.seenAt).toBe(requests[0].to);
});

test("closing an unfinished catch-up does not mark it seen", async ({ page }) => {
  await page.route("**/api/catchup", async (route) => { await new Promise((resolve) => setTimeout(resolve, 1500)); await route.fulfill({ status: 200, body: "Late summary" }).catch(() => {}); });
  await page.goto(watch);
  await page.getByRole("button", { name: /^Kya hua/ }).click();
  await expect(page.getByRole("dialog")).toContainText("Thinking");
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("kyahua:resume")!).seenAt)).toBe(-1);
});

test("Ask keeps history and fallback uses current numbers with a retry", async ({ page }) => {
  await page.goto(watch);
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await page.getByRole("button", { name: "Is this a good score?", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Ask", exact: true });
  await expect(dialog).toContainText("Using saved match explanations.");
  await expect(dialog).toContainText("27 from 26 balls");
  await expect(dialog).toContainText("89%");
  await expect(dialog).not.toContainText("28 balls");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(dialog).toContainText("27 from 26 balls");
  await page.route("**/api/ask", (route) => route.fulfill({ status: 200, contentType: "text/plain", body: "Live answer recovered." }));
  await dialog.getByRole("button", { name: "Try live answers again", exact: true }).click();
  await expect(dialog).toContainText("Live answer recovered.");
});

test("menu contains keyboard focus and restores the trigger", async ({ page }) => {
  await page.goto(watch);
  await page.getByRole("button", { name: "More", exact: true }).click();
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest("dialog[open]"))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "More", exact: true })).toBeFocused();
});

for (const [name, width, height] of [["desktop", 1440, 900], ["laptop", 1280, 720], ["tablet", 768, 1024], ["mobile", 390, 844], ["small-mobile", 360, 800]] as const) {
  test(`replay and preferences fit ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto(watch);
    await expect(page.getByRole("button", { name: "More", exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.getByRole("button", { name: "More", exact: true }).click();
    await page.getByRole("button", { name: "Preferences", exact: true }).click();
    await expect(page.getByRole("button", { name: "Save preferences", exact: true })).toBeInViewport();
    expect(await page.getByRole("dialog").evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
  });
}
