import { defineConfig, devices } from "@playwright/test";

// End-to-end smoke test against a production build: npm run test:e2e
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  use: { baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3200", ...devices["Pixel 7"] },
  webServer: process.env.PLAYWRIGHT_BASE_URL ? undefined : {
    command: "npm run build && npx next start -p 3200",
    url: "http://localhost:3200",
    timeout: 240_000,
    reuseExistingServer: !process.env.CI,
  },
});
