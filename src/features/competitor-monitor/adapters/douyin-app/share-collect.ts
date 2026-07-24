/**
 * Douyin share-link collect: fixture path (default for CI) + live Appium path.
 * Never persists full clipboard text or raw 302 Location.
 */
import { remote, type Browser } from "webdriverio";
import {
  mobileAppiumHostname,
  mobileAppiumPath,
  mobileAppiumPort,
  mobileDeviceUdid,
} from "../../../../mobile/config.js";
import type { ShareCopyMethod } from "../../domain/index.js";
import {
  buildShareIdentityResult,
  decodeClipboardPayload,
  extractShortUrlFromClipboard,
  fetchFirstHopLocation,
  type ShareIdentityResult,
} from "./identity.js";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export type CollectShareLinkInput = {
  candidateId: string;
  /** Expected title fragment to reject stale clipboard */
  expectedTitle?: string;
  signal?: AbortSignal;
  /** Called with redacted fragments only (never full clipboard / Location) */
  onPartial?: (frag: {
    type: "clipboard_fragment" | "redirect" | "page_fragment";
    raw: string;
  }) => void | Promise<void>;
  mode?: "fixture" | "live";
};

function resolveMode(explicit?: "fixture" | "live"): "fixture" | "live" {
  if (explicit) return explicit;
  const env = (process.env.COMPETITOR_MONITOR_DOUYIN_MODE ?? "").trim().toLowerCase();
  if (env === "live") return "live";
  if (env === "fixture" || process.env.COMPETITOR_MONITOR_DOUYIN_FIXTURE === "1") {
    return "fixture";
  }
  // Live only when explicitly requested via env; otherwise fixture keeps CI/offline safe.
  return "fixture";
}

/** Deterministic fixture share identity for Gate A / offline refresh. */
export function collectShareLinkFixture(
  input: CollectShareLinkInput,
): ShareIdentityResult {
  const code = `Fx${input.candidateId.replace(/\D/g, "").slice(-6) || "000000"}`.slice(0, 12);
  const shareUrl = `https://v.douyin.com/${code}/`;
  // Synthetic Location with two matching whitelist keys — never logged as raw in callers.
  const location = `https://www.douyin.com/product/${input.candidateId}?id=${input.candidateId}&product_id=${input.candidateId}`;
  return buildShareIdentityResult({
    shareUrlRaw: shareUrl,
    location,
    copyMethod: "fixture",
    capturedAt: new Date().toISOString(),
  });
}

async function readClipboardText(driver: Browser): Promise<string> {
  try {
    const raw = await driver.getClipboard();
    return decodeClipboardPayload(raw);
  } catch {
    return "";
  }
}

async function clickAtRatio(driver: Browser, xRatio: number, yRatio: number): Promise<void> {
  const { width, height } = await driver.getWindowRect();
  await driver.execute("mobile: clickGesture", {
    x: Math.round(width * xRatio),
    y: Math.round(height * yRatio),
  });
}

async function clickFirstDisplayed(driver: Browser, selectors: string[]): Promise<boolean> {
  for (const selector of selectors) {
    try {
      const element = await driver.$(selector);
      if (await element.isDisplayed()) {
        await element.click();
        return true;
      }
    } catch {
      /* try next */
    }
  }
  return false;
}

async function waitForSource(
  driver: Browser,
  pattern: RegExp,
  message: string,
  timeoutMs = 8_000,
): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (driver.sessionId == null) throw new Error("appium_session_closed");
    const source = await driver.getPageSource();
    if (pattern.test(source)) return source;
    await sleep(300);
  }
  throw new Error(message);
}

async function openShareSheet(driver: Browser): Promise<void> {
  const activityBefore = await driver.getCurrentActivity();
  const sourceBefore = await driver.getPageSource();
  await clickAtRatio(driver, 0.926, 0.078);
  await sleep(600);
  const activityAfter = await driver.getCurrentActivity();
  const sourceAfter = await driver.getPageSource();
  if (activityAfter !== activityBefore || sourceAfter === sourceBefore) {
    throw new Error("more_tools_panel_not_observed");
  }
  const clicked = await clickFirstDisplayed(driver, [
    'android=new UiSelector().text("分享")',
    'android=new UiSelector().description("分享")',
  ]);
  if (!clicked) await clickAtRatio(driver, 0.103, 0.788);
  await waitForSource(driver, /复制链接/, "share_panel_missing_copy_link", 4_000);
}

