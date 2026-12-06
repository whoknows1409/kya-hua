import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("kyahua:guide-seen", "1"));
  await page.route("**/api/**", (route) => route.abort());
});

test("a beginner understands score and overs without asking AI", async ({ page }) => {
  await page.goto("/watch/1415755?side=A&lang=en&level=new&t=229");
  await expect(page.getByText("South Africa need 24 runs from 20 balls to beat India's 176", { exact: true })).toBeVisible();
  await expect(page.getByText("153 runs, 5 batters out, 5 wickets left", { exact: true })).toBeVisible();
  await expect(page.getByText("You're following India", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.locator("main article h2").first()).toBeVisible();
  await page.getByRole("button", { name: /Understand the score/ }).click();
  const dialog = page.getByRole("dialog", { name: "Understand the score" });
  await expect(dialog).toContainText("16 overs and 4 balls played");
  await expect(dialog).toContainText("One over is six legal balls");
  await expect(dialog).toContainText("153/5");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /Understand the score/ })).toBeFocused();
});

test("probability describes the chosen side and current trend", async ({ page }) => {
  await page.goto("/watch/1415755?side=B&lang=en&level=new&t=229");
  await expect(page.getByText("You're following South Africa", { exact: true })).toBeVisible();
  await expect(page.getByRole("meter", { name: "South Africa's estimated win chance" })).toHaveAttribute("aria-valuenow", "76");
  await page.locator("summary").filter({ hasText: "South Africa's estimated win chance" }).click();
  await expect(page.getByText(/An estimate, not a promise/)).toBeVisible();
  await expect(page.getByRole("img", { name: /South Africa: from 51% before the match to 76% now/ })).toBeVisible();
});

test("basics mode retains the compact score", async ({ page }) => {
  await page.goto("/watch/1415755?side=A&lang=en&level=basics&t=229");
  await expect(page.getByText("153/5", { exact: true })).toBeVisible();
  await expect(page.getByText("16.4 overs", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Understand the score/ })).toHaveCount(0);
});
