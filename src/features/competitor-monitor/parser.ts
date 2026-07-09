/**
 * 解析抖音商品卡片 content-desc 中的销量字段
 *
 * 已验证格式（来自真机 pageSource 落盘）：
 *   "已售200+件"         → 200
 *   "全店已售1000+件"    → 1000
 *   "已售1.2万+"         → 12000
 *   "已售5万+"           → 50000
 */
export function parseSalesMin(raw: string): number {
  // 提取数字部分（含小数点）和单位（万/千）
  const m = raw.match(/已售([\d.]+)(万|千)?/);
  if (!m) return 0;

  const num = parseFloat(m[1]);
  const unit = m[2];

  if (unit === "万") return Math.round(num * 10000);
  if (unit === "千") return Math.round(num * 1000);
  return Math.round(num);
}

/**
 * 判断 content-desc 是否是商品标题（长度 > 10 且不含已售/月上新/券后价）
 */
export function isProductTitle(desc: string): boolean {
  if (desc.length < 10) return false;
  if (/已售|月上新|券后价|双列|单列|筛选|排序/.test(desc)) return false;
  // 数字滚轮（0\n1\n2...）
  if (/^[0-9\n]+$/.test(desc)) return false;
  return true;
}

/**
 * 从 pageSource XML 提取所有商品卡片（标题 + 销量）
 * 策略：content-desc 里，标题紧跟在销量字段之前（同一商品卡片内，销量 desc 出现在标题后）
 */
export interface ProductCard {
  title: string;
  salesRaw: string;
  salesMin: number;
}

export function parseProductCards(xmlSource: string): ProductCard[] {
  const descPattern = /content-desc="([^"]+)"/g;
  const descs: string[] = [];
  let m: RegExpExecArray | null;

  while ((m = descPattern.exec(xmlSource)) !== null) {
    const v = m[1];
    if (v.length > 5 && !/^[0-9\n]+$/.test(v)) {
      descs.push(v);
    }
  }

  const cards: ProductCard[] = [];
  for (let i = 0; i < descs.length; i++) {
    if (isProductTitle(descs[i])) {
      // 往后最多找 5 个 desc，看是否有已售字段
      for (let j = i + 1; j < Math.min(i + 6, descs.length); j++) {
        if (/已售/.test(descs[j])) {
          cards.push({
            title: descs[i],
            salesRaw: descs[j],
            salesMin: parseSalesMin(descs[j]),
          });
          break;
        }
      }
    }
  }

  return cards;
}