/**
 * Live collect: phone must already be on the product detail page.
 * Emits only redacted partials (share code / status) — never full clipboard or Location.
 */
export async function collectShareLinkLive(
  input: CollectShareLinkInput,
): Promise<ShareIdentityResult> {
  if (input.signal?.aborted) throw new Error("aborted");

  const udid = mobileDeviceUdid();
  const driver = await remote({
    hostname: mobileAppiumHostname(),
    port: mobileAppiumPort(),
    path: mobileAppiumPath(),
    logLevel: "warn",
    connectionRetryTimeout: 120_000,
    capabilities: {
      platformName: "Android",
      "appium:automationName": "UiAutomator2",
      "appium:deviceName": "Android",
      "appium:noReset": true,
      "appium:dontStopAppOnReset": true,
      "appium:newCommandTimeout": 300,
      "appium:disableWindowAnimation": true,
      ...(udid ? { "appium:udid": udid } : {}),
    },
  });

  try {
    if (input.signal?.aborted) throw new Error("aborted");

    let source = await driver.getPageSource();
    if (!/购物车|加入购物车|立即购买|去购买/.test(source)) {
      throw new Error("not_on_verified_product_detail");
    }

    const clipboardBefore = await readClipboardText(driver);

    try {
      await openShareSheet(driver);
    } catch (firstError) {
      const blockedSource = await driver.getPageSource();
      const hasSkuOverlay =
        /(请选择|选择).*规格/.test(blockedSource) && /(确定|完成)/.test(blockedSource);
      if (!hasSkuOverlay) throw firstError;
      await driver.back();
      await sleep(500);
      source = await driver.getPageSource();
      if (!/购物车|立即购买|去购买/.test(source)) {
        throw new Error("lost_detail_after_sku_dismiss");
      }
      await openShareSheet(driver);
    }

    let copyMethod: ShareCopyMethod = "native_node";
    let clicked = await clickFirstDisplayed(driver, [
      'android=new UiSelector().text("复制链接")',
      'android=new UiSelector().description("复制链接")',
      'android=new UiSelector().textContains("复制链接")',
    ]);
    if (!clicked) {
      copyMethod = "validated_ratio_coordinate";
      await clickAtRatio(driver, 0.102, 0.914);
    }

    await sleep(600);
    const clipboardAfter = await readClipboardText(driver);
    if (!clipboardAfter || clipboardAfter === clipboardBefore) {
      throw new Error("clipboard_not_updated");
    }
    if (
      input.expectedTitle &&
      !clipboardAfter.includes(input.expectedTitle.slice(0, 8))
    ) {
      throw new Error("clipboard_title_mismatch");
    }

    const shareUrlRaw = extractShortUrlFromClipboard(clipboardAfter);
    // Redacted partial only — share code, not full clipboard
    const codeGuess = shareUrlRaw.match(/v\.douyin\.com\/([^/]+)/i)?.[1] ?? "unknown";
    await input.onPartial?.({
      type: "clipboard_fragment",
      raw: `shareCode=${codeGuess}`,
    });

    const location = await fetchFirstHopLocation(shareUrlRaw, input.signal);
    await input.onPartial?.({
      type: "redirect",
      raw: location ? `status=redirect_ok` : `status=redirect_missing`,
    });

    return buildShareIdentityResult({
      shareUrlRaw,
      location,
      copyMethod,
      capturedAt: new Date().toISOString(),
    });
  } finally {
    await driver.deleteSession().catch(() => {});
  }
}

export async function collectShareLink(
  input: CollectShareLinkInput,
): Promise<ShareIdentityResult> {
  const mode = resolveMode(input.mode);
  if (mode === "fixture") return collectShareLinkFixture(input);
  return collectShareLinkLive(input);
}
