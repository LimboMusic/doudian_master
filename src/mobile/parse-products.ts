import type { MobileProductItem } from "./types.js";

/**
 * 从 UiAutomator pageSource 启发式解析（不同版本抖音 XML 会变，仅作 PoC）。
 *
 * 抖音 38.x 商品卡结构特点：
 *  - 价格不在 @text 里，而是通过自定义滚轮控件渲染（content-desc="0\n1\n...\n9"）
 *  - 商品标题在 ViewGroup 的 content-desc 里（长文本，无 resource-id）
 *  - 价格标签是 content-desc="券后价" 的 ViewGroup
 *  - 包含 ¥ 的 @text 节点可能出现在 TextView 里，也作为兜底
 *
 * 注意：Appium(UiAutomator2) 的 getPageSource 用「真实类名」作为标签
 * （如 <android.view.ViewGroup ...>），而 `adb uiautomator dump` 用 <node ...>。
 * 这里的标签正则必须两种都能匹配，否则解析结果恒为空。
 */
// 匹配任意元素起始标签：<node ...>（dump 格式）或 <android.view.ViewGroup ...>（Appium 格式）。
// 属性值里不会出现裸 `>`（已转义），因此 [^>]* 安全。
const ELEMENT_TAG_RE = /<[A-Za-z_][\w.]*\b([^>]*?)\/?>/g;

export function parseProductsFromPageSource(xml: string): MobileProductItem[] {
  const items: MobileProductItem[] = [];
  const seen = new Set<string>();

  // 策略一：从 content-desc 提取商品标题（ViewGroup 节点，长文本，无 resource-id）
  const contentDescRe = new RegExp(ELEMENT_TAG_RE.source, "g");
  let m: RegExpExecArray | null;
  while ((m = contentDescRe.exec(xml)) !== null) {
    const attrs = m[1] ?? "";
    const cls = matchAttr(attrs, "class") ?? "";
    const desc = matchAttr(attrs, "content-desc")?.trim() ?? "";
    const rid = matchAttr(attrs, "resource-id") ?? "";

    // 商品标题：ViewGroup、无 resource-id、content-desc 长度合理、不是纯数字滚轮
    if (
      (cls === "android.view.ViewGroup" || cls.endsWith("ViewGroup")) &&
      rid === "" &&
      desc.length >= 8 &&
      desc.length <= 200 &&
      !isScrollWheelDesc(desc) &&
      !isPriceLabel(desc) &&
      !isNoiseDesc(desc)
    ) {
      const key = `title|${desc}`;
      if (!seen.has(key)) {
        seen.add(key);
        items.push({ title: desc.slice(0, 120) });
      }
    }

    // 价格标签：content-desc="券后价" / "到手价" 等，关联附近 content-desc 里的数字
    if (isPriceLabel(desc) && desc.length > 0) {
      const key = `price-label|${matchAttr(attrs, "bounds") ?? desc}`;
      if (!seen.has(key)) {
        seen.add(key);
        // 价格标签本身记下来，拼到上一个商品 item 的 detail
        const last = items[items.length - 1];
        if (last && !last.detail) {
          last.detail = desc; // 如"券后价"
        }
      }
    }
  }

  // 策略二：兜底——@text 含 ¥ 的节点（旧版或部分页面仍会出现）
  const textPriceRe = new RegExp(ELEMENT_TAG_RE.source, "g");
  while ((m = textPriceRe.exec(xml)) !== null) {
    const attrs = m[1] ?? "";
    const text = matchAttr(attrs, "text")?.trim() ?? "";
    if (!text.includes("¥") && !text.includes("￥")) continue;
    const priceMatch = text.match(/[¥￥][\d.,]+/);
    const price = priceMatch ? priceMatch[0] : text;
    const desc = matchAttr(attrs, "content-desc")?.trim();
    const title = desc && desc.length > 4 ? desc.slice(0, 120) : undefined;
    const key = `text-price|${price}|${title ?? ""}`;
    if (!seen.has(key)) {
      seen.add(key);
      items.push({ price, title: title !== price ? title : undefined });
    }
  }

  return dedupeProducts(items).slice(0, 80);
}

/** 数字滚轮控件的 content-desc 特征：每行一个数字 0-9 */
function isScrollWheelDesc(desc: string): boolean {
  return /^[\d\n\s]+$/.test(desc) && desc.includes("\n");
}

