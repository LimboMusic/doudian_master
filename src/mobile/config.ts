/** 勿把密钥写入仓库；仅读取 process.env。 */

export function mobileDouyinPackage(): string {
  return (
    process.env.MOBILE_DOUYIN_APP_PACKAGE ?? "com.ss.android.ugc.aweme"
  ).trim();
}

export function mobileDouyinActivity(): string | undefined {
  const raw = (process.env.MOBILE_DOUYIN_APP_ACTIVITY ?? "").trim();
  return raw || undefined;
}

export function mobileAppiumHostname(): string {
  return (process.env.MOBILE_APPIUM_HOST ?? "127.0.0.1").trim();
}

export function mobileAppiumPort(): number {
  const n = Number(process.env.MOBILE_APPIUM_PORT ?? "4723");
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 4723;
}

export function mobileAppiumPath(): string {
  const p = (process.env.MOBILE_APPIUM_PATH ?? "/").trim();
  if (!p.startsWith("/")) return `/${p}`;
  return p;
}

export function mobileDeviceUdid(): string | undefined {
  const u = (process.env.MOBILE_UDID ?? "").trim();
  return u || undefined;
}

/** 步骤间隙轮询截屏间隔（默认 3s；执行步骤时会暂停截屏） */
export function mobileScreenshotIntervalMs(): number {
  const n = Number(process.env.MOBILE_SCREEN_MS ?? "3000");
  if (!Number.isFinite(n)) return 3000;
  return Math.min(Math.max(Math.floor(n), 500), 15_000);
}

/** UiAutomator2 截屏 JPEG 质量 1–100（需开启 compressScreenshots） */
export function mobileScreenshotQuality(): number {
  const n = Number(process.env.MOBILE_SCREEN_QUALITY ?? "45");
  if (!Number.isFinite(n)) return 45;
  return Math.min(Math.max(Math.floor(n), 20), 90);
}
