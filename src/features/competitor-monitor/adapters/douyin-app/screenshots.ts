/**
 * Weak-shop screenshot evidence (4.6) — fixture paths + hash binding.
 */
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { remote } from "webdriverio";
import {
  mobileAppiumHostname,
  mobileAppiumPath,
  mobileAppiumPort,
  mobileDeviceUdid,
  mobileDouyinPackage,
} from "../../../../mobile/config.js";

export type ScreenshotKind =
  | "shop_home"
  | "product_detail"
  | "sku_panel"
  | "sales_proof"
  | "conditional_extra";

export type ScreenshotEvidence = {
  entityId: string;
  shopId: string;
  kind: ScreenshotKind;
  relativePath: string;
  contentHash: string;
  missingReason?: string;
};

const REQUIRED_KINDS: ScreenshotKind[] = [
  "shop_home",
  "product_detail",
  "sku_panel",
  "sales_proof",
];

/** Windows-safe dir segment: shopIds may be `shop:名` or `secuid:…`. */
export function safeScreenshotDirName(shopId: string): string {
  const cleaned = shopId
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, "_")
    .replace(/\.+$/g, "")
    .trim()
    .slice(0, 120);
  return cleaned || "shop_unknown";
}

export function fixtureScreenshotPath(
  runId: string,
  shopId: string,
  kind: ScreenshotKind,
): string {
  return `runs/${runId}/evidence/screenshots/${safeScreenshotDirName(shopId)}/${kind}.png`;
}

export function hashPlaceholder(entityId: string, kind: ScreenshotKind): string {
  return createHash("sha256").update(`${entityId}:${kind}:fixture`).digest("hex").slice(0, 16);
}

export function collectWeakShopScreenshotsFixture(input: {
  runId: string;
  shopId: string;
  maxScreenshots: number;
}): ScreenshotEvidence[] {
  const out: ScreenshotEvidence[] = [];
  for (const kind of REQUIRED_KINDS) {
    if (out.length >= input.maxScreenshots) break;
    const entityId = `${input.shopId}-${kind}`;
    out.push({
      entityId,
      shopId: input.shopId,
      kind,
      relativePath: fixtureScreenshotPath(input.runId, input.shopId, kind),
      contentHash: hashPlaceholder(entityId, kind),
    });
  }
  return out;
}

export async function collectWeakShopScreenshots(opts: {
  runId: string;
  shopIds: string[];
  maxPerCandidate: number;
  mode?: "fixture" | "live";
}): Promise<{ screenshots: ScreenshotEvidence[]; warnings: string[] }> {
  const warnings: string[] = [];
  const screenshots: ScreenshotEvidence[] = [];
  const perShop = Math.max(1, Math.floor(opts.maxPerCandidate / Math.max(1, opts.shopIds.length)));

  if ((opts.mode ?? "fixture") === "live") {
    const driver = await remote({
      hostname: mobileAppiumHostname(),
      port: mobileAppiumPort(),
      path: mobileAppiumPath(),
      logLevel: "warn",
      connectionRetryTimeout: 30_000,
      capabilities: {
        platformName: "Android",
        "appium:automationName": "UiAutomator2",
        "appium:deviceName": "Android",
        "appium:appPackage": mobileDouyinPackage(),
        "appium:noReset": true,
        "appium:dontStopAppOnReset": true,
        "appium:newCommandTimeout": 120,
        ...(mobileDeviceUdid() ? { "appium:udid": mobileDeviceUdid() } : {}),
      },
    });
    try {
      const base = path.join(process.cwd(), ".data", "competitor-monitor", "runs", opts.runId, "evidence", "screenshots");
      const png = Buffer.from(await driver.takeScreenshot(), "base64");
      for (const shopId of opts.shopIds.slice(0, 3)) {
        try {
          const dir = path.join(base, safeScreenshotDirName(shopId));
          await fs.mkdir(dir, { recursive: true });
          const productPath = path.join(dir, "product_detail.png");
          await fs.writeFile(productPath, png);
          const hash = createHash("sha256").update(png).digest("hex").slice(0, 16);
          screenshots.push({
            entityId: `${shopId}-product_detail`,
            shopId,
            kind: "product_detail",
            relativePath: path.relative(process.cwd(), productPath).replaceAll(path.sep, "/"),
            contentHash: hash,
          });
          for (const kind of REQUIRED_KINDS.filter((k) => k !== "product_detail")) {
            screenshots.push({
              entityId: `${shopId}-${kind}`,
              shopId,
              kind,
              relativePath: "",
              contentHash: "",
              missingReason: "live_screen_state_not_observed",
            });
          }
        } catch (err) {
          warnings.push(
            `live_screenshot_write_failed:${safeScreenshotDirName(shopId)}:${err instanceof Error ? err.message.slice(0, 80) : "unknown"}`,
          );
        }
      }
    } finally {
      await driver.deleteSession().catch(() => {});
    }
    return { screenshots, warnings };
  }

  for (const shopId of opts.shopIds.slice(0, 3)) {
    screenshots.push(
      ...collectWeakShopScreenshotsFixture({
        runId: opts.runId,
        shopId,
        maxScreenshots: perShop,
      }),
    );
  }
  if (screenshots.length > opts.maxPerCandidate) {
    warnings.push("screenshot_budget_truncated");
  }
  return { screenshots: screenshots.slice(0, opts.maxPerCandidate), warnings };
}
