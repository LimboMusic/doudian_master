import type { MobileProductItem } from "./types.js";

/**
 * 从 UiAutomator pageSource 启发式解析（不同版本抖音 XML 会变，仅作 PoC）。
 */
export function parseProductsFromPageSource(xml: string): MobileProductItem[] {
  const items: MobileProductItem[] = [];
  const seen = new Set<string>();

  const nodeRe = /<node\b([^>]*)>/g;
  let m: RegExpExecArray | null;
  while ((m = nodeRe.exec(xml)) !== null) {
    const attrs = m[1] ?? "";
    const text = matchAttr(attrs, "text");
    if (!text || (!text.includes("¥") && !text.includes("￥"))) continue;
    const priceMatch = text.match(/[¥￥][\d.,]+/);
    const price = priceMatch ? priceMatch[0] : text;
    const desc = matchAttr(attrs, "content-desc")?.trim();
    const title =
      desc && desc.length > 0
        ? desc.slice(0, 120)
        : text.replace(price, "").trim().slice(0, 120) || undefined;
    const key = `${price}|${title ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({
      price,
      title: title && title !== price ? title : undefined,
      detail: matchAttr(attrs, "resource-id") ?? undefined,
    });
  }

  const altRe = /text="([^"]*¥[\d.,]+[^"]*)"/g;
  let m2: RegExpExecArray | null;
  while ((m2 = altRe.exec(xml)) !== null) {
    const raw = m2[1];
    if (!raw.includes("¥") && !raw.includes("￥")) continue;
    const pm = raw.match(/[¥￥][\d.,]+/);
    const price = pm ? pm[0] : raw;
    const key = `alt|${raw}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({
      price,
      title: raw.replace(price, "").trim().slice(0, 120) || undefined,
    });
  }

  return dedupeProducts(items).slice(0, 80);
}

function matchAttr(attrs: string, name: string): string | undefined {
  const re = new RegExp(`${name}="([^"]*)"`);
  const x = re.exec(attrs);
  return x?.[1];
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
