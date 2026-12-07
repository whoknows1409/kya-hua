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

test("help keeps the viewer's language and leads back to the same moment", async ({ page }) => {
  const back = "/watch/1415755?side=A&lang=hi&level=new&t=120";
  await page.goto(`/how-it-works?lang=hi&return=${encodeURIComponent(back)}`);
  const help = page.locator('section[lang="hi-IN"]');
  await expect(help.getByRole("heading", { name: "Kya Hua? कैसे इस्तेमाल करें" })).toBeVisible();
  await expect(help.getByRole("link", { name: "मैच पर वापस जाएँ" })).toHaveAttribute("href", back);
  // a return link to another site is ignored
  await page.goto(`/how-it-works?lang=en&return=${encodeURIComponent("https://example.com/")}`);
  await expect(page.getByRole("heading", { name: "Using Kya Hua?" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Back to/ })).toHaveCount(0);
});
