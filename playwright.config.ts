import { defineConfig, devices } from "playwright/test";

/**
 * 仅用于 `npm run codegen` 或后续补充的 e2e 用例。
 * 日常自动化走 `src/cli.ts` + 各 feature 的 programmatic API。
 */
export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "html",
  use: {
    trace: "on-first-retry",
    ...devices["Desktop Chrome"],
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
