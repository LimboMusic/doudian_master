import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ClipboardCopy,
  ExternalLink,
  Image as ImageIcon,
  RotateCcw,
  SlidersHorizontal,
  ZoomIn,
} from 'lucide-react';
import type { LightboxItem, PricingBoardData, PricingListItem, PricingProduct } from '../types';
import { copyToClipboard, formatMoney, formatPct } from '../lib/format';
import { matchesIdentifier, useRoute } from '../lib/router';
import { useAssetsIndex } from '../hooks/useAssetsIndex';
import { LightboxModal } from '../components/LightboxModal';
import { ProductLinks } from '../components/ProductLinks';

interface Props {
  refreshKey: number;
}

const VERDICT_STYLE: Record<string, string> = {
  推荐上架: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  谨慎: 'bg-amber-50 text-amber-700 border-amber-200',
  淘汰: 'bg-rose-50 text-rose-700 border-rose-200',
};

function findPricingMatch(
  list: PricingListItem[],
  fileParam?: string,
  productParam?: string
): PricingListItem | undefined {
  if (fileParam) {
    const exact = list.find((i) => i.name === fileParam || i.rel === fileParam);
    if (exact) return exact;
    const fuzzy = list.find(
      (i) => matchesIdentifier(i.name, fileParam) || matchesIdentifier(i.rel, fileParam)
    );
    if (fuzzy) return fuzzy;
  }
  if (productParam) {
    return list.find(
      (i) =>
        i.format === 'json' &&
        Array.isArray(i.data?.products) &&
        i.data.products.some((p) => String(p.product_id) === productParam)
    );
  }
  return undefined;
}

