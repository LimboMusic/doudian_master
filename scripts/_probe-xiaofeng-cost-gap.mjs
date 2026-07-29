import path from "node:path";
import { launchXiaofengBrowser, navigateToXiaofengViaDoudian } from "../dist/features/competitor-monitor/adapters/xiaofeng/capability.js";

const session = await launchXiaofengBrowser();
const routed = await navigateToXiaofengViaDoudian(session);
const page = routed.page;
if (!routed.bound) {
  console.log(JSON.stringify({ status: "unavailable", url: page.url(), reason: "xiaofeng_route_not_bound" }));
  await new Promise(() => {});
}
await page.waitForLoadState("networkidle", { timeout: 30_000 }).catch(() => {});
let air = page.frames().find((frame) => frame.url().includes("air.1688.com"));
for (let i = 0; !air && i < 15; i += 1) {
  await page.waitForTimeout(2_000);
  air = page.frames().find((frame) => frame.url().includes("air.1688.com"));
}
if (!air) {
  console.log(JSON.stringify({ status: "unavailable", url: page.url(), reason: "air_frame_missing" }));
  await new Promise(() => {});
}

const title = "ZEIO/择偶记NILA妮拉猫玩偶公仔玩偶毛绒玩具娃娃生日情人节礼物";
const input = air.locator("input[placeholder='请输入关键词']").first();
await input.fill(title.slice(0, 80));
const button = air.getByRole("button", { name: "搜索", exact: true }).first();
if (await button.isVisible({ timeout: 2_000 }).catch(() => false)) await button.click().catch(() => input.press("Enter"));
else await input.press("Enter");
await page.waitForTimeout(5_000);

const rows = await air.locator("a").evaluateAll((anchors) =>
  anchors.map((a) => ({
    href: a.href || "",
    text: (a.textContent || "").replace(/\s+/g, " ").trim(),
    parent: (a.parentElement?.textContent || "").replace(/\s+/g, " ").trim(),
  })).filter((row) => /^https?:\/\/detail\.1688\.com\/offer\/\d+\.html(?:\?|$)/i.test(row.href)).slice(0, 8),
);
const screenshot = path.join(process.cwd(), ".data", "xiaofeng-cost-gap-2026-07-27.png");
await page.screenshot({ path: screenshot, fullPage: false });
console.log(JSON.stringify({ status: "ready_keep_open", url: page.url(), frameUrl: air.url(), screenshot, rows }, null, 2));
await new Promise(() => {});
