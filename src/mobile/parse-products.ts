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
    const descRaw = matchAttr(attrs, "content-desc")?.trim() ?? "";
    const desc = cleanA11yText(descRaw);
    const rid = matchAttr(attrs, "resource-id") ?? "";
    const text = cleanA11yText(matchAttr(attrs, "text")?.trim() ?? "");
    const titleCandidate = desc.length >= 8 ? desc : text;

    // 商品标题：ViewGroup/TextView、长文本、不是纯数字滚轮/价格标签
    if (
      (cls === "android.view.ViewGroup" ||
        cls.endsWith("ViewGroup") ||
        cls === "android.widget.TextView" ||
        cls.endsWith("TextView")) &&
      rid === "" &&
      titleCandidate.length >= 8 &&
      titleCandidate.length <= 200 &&
      !isScrollWheelDesc(descRaw) &&
      !isPriceLabel(titleCandidate) &&
      !isNoiseDesc(titleCandidate)
    ) {
      const key = `title|${titleCandidate}`;
      if (!seen.has(key)) {
        seen.add(key);
        items.push({ title: titleCandidate.slice(0, 120) });
      }
    }

    // 价格标签：content-desc="券后价" / "到手价" 等，关联附近 content-desc 里的数字
    if (isPriceLabel(desc || descRaw) && (desc || descRaw).length > 0) {
      const key = `price-label|${matchAttr(attrs, "bounds") ?? desc}`;
      if (!seen.has(key)) {
        seen.add(key);
        // 价格标签本身记下来，拼到上一个商品 item 的 detail
        const last = items[items.length - 1];
        if (last && !last.detail) {
          last.detail = desc || cleanA11yText(descRaw); // 如"券后价"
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

/** Strip Douyin a11y zero-width spacers between glyphs. */
export function cleanA11yText(value: string): string {
  return value.replace(/[\u200b-\u200d\ufeff]/g, "").replace(/\s+/g, " ").trim();
}

/** 价格标签文本 */
function isPriceLabel(desc: string): boolean {
  const t = cleanA11yText(desc);
  return (
    /券后价|到手价|促销价|活动价|秒杀价|优惠价/.test(t) ||
    /^现价[\d.]+元/.test(t)
  );
}

/** 列表里混入的统计行/销量信息，不是商品标题 */
function isNoiseDesc(desc: string): boolean {
  const t = cleanA11yText(desc);
  return (
    /^(全店)?已售[\d.]+[万千]?\+?件?$/.test(t) ||
    /^[\d.]+[万千]?\+?人(付款|购买|想要)$/.test(t) ||
    /^(全店)?已售/.test(t) ||
    /^[\d.]+元$/.test(t) ||
    /热搜度|同类品|看过的人还在搜/.test(t)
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

export type ProductCardTarget = {
  x: number;
  y: number;
  bounds: string;
  title?: string;
};

/**
 * 从 pageSource 提取商品卡的可点击坐标（用于 driver.tap）。
 * 返回每张卡片中心点 {x, y, title?}，按出现顺序排列。
 *
 * 抖音商城搜索结果：标题常在 TextView(content-desc/text，含零宽字符)；
 * RecyclerView id 可能是 e-k / e-0，也可能缺失——两者都要兼容。
 */
export function extractProductCards(
  xml: string,
  opts?: { maxCards?: number },
): ProductCardTarget[] {
  const maxCards = opts?.maxCards ?? 10;
  const results: ProductCardTarget[] = [];
  const titleBounds = new Set<string>();

  const rvIdx =
    [
      xml.indexOf('resource-id="com.ss.android.ugc.aweme:id/e-k"'),
      xml.indexOf('resource-id="com.ss.android.ugc.aweme:id/e-0"'),
    ].find((index) => index >= 0) ?? 0;
  const searchZone = xml.slice(rvIdx);

  const clickableFrames: Array<{ x1: number; y1: number; x2: number; y2: number; bounds: string }> =
    [];
  const elementRe = new RegExp(ELEMENT_TAG_RE.source, "g");
  let em: RegExpExecArray | null;
  while ((em = elementRe.exec(searchZone)) !== null) {
    const attrs = em[1] ?? "";
    const cls = matchAttr(attrs, "class") ?? "";
    if (!cls.endsWith("FrameLayout") && !cls.endsWith("RelativeLayout") && !cls.endsWith("ViewGroup")) {
      continue;
    }
    if (matchAttr(attrs, "clickable") !== "true") continue;
    const bounds = matchAttr(attrs, "bounds");
    if (!bounds) continue;
    const bm = /^\[(\d+),(\d+)\]\[(\d+),(\d+)\]$/.exec(bounds);
    if (!bm) continue;
    const x1 = Number(bm[1]);
    const y1 = Number(bm[2]);
    const x2 = Number(bm[3]);
    const y2 = Number(bm[4]);
    const h = y2 - y1;
    const w = x2 - x1;
    if (h < 160 || h > 1_800 || w < 200) continue;
    clickableFrames.push({ x1, y1, x2, y2, bounds });
  }

  const titleRe = new RegExp(ELEMENT_TAG_RE.source, "g");
  let titleMatch: RegExpExecArray | null;
  while ((titleMatch = titleRe.exec(searchZone)) !== null) {
    const attrs = titleMatch[1] ?? "";
    const cls = matchAttr(attrs, "class") ?? "";
    if (cls.endsWith("EditText")) continue;
    if (
      !(
        cls.endsWith("ViewGroup") ||
        cls.endsWith("TextView") ||
        cls === "android.view.ViewGroup" ||
        cls === "android.widget.TextView"
      )
    ) {
      continue;
    }
    const desc = cleanA11yText(matchAttr(attrs, "content-desc") ?? "");
    const text = cleanA11yText(matchAttr(attrs, "text") ?? "");
    const title = desc.length >= 8 ? desc : text;
    if (
      !title ||
      title.length < 8 ||
      title.length > 200 ||
      isScrollWheelDesc(matchAttr(attrs, "content-desc") ?? "") ||
      isPriceLabel(title) ||
      isNoiseDesc(title) ||
      /抖音商城App专享|专享价|立即登录/.test(title)
    ) {
      continue;
    }
    const boundsRaw = matchAttr(attrs, "bounds");
    if (!boundsRaw) continue;
    const bm = /^\[(\d+),(\d+)\]\[(\d+),(\d+)\]$/.exec(boundsRaw);
    if (!bm) continue;
    const x1 = Number(bm[1]);
    const y1 = Number(bm[2]);
    const x2 = Number(bm[3]);
    const y2 = Number(bm[4]);
    // Skip search chrome / status area.
    if (y2 <= y1 || y1 < 360) continue;

    const parent =
      clickableFrames.find((f) => f.x1 <= x1 && f.y1 <= y1 && f.x2 >= x2 && f.y2 >= y2) ??
      clickableFrames.find(
        (f) =>
          y1 >= f.y1 - 20 &&
          y1 <= f.y2 &&
          (x1 + x2) / 2 >= f.x1 &&
          (x1 + x2) / 2 <= f.x2,
      );

    let tapX: number;
    let tapY: number;
    let bounds: string;
    if (parent) {
      tapX = Math.round((parent.x1 + parent.x2) / 2);
      tapY = Math.round((parent.y1 + parent.y2) / 2);
      bounds = parent.bounds;
    } else if (y2 - y1 < 120) {
      // Thin title row: image is usually above the title in waterfall cards.
      tapX = Math.round((x1 + x2) / 2);
      tapY = Math.max(400, y1 - 180);
      bounds = boundsRaw;
    } else {
      tapX = Math.round((x1 + x2) / 2);
      tapY = Math.round((y1 + y2) / 2);
      bounds = boundsRaw;
    }
    if (titleBounds.has(bounds)) continue;
    titleBounds.add(bounds);
    results.push({
      x: tapX,
      y: tapY,
      bounds,
      title: title.slice(0, 120),
    });
    if (results.length >= maxCards) return results;
  }

  // Fallback: large clickable frames without resolved titles
  for (const frame of clickableFrames) {
    if (titleBounds.has(frame.bounds)) continue;
    const h = frame.y2 - frame.y1;
    if (h < 400 || h > 1_500 || frame.y1 < 360) continue;
    titleBounds.add(frame.bounds);
    results.push({
      x: Math.round((frame.x1 + frame.x2) / 2),
      y: Math.round((frame.y1 + frame.y2) / 2),
      bounds: frame.bounds,
    });
    if (results.length >= maxCards) break;
  }
  return results;
}

/** @deprecated Prefer extractProductCards — kept for call sites that only need centers. */
export function extractProductCardCenters(
  xml: string,
  _skip = 1,
): Array<{ x: number; y: number; bounds: string }> {
  return extractProductCards(xml, { maxCards: 8 }).map(({ x, y, bounds }) => ({ x, y, bounds }));
}
