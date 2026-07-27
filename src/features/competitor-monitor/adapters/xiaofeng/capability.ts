import fs from "node:fs";

/**
 * Edge persistent browser capability for Xiaofeng/1688 (5.1).
 * Does not close user's system Edge — uses isolated .data/edge-profile by default.
 */
import {
  launchEdgePersistentContext,
  resolveEdgeUserDataDir,
  type LaunchEdgePersistentResult,
} from "../../../../utils/edge-persistent.js";
import {
  navigateViaDouyinServiceMarket,
  openDoudianWorkbenchHomeFirst,
} from "../../../xf-ali-find-low-goods/index.js";
import { appConfig } from "../../../../utils/index.js";

export type XiaofengBrowserSession = LaunchEdgePersistentResult & {
  userDataDir: string;
};

const XF_LOW_GOODS_URL =
  "https://xfdyorder.zzbtool.com/zzb_super_goods_xf/index.html#/home/aliFindLowGoods";

export function resolveXiaofengGoodsUrl(): string {
  return (process.env.XF_SUPER_GOODS_URL ?? XF_LOW_GOODS_URL).trim();
}

/** Launch Edge persistent context — never targets system profile unless explicitly configured. */
export async function launchXiaofengBrowser(): Promise<XiaofengBrowserSession> {
  const { path: userDataDir } = resolveEdgeUserDataDir();
  const launched = await launchEdgePersistentContext();
  await hydrateSessionState(launched.context);
  return { ...launched, userDataDir };
}

/** Apply a Playwright session export before cross-domain navigation so the
 * same context carries Doudian/fuwu/zzbtool cookies and shop binding. */
async function hydrateSessionState(
  context: LaunchEdgePersistentResult["context"],
): Promise<void> {
  const statePath = appConfig.storageStatePath;
  if (!fs.existsSync(statePath)) return;
  try {
    const state = JSON.parse(await fs.promises.readFile(statePath, "utf8")) as {
      cookies?: Array<Record<string, unknown>>;
      origins?: Array<{
        origin?: string;
        localStorage?: Array<{ name: string; value: string }>;
      }>;
    };
    if (Array.isArray(state.cookies) && state.cookies.length > 0) {
      await context.addCookies(state.cookies as unknown as Parameters<typeof context.addCookies>[0]);
    }
    const origins = (state.origins ?? []).filter(
      (entry): entry is {
        origin: string;
        localStorage: Array<{ name: string; value: string }>;
      } => typeof entry.origin === "string" && Array.isArray(entry.localStorage),
    );
    if (origins.length > 0) {
      await context.addInitScript(({ entries }) => {
        const browser = globalThis as unknown as {
          location: { origin: string };
          localStorage: { setItem(name: string, value: string): void };
        };
        const entry = entries.find(
          (candidate: { origin: string }) => candidate.origin === browser.location.origin,
        );
        if (!entry) return;
        for (const item of entry.localStorage) {
          browser.localStorage.setItem(item.name, item.value);
        }
      }, { entries: origins });
    }
  } catch {
    // The collector will report an unavailable source for an invalid export.
  }
}

export async function navigateToXiaofengFindGoods(page: XiaofengBrowserSession["page"]): Promise<void> {
  const target = new URL(resolveXiaofengGoodsUrl());
  try {
    const current = new URL(page.url());
    if (current.hostname === target.hostname && current.search) {
      target.search = current.search;
    }
  } catch {
    // Use the configured target unchanged when the current page is not a URL.
  }
  await page.goto(target.toString(), { waitUntil: "domcontentloaded", timeout: 60_000 });
}

/** Enter Xiaofeng through the bound Doudian shop session. A direct zzbtool
 * navigation is intentionally not used here because it can lose shop binding. */
export async function navigateToXiaofengViaDoudian(
  session: XiaofengBrowserSession,
): Promise<{ bound: boolean; page: XiaofengBrowserSession["page"] }> {
  await openDoudianWorkbenchHomeFirst(session.page, appConfig.baseUrl);
  const routed = await navigateViaDouyinServiceMarket(session.page);
  if (!routed.clickedXiaofeng) return { bound: false, page: routed.page };
  const page = routed.page;
  if (!page.url().includes("xfdyorder.zzbtool.com") || !page.url().includes("aliFindLowGoods")) {
    // The service-market handoff may first land on #/index and asynchronously
    // redirect to the bound low-goods route. Let that handoff settle before
    // navigating; reusing the one-time loginCode too early can invalidate it.
    for (let attempt = 0; attempt < 12; attempt++) {
      if (
        page.url().includes("aliFindLowGoods") ||
        page.frames().some((frame) => frame.url().includes("air.1688.com"))
      ) break;
      await page.waitForTimeout(1_000);
    }
    if (!page.url().includes("aliFindLowGoods")) {
      // Use the explicit low-goods href. The generic selection-center link
      // lands on #/xf_gyl and does not expose the air.1688.com frame.
      const lowGoodsLink = page.locator('a[href*="#/home/aliFindLowGoods"]').first();
      if (await lowGoodsLink.isVisible({ timeout: 3_000 }).catch(() => false)) {
        await lowGoodsLink.click({ timeout: 8_000, force: true }).catch(() => {});
        await page.waitForTimeout(5_000);
      }
    }
    if (!page.url().includes("aliFindLowGoods")) {
      const selectionCenter = page.getByText("选品中心", { exact: true }).first();
      if (await selectionCenter.isVisible({ timeout: 3_000 }).catch(() => false)) {
        await selectionCenter.click({ timeout: 8_000, force: true }).catch(() => {});
        await page.waitForTimeout(5_000);
      }
    }
    if (
      !page.url().includes("aliFindLowGoods") &&
      page.url().includes("xfdyorder.zzbtool.com")
    ) {
      await page.evaluate(() => {
        (globalThis as unknown as { location: { hash: string } }).location.hash =
          "#/home/aliFindLowGoods";
      }).catch(() => {});
      await page.waitForTimeout(8_000);
    }
    if (!page.url().includes("aliFindLowGoods")) {
      await navigateToXiaofengFindGoods(page);
    }
  }
  return { bound: true, page };
}

export { launchEdgePersistentContext, resolveEdgeUserDataDir };
