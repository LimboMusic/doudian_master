import path from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";
import { defineConfig, devices } from "@playwright/test";

const repoRoot = path.dirname(fileURLToPath(import.meta.url));
loadEnv({ path: path.join(repoRoot, ".env") });

const headed =
  process.env.PLAYWRIGHT_HEADED &&
  ["1", "true", "yes", "on"].includes(process.env.PLAYWRIGHT_HEADED.trim().toLowerCase());

export default defineConfig({
  testDir: "tests",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: [["list"]],
  use: {
    ...devices["Desktop Chrome"],
    headless: !headed,
    trace: "on-first-retry",
  },
  timeout: 180_000,
  expect: { timeout: 15_000 },
  metadata: { repoRoot },
});