export function PricingPage({ refreshKey }: Props) {
  const { params, updateQuery } = useRoute();
  const [items, setItems] = useState<PricingListItem[]>([]);
  const [selectedName, setSelectedName] = useState('');
  const [highlightedProductId, setHighlightedProductId] = useState<string>('');
  const [draft, setDraft] = useState<PricingBoardData | null>(null);
  const [feeRate, setFeeRate] = useState(0.05);
  const [insurance, setInsurance] = useState(0.5);
  const [returnLossRate, setReturnLossRate] = useState(0.05);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [lightboxState, setLightboxState] = useState<{ items: LightboxItem[]; index: number } | null>(null);

  const assetsIndex = useAssetsIndex(refreshKey);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/pricing/list')
      .then((r) => r.json())
      .then((res: { items: PricingListItem[] }) => {
        if (cancelled) return;
        const list = res.items || [];
        setItems(list);
        setSelectedName((cur) => {
          const urlMatch = findPricingMatch(list, params.file, params.product);
          if (urlMatch) return urlMatch.name;
          if (cur && list.some((i) => i.name === cur)) return cur;
          return list[0]?.name || '';
        });
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  // Sync URL ?file= / ?product= -> selectedName
  useEffect(() => {
    if (items.length === 0) return;
    if (!params.file && !params.product) return;
    const match = findPricingMatch(items, params.file, params.product);
    if (match) {
      setSelectedName(match.name);
    }
  }, [params.file, params.product, items]);

  // Scroll & briefly highlight ?product=<id> card once rendered
  useEffect(() => {
    const targetPid = params.product;
    if (!targetPid || !draft?.products?.length) return;
    const exists = draft.products.some((p) => String(p.product_id) === targetPid);
    if (!exists) return;
    setHighlightedProductId(targetPid);
    const scrollTimer = window.setTimeout(() => {
      const el = document.getElementById(`pricing-product-${targetPid}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
    const clearTimer = window.setTimeout(() => {
      setHighlightedProductId((cur) => (cur === targetPid ? '' : cur));
    }, 3200);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [params.product, draft]);

  const activeItem = useMemo(
    () => items.find((i) => i.name === selectedName) || null,
    [items, selectedName]
  );

  useEffect(() => {
    if (activeItem?.format === 'json' && activeItem.data) {
      setDraft(JSON.parse(JSON.stringify(activeItem.data)) as PricingBoardData);
      setFeeRate(activeItem.data.default_fee_rate ?? 0.05);
      setInsurance(activeItem.data.default_shipping_insurance ?? 0.5);
      setReturnLossRate(activeItem.data.default_return_loss_rate ?? 0.05);
    } else {
      setDraft(null);
    }
  }, [activeItem]);

  const resolveProductGallery = (product: PricingProduct): LightboxItem[] => {
    const out: LightboxItem[] = [];
    const seen = new Set<string>();
    const add = (url: string | undefined, title: string, badge?: string, desc?: string) => {
      if (!url || seen.has(url)) return;
      seen.add(url);
      out.push({ url, title, badge, desc, sourceUrl: product.source_url });
    };

    if (product.image_url) {
      add(product.image_url, product.name, '商品主图');
    }
    if (Array.isArray(product.gallery)) {
      product.gallery.forEach((g, idx) => add(g, `${product.name} · 图 ${idx + 1}`, '图库'));
    }

    const asset = assetsIndex.products[product.product_id];
    if (asset) {
      if (asset.cover) {
        add(asset.cover, `${product.name} · 本地封面`, '封面');
      }
      asset.groups.candidates.forEach((img) =>
        add(img.url, img.name.replace(/\.[^.]+$/, ''), '优化方案', img.relInProduct)
      );
      asset.groups.board.forEach((img) =>
        add(img.url, img.name.replace(/\.[^.]+$/, ''), '对比看板', img.relInProduct)
      );
      asset.groups.ours.forEach((img) =>
        add(img.url, img.name.replace(/\.[^.]+$/, ''), '原图/SKU', img.relInProduct)
      );
      asset.groups.competitors.forEach((img) =>
        add(img.url, img.name.replace(/\.[^.]+$/, ''), '竞品参考', img.relInProduct)
      );
    }
    return out;
  };

  const updateSku = (
    pIdx: number,
    sIdx: number,
    field: 'list_price' | 'coupon' | 'cost' | 'shipping',
    rawVal: string
  ) => {
    const val = parseFloat(rawVal);
    setDraft((prev) => {
      if (!prev) return prev;
      const next = {
        ...prev,
        products: prev.products.map((p) => ({ ...p, skus: p.skus.map((s) => ({ ...s })) })),
      };
      next.products[pIdx].skus[sIdx][field] = Number.isFinite(val) ? val : 0;
      return next;
    });
  };

  const resetDraft = () => {
    if (!activeItem?.data) return;
    setDraft(JSON.parse(JSON.stringify(activeItem.data)) as PricingBoardData);
    setFeeRate(activeItem.data.default_fee_rate ?? 0.05);
    setInsurance(activeItem.data.default_shipping_insurance ?? 0.5);
    setReturnLossRate(activeItem.data.default_return_loss_rate ?? 0.05);
  };

  const calcSku = (cost: number, shipping: number, listPrice: number, coupon: number) => {
    const actualPrice = Math.max(0, listPrice - coupon);
    const platformFee = actualPrice * feeRate;
    const returnLoss = actualPrice * returnLossRate;
    const totalFee = platformFee + insurance + returnLoss;
    const netProfit = actualPrice - cost - shipping - totalFee;
    const netMargin = actualPrice > 0 ? (netProfit / actualPrice) * 100 : 0;
    return { actualPrice, totalFee, netProfit, netMargin };
  };

  const handleCopyPrompt = async () => {
    if (!draft || !activeItem) return;
    const lines = [
      `请参照技能文档 \`.agents/skills/doudian-pricing/SKILL.md\` 帮我拍板修改草稿箱 SKU 原价（仅保存草稿，绝不误点发布）：`,
      `- 定价看板：\`data/reports/${activeItem.rel}\``,
      `- 全局核算口径：平台扣点 ${(feeRate * 100).toFixed(1)}% / 退货损耗 ${(returnLossRate * 100).toFixed(1)}% / 运费险 ¥${insurance.toFixed(2)}`,
      `- 商品与拟定价格清单：`,
    ];
    draft.products.forEach((p) => {
      lines.push(`  - **${p.name}**（草稿 ID: \`${p.product_id}\`，结论: ${p.verdict}）`);
      p.skus.forEach((s) => {
        const c = calcSku(s.cost, s.shipping, s.list_price, s.coupon);
        lines.push(
          `    - [${s.role}] ${s.name}：原价 **¥${s.list_price.toFixed(2)}** / 券减 ¥${s.coupon.toFixed(2)} / 券后实付 ¥${c.actualPrice.toFixed(2)} / 1688 成本 ¥${s.cost.toFixed(2)} / 预估净利 ¥${c.netProfit.toFixed(2)} (${c.netMargin.toFixed(1)}%)`
        );
      });
    });
    const ok = await copyToClipboard(lines.join('\n'));
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  if (loading) {
    return <div className="py-16 text-center text-sm text-slate-400">正在扫描新品定价看板…</div>;
  }

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
        暂未检测到 <code className="rounded bg-slate-100 px-1.5 py-0.5">data/reports/pricing/*.json/html</code>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedName}
            onChange={(e) => {
              const next = e.target.value;
              setSelectedName(next);
              updateQuery({ file: next, product: null }, { replace: true });
            }}
            className="max-w-md rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-[13px] font-semibold text-slate-900 focus:border-rose-400 focus:outline-none"
          >
            {items.map((item) => (
              <option key={item.name} value={item.name}>
                [{item.format.toUpperCase()}] {item.date || '未定日期'} · {item.title}
              </option>
            ))}
          </select>

          {activeItem?.format === 'json' && (
            <button
              type="button"
              onClick={resetDraft}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[12px] font-medium text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              重置试算
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          {activeItem?.format === 'json' && (
            <button
              type="button"
              onClick={handleCopyPrompt}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-[12px] font-semibold text-white transition hover:bg-slate-800"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
              {copied ? '已复制改价 Prompt' : '复制拍板改草稿箱原价 Prompt'}
            </button>
          )}
          {activeItem?.rawUrl && (
            <a
              href={activeItem.rawUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
            >
              源文件
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>

      {/* Legacy HTML iframe */}
      {activeItem?.format === 'html' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 bg-amber-50/70 px-4 py-2 text-xs text-amber-800">
            当前为历史 HTML 定价看板，已自动使用内嵌 iframe 预览。
          </div>
          <iframe
            title={activeItem.title}
            src={activeItem.rawUrl}
            className="h-[780px] w-full border-0"
          />
        </div>
      )}

      {/* Interactive Calculator */}
      {activeItem?.format === 'json' && draft && (
        <>
          <div className="flex flex-wrap items-center gap-5 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm">
            <div className="flex items-center gap-2 text-[12.5px] font-bold text-slate-700">
              <SlidersHorizontal className="h-4 w-4 text-indigo-500" />
              全局参数
            </div>
            <GlobalParam label="平台扣点 (%)" value={+(feeRate * 100).toFixed(2)} step={0.5} onChange={(v) => setFeeRate(v / 100)} />
            <GlobalParam label="退货损耗 (%)" value={+(returnLossRate * 100).toFixed(2)} step={0.5} onChange={(v) => setReturnLossRate(v / 100)} />
            <GlobalParam label="运费险 (元)" value={insurance} step={0.1} onChange={(v) => setInsurance(v)} />
            <div className="ml-auto flex items-center gap-2 text-[11px]">
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">≥20% 健康</span>
              <span className="rounded-full bg-blue-50 px-2 py-0.5 font-semibold text-blue-700">15%~20% 达标</span>
              <span className="rounded-full bg-rose-50 px-2 py-0.5 font-semibold text-rose-700">&lt;15% 预警</span>
            </div>
          </div>

          <div className="space-y-4">
            {draft.products.map((product, pIdx) => {
              const gallery = resolveProductGallery(product);
              const coverUrl = gallery[0]?.url || '';
              const extraUrls = [
                ...(product.backup_source_urls || []),
                ...(product.competitor_url
                  ? [{ label: '对标竞品', url: product.competitor_url }]
                  : []),
              ];

              const isHighlighted =
                Boolean(highlightedProductId) &&
                String(product.product_id) === highlightedProductId;

              return (
                <div
                  key={product.id || pIdx}
                  id={product.product_id ? `pricing-product-${product.product_id}` : undefined}
                  className={`overflow-hidden rounded-2xl border bg-white shadow-sm transition-all duration-300 ${
                    isHighlighted
                      ? 'border-indigo-500 ring-2 ring-indigo-400/70 shadow-md'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="flex flex-wrap items-start gap-4 border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
                    {/* Thumbnail */}
                    {coverUrl ? (
                      <button
                        type="button"
                        onClick={() => setLightboxState({ items: gallery, index: 0 })}
                        className="group relative h-20 w-[60px] shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm"
                        title={`点击放大预览（共 ${gallery.length} 张图）`}
                      >
                        <img
                          src={coverUrl}
                          alt={product.name}
                          className="h-full w-full object-cover transition duration-200 group-hover:scale-105"
                        />
                        {gallery.length > 1 && (
                          <span className="absolute bottom-0.5 right-0.5 rounded bg-black/70 px-1 text-[9.5px] font-bold text-white">
                            {gallery.length}图
                          </span>
                        )}
                        <span className="absolute inset-0 flex items-center justify-center bg-black/25 text-white opacity-0 transition group-hover:opacity-100">
                          <ZoomIn className="h-4 w-4" />
                        </span>
                      </button>
                    ) : (
                      <div className="flex h-20 w-[60px] shrink-0 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-100 text-[10px] text-slate-400">
                        <ImageIcon className="h-4 w-4 mb-0.5 opacity-60" />
                        待配图
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11.5px] font-bold ${
                            VERDICT_STYLE[product.verdict] || 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {product.verdict}
                        </span>
                        <h3 className="text-[14px] font-bold text-slate-900">{product.name}</h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-slate-500">
                        <span className="font-mono">草稿 ID: {product.product_id}</span>
                        {product.competitor_price_range && (
                          <span>竞店价位: {product.competitor_price_range}</span>
                        )}
                      </div>
                      <ProductLinks
                        productId={product.product_id}
                        sourceUrl={product.source_url}
                        extraUrls={extraUrls}
                        notes={product.notes}
                        compact
                      />
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-[12.5px]">
                      <thead className="bg-white text-slate-500">
                        <tr>
                          <th className="border-b border-slate-200 px-4 py-2.5 font-semibold">SKU / 角色</th>
                          <th className="border-b border-slate-200 px-3 py-2.5 font-semibold">1688 成本</th>
                          <th className="border-b border-slate-200 px-3 py-2.5 font-semibold">运费</th>
                          <th className="border-b border-slate-200 px-3 py-2.5 font-semibold">原价 (list_price)</th>
                          <th className="border-b border-slate-200 px-3 py-2.5 font-semibold">券面额 (coupon)</th>
                          <th className="border-b border-slate-200 px-3 py-2.5 font-semibold text-right">券后实付价</th>
                          <th className="border-b border-slate-200 px-3 py-2.5 font-semibold text-right">竞店参考</th>
                          <th className="border-b border-slate-200 px-3 py-2.5 font-semibold text-right">扣点与杂费</th>
                          <th className="border-b border-slate-200 px-4 py-2.5 font-semibold text-right">预估净利 / 净利率</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {product.skus.map((sku, sIdx) => {
                          const c = calcSku(sku.cost, sku.shipping, sku.list_price, sku.coupon);
                          const marginClass =
                            c.netMargin >= 20
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : c.netMargin >= 15
                                ? 'bg-blue-50 text-blue-700 border-blue-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200';
                          return (
                            <tr key={sIdx} className="hover:bg-slate-50/60">
                              <td className="px-4 py-2.5">
                                <div className="font-semibold text-slate-900">{sku.name}</div>
                                <span className="mt-0.5 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-medium text-slate-600">
                                  {sku.role}
                                </span>
                              </td>
                              <td className="px-3 py-2.5">
                                <NumInput value={sku.cost} onChange={(v) => updateSku(pIdx, sIdx, 'cost', v)} />
                              </td>
                              <td className="px-3 py-2.5">
                                <NumInput value={sku.shipping} onChange={(v) => updateSku(pIdx, sIdx, 'shipping', v)} />
                              </td>
                              <td className="px-3 py-2.5">
                                <NumInput
                                  value={sku.list_price}
                                  highlight
                                  onChange={(v) => updateSku(pIdx, sIdx, 'list_price', v)}
                                />
                              </td>
                              <td className="px-3 py-2.5">
                                <NumInput value={sku.coupon} onChange={(v) => updateSku(pIdx, sIdx, 'coupon', v)} />
                              </td>
                              <td className="whitespace-nowrap px-3 py-2.5 text-right font-bold text-indigo-700">
                                {formatMoney(c.actualPrice)}
                              </td>
                              <td className="whitespace-nowrap px-3 py-2.5 text-right text-slate-500">
                                {sku.competitor_price ? formatMoney(sku.competitor_price) : '—'}
                              </td>
                              <td className="whitespace-nowrap px-3 py-2.5 text-right text-slate-500">
                                {formatMoney(c.totalFee)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2.5 text-right">
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-bold ${marginClass}`}
                                >
                                  {formatMoney(c.netProfit)} · {formatPct(c.netMargin)}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {product.notes && (
                    <div className="border-t border-slate-100 bg-slate-50/40 px-5 py-2.5 text-[12px] leading-relaxed text-slate-600">
                      {product.notes}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      <LightboxModal
        items={lightboxState?.items || []}
        index={lightboxState?.index ?? null}
        onClose={() => setLightboxState(null)}
        onChangeIndex={(next) =>
          setLightboxState((prev) => (prev ? { ...prev, index: next } : null))
        }
      />
    </div>
  );
}

function GlobalParam({
  label,
  value,
  step,
  onChange,
}: {
  label: string;
  value: number;
  step: number;
  onChange: (val: number) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-[12px] text-slate-600">
      <span>{label}</span>
      <input
        type="number"
        step={step}
        value={value}
        onChange={(e) => {
          const n = parseFloat(e.target.value);
          if (Number.isFinite(n)) onChange(n);
        }}
        className="w-20 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-right font-semibold text-slate-900 focus:border-indigo-400 focus:bg-white focus:outline-none"
      />
    </label>
  );
}

function NumInput({
  value,
  onChange,
  highlight,
}: {
  value: number;
  onChange: (val: string) => void;
  highlight?: boolean;
}) {
  return (
    <input
      type="number"
      step="0.1"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`w-24 rounded-lg border px-2 py-1 text-right font-semibold tabular-nums focus:outline-none ${
        highlight
          ? 'border-indigo-300 bg-indigo-50/60 text-indigo-900 focus:border-indigo-500'
          : 'border-slate-200 bg-slate-50 text-slate-800 focus:border-slate-400 focus:bg-white'
      }`}
    />
  );
}
