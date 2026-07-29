import type { Browser } from "webdriverio";
import { mobileDouyinPackage } from "../../../../mobile/config.js";

export function parsePackageFromPageSource(xml: string): string | null {
  const match = xml.match(/\bpackage="([^"]+)"/);
  return match?.[1] ?? null;
}

export async function assertStillInDouyinApp(
  driver: Browser,
  step: string,
): Promise<{ activity: string; packageName: string | null }> {
  const activity = await driver.getCurrentActivity().catch(() => "");
  const xml = await driver.getPageSource().catch(() => "");
  const packageName = parsePackageFromPageSource(xml);
  const expected = mobileDouyinPackage();
  if (packageName && packageName !== expected) {
    throw new Error(`left_douyin_app:${step}:pkg=${packageName}:activity=${activity || "unknown"}`);
  }
  return { activity, packageName };
}
