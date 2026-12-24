import type { Browser } from "webdriverio";

/**
 * 商品列表区域常见结构：首行可点卡片 / RecyclerView 子项。
 *
 * 抖音 38.x 搜索结果页结构（resource-id=e-k 的 RecyclerView）：
 *  - 第 1 个子 FrameLayout 是价格汇总/滚动计数行（高度约 165px），需跳过
 *  - 第 2、3 个子 FrameLayout 分别是左列、右列商品卡（高度 ~975px）
 *  - 商品卡本身 clickable=false，但整个 FrameLayout 可以用坐标 tap
 *
 * XPath 优先级：精确 > 通用 RecyclerView > GridView
 */
export const LIST_ROW_FALLBACK_XPATHS: string[] = [
  // 抖音 38.x：e-k RecyclerView 的第 2 个 FrameLayout 子节点（第 1 个是 header）
  '(//androidx.recyclerview.widget.RecyclerView[@resource-id="com.ss.android.ugc.aweme:id/e-k"]/android.widget.FrameLayout)[2]',
  // 兜底：e-k 内任意有 content-desc 的 ViewGroup（商品标题节点）
  '//androidx.recyclerview.widget.RecyclerView[@resource-id="com.ss.android.ugc.aweme:id/e-k"]//android.view.ViewGroup[@focusable="true" and string-length(@content-desc)>8][1]',
  // 通用：RecyclerView 直接可点子项
  '//androidx.recyclerview.widget.RecyclerView/*[@clickable="true"][1]',
  '//android.support.v7.widget.RecyclerView/*[@clickable="true"][1]',
  '//android.widget.RecyclerView/*[@clickable="true" and not(self::android.widget.RecyclerView)][1]',
  '//android.widget.RecyclerView/descendant::*[@clickable="true"][1]',
  '//android.widget.RecyclerView/android.view.ViewGroup[@clickable="true"][1]',
  '//android.widget.RecyclerView/android.widget.FrameLayout[@clickable="true"][1]',
  '//android.widget.GridView/*[@clickable="true"][1]',
];

export async function swipeResultsUp(driver: Browser): Promise<void> {
  // 优先用 W3C pointer action（实测最稳）：从屏幕下方 82% 滑到上方 22%
  try {
    const { width, height } = await driver.getWindowRect();
    const x = Math.round(width / 2);
    await driver
      .action("pointer")
      .move({ x, y: Math.round(height * 0.82) })
      .down()
      .pause(100)
      .move({ x, y: Math.round(height * 0.22), duration: 600 })
      .up()
      .perform();
    return;
  } catch {
    /* fall through */
  }
  try {
    // 兜底：老版 webdriverio 的便捷 swipe（部分环境不存在）
    await (driver as unknown as { swipe: (o: unknown) => Promise<void> }).swipe({
      direction: "up",
      duration: 700,
    });
  } catch {
    /* 忽略 */
  }
}

export async function tryClickListRowFallback(
  driver: Browser,
  log: (t: string) => void,
  xpaths: readonly string[] = LIST_ROW_FALLBACK_XPATHS,
): Promise<boolean> {
  for (const xpath of xpaths) {
    try {
      const chain = driver.$$(xpath);
      const n = await chain.length;
      if (n === 0) continue;
      await chain[0]!.click();
      log(`[mobile] 列表兜底点击: ${xpath}（共 ${n} 个匹配）\n`);
      return true;
    } catch {
      /* try next */
    }
  }
  return false;
}

/** 用于 XPath contains：避免双引号打断属性串 */
export function xpathSafeFragment(s: string): string {
  return s.replace(/"/g, "'");
}