/** 价格标签文本 */
function isPriceLabel(desc: string): boolean {
  return /券后价|到手价|促销价|活动价|秒杀价/.test(desc);
}

/** 列表里混入的统计行/销量信息，不是商品标题 */
function isNoiseDesc(desc: string): boolean {
  return (
    /^(全店)?已售[\d.]+[万千]?\+?件?$/.test(desc) ||
    /^[\d.]+[万千]?\+?人(付款|购买|想要)$/.test(desc) ||
    /^(全店)?已售/.test(desc)
  );
}

function matchAttr(attrs: string, name: string): string | undefined {
  const re = new RegExp(`${name}="([^"]*)"`);
  const x = re.exec(attrs);
  return x?.[1] === undefined ? undefined : decodeXmlEntities(x[1]);
}

/**
 * pageSource 里换行/特殊字符是 XML 实体（如 &#10; / &amp;），
 * 必须先解码，否则像 "0&#10;1&#10;…9" 的价格滚轮会被误判成商品标题。
 */
function decodeXmlEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h: string) =>
      String.fromCodePoint(parseInt(h, 16)),
    )
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function dedupeProducts(items: MobileProductItem[]): MobileProductItem[] {
  const out: MobileProductItem[] = [];
  const s = new Set<string>();
  for (const it of items) {
    const k = `${it.price ?? ""}_${it.title ?? ""}`;
    if (s.has(k)) continue;
    s.add(k);
    out.push(it);
  }
  return out;
}

/**
 * 从 pageSource 提取商品卡的可点击坐标（用于 driver.tap）。
 * 返回每张卡片中心点 {x, y}，按出现顺序排列。
 *
 * 依据：搜索结果页的商品卡是 RecyclerView(id=e-k) 的 FrameLayout 子节点，
 * 第一个子节点是价格汇总行（y < 1300 时跳过），后续才是商品卡。
 */
export function extractProductCardCenters(
  xml: string,
  skip = 1,
): Array<{ x: number; y: number; bounds: string }> {
  const results: Array<{ x: number; y: number; bounds: string }> = [];

  // 找到 e-k RecyclerView 的起始位置
  const rvIdx = [
    xml.indexOf('resource-id="com.ss.android.ugc.aweme:id/e-k"'),
    xml.indexOf('resource-id="com.ss.android.ugc.aweme:id/e-0"'),
  ].find((index) => index >= 0) ?? -1;
  if (rvIdx < 0) return results;

  // 在 RecyclerView 之后扫描直接子 FrameLayout
  const searchZone = xml.slice(rvIdx);
  // Current Douyin builds expose non-clickable cards but a clickable title
  // ViewGroup. Prefer that title hit target over tapping the card center.
  const titleRe = /class="android\.view\.ViewGroup"[^>]*content-desc="([^"]{8,200})"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/g;
  let titleMatch: RegExpExecArray | null;
  const titleBounds = new Set<string>();
  while ((titleMatch = titleRe.exec(searchZone)) !== null) {
    const desc = titleMatch[1] ?? "";
    if (/^(宸插敭|鍏ㄥ簵宸插敭)/.test(desc)) continue;
    const x1 = Number(titleMatch[2]);
    const y1 = Number(titleMatch[3]);
    const x2 = Number(titleMatch[4]);
    const y2 = Number(titleMatch[5]);
    const bounds = `[${x1},${y1}][${x2},${y2}]`;
    if (y2 <= y1 || titleBounds.has(bounds)) continue;
    titleBounds.add(bounds);
    results.push({ x: Math.round((x1 + x2) / 2), y: Math.round((y1 + y2) / 2), bounds });
    if (results.length >= 10) return results;
  }
  if (results.length > 0) return results;
  const frameRe = /class="android\.widget\.FrameLayout"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/g;
  let m: RegExpExecArray | null;
  let skipped = 0;
  while ((m = frameRe.exec(searchZone)) !== null) {
    const x1 = Number(m[1]), y1 = Number(m[2]), x2 = Number(m[3]), y2 = Number(m[4]);
    const h = y2 - y1;
    // 跳过高度过小的行（< 400px 认为是 header/banner）
    if (h < 400) {
      if (skipped < skip) { skipped++; continue; }
    }
    const cx = Math.round((x1 + x2) / 2);
    const cy = Math.round((y1 + y2) / 2);
    const bounds = `[${x1},${y1}][${x2},${y2}]`;
    results.push({ x: cx, y: cy, bounds });
    if (results.length >= 10) break;
  }
  return results;
}
