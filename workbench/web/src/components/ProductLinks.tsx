import { ExternalLink } from 'lucide-react';

export interface ExtraLinkItem {
  label?: string;
  url: string;
}

interface Props {
  productId?: string;
  sourceUrl?: string;
  extraUrls?: (string | ExtraLinkItem)[];
  notes?: string;
  compact?: boolean;
  className?: string;
}

const URL_REGEX = /https?:\/\/[^\s）)》"'，,；;<>]+/gi;

function isValidProductId(id?: string): id is string {
  return !!id && /^\d{15,22}$/.test(id.trim());
}

function classifyUrl(url: string, isPrimarySource: boolean, backupCounter: { n: number }): string {
  const lower = url.toLowerCase();
  if (lower.includes('1688.com')) {
    if (isPrimarySource) return '1688 主源';
    backupCounter.n += 1;
    return backupCounter.n === 1 ? '1688 备源' : `1688 备源${backupCounter.n}`;
  }
  if (lower.includes('chanmama.com')) return '蝉妈妈';
  if (lower.includes('compass.jinritemai.com')) return '罗盘';
  if (lower.includes('fxg.jinritemai.com')) return '抖店后台';
  if (lower.includes('haohuo.jinritemai.com')) return 'C端商品页';
  return '竞品/外链';
}

function cleanTrailingPunctuation(raw: string): string {
  return raw.replace(/[.,;:!?。；，、】]+$/, '');
}

export function ProductLinks({
  productId,
  sourceUrl,
  extraUrls = [],
  notes,
  compact = false,
  className = '',
}: Props) {
  const pid = productId?.trim() || '';
  const hasPid = isValidProductId(pid);

  const seen = new Set<string>();
  const links: { label: string; url: string; tone: 'blue' | 'orange' | 'indigo' | 'emerald' | 'slate' }[] = [];
  const backupCounter = { n: 0 };

  const pushUnique = (
    rawUrl: string | undefined,
    explicitLabel: string | undefined,
    tone: 'blue' | 'orange' | 'indigo' | 'emerald' | 'slate',
    isPrimarySource = false
  ) => {
    if (!rawUrl) return;
    const url = cleanTrailingPunctuation(rawUrl.trim());
    if (!/^https?:\/\//i.test(url)) return;
    if (seen.has(url)) return;
    seen.add(url);
    const label = explicitLabel || classifyUrl(url, isPrimarySource, backupCounter);
    links.push({ label, url, tone });
  };

  if (hasPid) {
    pushUnique(
      `https://fxg.jinritemai.com/ffa/g/create?product_id=${pid}`,
      '抖店编辑',
      'indigo'
    );
    pushUnique(
      `https://haohuo.jinritemai.com/ecommerce/trade/detail/index.html?id=${pid}`,
      'C端商品页',
      'blue'
    );
    pushUnique(
      `https://compass.jinritemai.com/shop/product-detail?product_id=${pid}`,
      '罗盘单品',
      'emerald'
    );
    pushUnique(
      `https://www.chanmama.com/promotionDetail/${pid}`,
      '蝉妈妈',
      'orange'
    );
  }

  if (sourceUrl) {
    const is1688 = sourceUrl.toLowerCase().includes('1688.com');
    pushUnique(
      sourceUrl,
      is1688 ? '1688 主源' : undefined,
      is1688 ? 'orange' : 'slate',
      is1688
    );
  }

  for (const item of extraUrls) {
    if (typeof item === 'string') {
      pushUnique(item, undefined, item.includes('1688.com') ? 'orange' : 'slate', false);
    } else if (item?.url) {
      pushUnique(item.url, item.label, item.url.includes('1688.com') ? 'orange' : 'slate', false);
    }
  }

  if (notes) {
    const matches = notes.match(URL_REGEX) || [];
    for (const m of matches) {
      const cleaned = cleanTrailingPunctuation(m);
      const is1688 = cleaned.toLowerCase().includes('1688.com');
      pushUnique(cleaned, undefined, is1688 ? 'orange' : 'slate', false);
    }
  }

  if (links.length === 0) return null;

  const toneCls = {
    indigo: 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100',
    blue: 'border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100',
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100',
    orange: 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100',
    slate: 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100',
  };

  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      {links.map((link) => (
        <a
          key={`${link.label}-${link.url}`}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          title={link.url}
          className={`inline-flex items-center gap-1 rounded-full border font-medium transition ${
            compact ? 'px-2 py-0.5 text-[10.5px]' : 'px-2.5 py-0.5 text-[11px]'
          } ${toneCls[link.tone]}`}
        >
          <span>{link.label}</span>
          <ExternalLink className={compact ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
        </a>
      ))}
    </div>
  );
}
