import { expect, test } from "@playwright/test";

// A07: at full time the result comes first, terms are offered (not claimed as learned) and open.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("kyahua:guide-seen", "1"));
  await page.route("**/api/**", (route) => route.fulfill({ status: 503, contentType: "application/json", body: '{"error":"test"}' }));
});

for (const [name, width, height] of [["small mobile", 360, 800], ["laptop", 1280, 720]] as const) {
  test(`full time leads with the result on ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/watch/1415755?side=B&lang=en&level=new&t=250");
    const result = page.locator("#result-heading");
    await expect(result).toHaveText(/India win by 7 runs/);
    await expect(result).toBeInViewport();
    await expect(page.getByText(/you learned/i)).toHaveCount(0);
    // the result is told once, in the recap, not again in the score area above it
    await expect(page.getByText("India win by 7 runs")).toHaveCount(1);
    await expect(page.getByRole("heading", { name: "Terms from this match" })).toBeVisible();
  });
}

test("a term from the match opens its meaning", async ({ page }) => {
  await page.goto("/watch/1415755?side=A&lang=en&level=new&t=250");
  // the innermost section that holds the terms heading (the recap section also contains it)
  const terms = page.locator("section").filter({ has: page.getByRole("heading", { name: "Terms from this match" }) }).last();
  const chip = terms.getByRole("button").first();
  await chip.click();
  await expect(chip).toHaveAttribute("aria-expanded", "true");
  await expect(terms.locator("p")).not.toHaveText("");
});
