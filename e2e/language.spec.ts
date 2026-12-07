import { expect, test } from "@playwright/test";

// A11: when a language's cards are missing, say so in that language before any
// English text, and tag the English text as English.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("kyahua:guide-seen", "1"));
  await page.route("**/api/**", (route) => route.abort());
});

test("missing Marathi cards: a Marathi notice comes first, and the English fallback is tagged", async ({ page }) => {
  await page.route("**/cards/**", (route) => route.fulfill({ status: 404, body: "" }));
  await page.goto("/watch/1415755?side=A&lang=mr&level=new");
  const notice = page.getByRole("status").filter({ hasText: "सध्या इंग्रजीत दाखवत आहोत" });
  await expect(notice).toBeVisible();
  const hook = page.getByRole("heading", { level: 1 });
  await expect(hook).toHaveAttribute("lang", "en-IN");
  // the notice sits above the English briefing
  expect((await notice.boundingBox())!.y).toBeLessThan((await hook.boundingBox())!.y);
  // the app's own labels stay Marathi
  await expect(page.getByRole("button", { name: "सुरुवातीपासून पाहा" })).toBeVisible();

  await page.goto("/watch/1415755?side=A&lang=mr&level=new&t=100");
  const card = page.locator("main article").first();
  await expect(card.locator("h2")).toHaveAttribute("lang", "en-IN");
  await expect(card.getByText("हे बोला")).toBeVisible();
});

test("setup is tagged with the chosen language after the first screen", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "हिंदी" }).click();
  await expect(page.locator('[lang="hi-IN"]').getByRole("heading", { level: 1 })).toBeVisible();
});
