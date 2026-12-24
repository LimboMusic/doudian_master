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

/**
 * parse_products 步骤滚动累积的「额外下滑次数」。
 * 抖音结果是双列瀑布流，单屏控件树只含 ~3 张卡，需边滑边累积去重。
 * 默认 6（即首屏 + 6 屏 = 共 7 屏）；设 0 则只解析当前屏。
 */
export function mobileParseScrollPasses(): number {
  const n = Number(process.env.MOBILE_PARSE_SCROLL_PASSES ?? "6");
  if (!Number.isFinite(n)) return 6;
  return Math.min(Math.max(Math.floor(n), 0), 30);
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

/** 每步成功后写入 SSE 的「控件树摘要」最大行数（summarizePageXml） */
export function mobileStepHierarchyLogLines(): number {
  const n = Number(process.env.MOBILE_STEP_HIERARCHY_LOG_LINES ?? "50");
  if (!Number.isFinite(n)) return 50;
  return Math.min(Math.max(Math.floor(n), 10), 200);
}

/**
 * 为 true 时，每步成功后再落盘 `step-<id>-list-region.xml`（与报错用的 error-*-list-region 同源截取逻辑）。
 * 体积可能较大，默认关闭。
 */
export function mobileStepSaveListRegion(): boolean {
  const v = (process.env.MOBILE_STEP_SAVE_LIST_REGION ?? "").trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes";
}
