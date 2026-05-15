import type { Browser } from "webdriverio";

/** 商品列表区域常见结构：首行可点卡片 / RecyclerView 子项 */
export const LIST_ROW_FALLBACK_XPATHS: string[] = [
  '//androidx.recyclerview.widget.RecyclerView/*[@clickable="true"][1]',
  '//android.support.v7.widget.RecyclerView/*[@clickable="true"][1]',
  '//android.widget.RecyclerView/*[@clickable="true" and not(self::android.widget.RecyclerView)][1]',
  '//android.widget.RecyclerView/descendant::*[@clickable="true"][1]',
  '//android.widget.RecyclerView/android.view.ViewGroup[@clickable="true"][1]',
  '//android.widget.RecyclerView/android.widget.FrameLayout[@clickable="true"][1]',
  '//android.widget.GridView/*[@clickable="true"][1]',
];

export async function swipeResultsUp(driver: Browser): Promise<void> {
  try {
    await driver.swipe({ direction: "up", duration: 700 });
  } catch {
    /* 部分环境无 swipe 或失败时忽略 */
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
