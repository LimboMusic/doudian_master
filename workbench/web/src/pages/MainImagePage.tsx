import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardCopy,
  ExternalLink,
  Eye,
  EyeOff,
  Images,
  MessageSquarePlus,
  Sparkles,
  ZoomIn,
} from 'lucide-react';
import type { LightboxItem, MainImageListItem } from '../types';
import { copyToClipboard } from '../lib/format';
import { matchesIdentifier, useRoute } from '../lib/router';
import { LightboxModal } from '../components/LightboxModal';
import { ProductLinks } from '../components/ProductLinks';

interface Props {
  refreshKey: number;
}

const GROUP_LABELS: Record<string, string> = {
  all: '全部卡片',
  candidate: '候选优化方案',
  ours: '我方/货源原图',
  competitor: '竞品参考',
};

const BADGE_CLASS: Record<string, string> = {
  red: 'bg-rose-600 text-white',
  orange: 'bg-amber-500 text-white',
  green: 'bg-emerald-600 text-white',
  dark: 'bg-slate-900/85 text-white',
};

function fileNameFromUrl(url: string): string {
  try {
    const u = new URL(url, window.location.origin);
    const p = u.searchParams.get('path') || u.pathname;
    return p.split('/').pop() || '';
  } catch {
    return url.split('/').pop() || '';
  }
}

function findMainImageMatch(
  list: MainImageListItem[],
  fileParam?: string,
  productParam?: string
): MainImageListItem | undefined {
  if (fileParam) {
    const exact = list.find((i) => i.name === fileParam || i.rel === fileParam);
    if (exact) return exact;
    const fuzzy = list.find(
      (i) => matchesIdentifier(i.name, fileParam) || matchesIdentifier(i.rel, fileParam)
    );
    if (fuzzy) return fuzzy;
  }
  if (productParam) {
    return (
      list.find((i) => i.product_id === productParam && i.format === 'json' && i.type === 'file') ||
      list.find((i) => i.product_id === productParam && i.format === 'json') ||
      list.find((i) => i.product_id === productParam)
    );
  }
  return undefined;
}

export function MainImagePage({ refreshKey }: Props) {
  const { params, updateQuery } = useRoute();
  const [items, setItems] = useState<MainImageListItem[]>([]);
  const [selectedName, setSelectedName] = useState<string>('');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [showPriceOverlay, setShowPriceOverlay] = useState(true);
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [lightboxState, setLightboxState] = useState<{ items: LightboxItem[]; index: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/main-image/list')
      .then((r) => r.json())
      .then((res: { items: MainImageListItem[] }) => {
        if (cancelled) return;
        const list = res.items || [];
        setItems(list);
        setSelectedName((cur) => {
          const urlMatch = findMainImageMatch(list, params.file, params.product);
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
    const match = findMainImageMatch(items, params.file, params.product);
    if (match) {
      setSelectedName((cur) => {
        if (cur === match.name) return cur;
        setSelectedCardIds([]);
        setGroupFilter('all');
        return match.name;
      });
    }
  }, [params.file, params.product, items]);

  const activeBoard = useMemo(
    () => items.find((i) => i.name === selectedName) || null,
    [items, selectedName]
  );

  const cards = useMemo(() => {
    const all = activeBoard?.data?.cards || [];
    if (groupFilter === 'all') return all;
    return all.filter((c) => c.group === groupFilter);
  }, [activeBoard, groupFilter]);

  const cardLightboxItems: LightboxItem[] = useMemo(
    () =>
      cards.map((c) => ({
        url: c.image_url,
        title: c.title,
        desc: c.desc,
        badge: c.badge,
        fileName: fileNameFromUrl(c.image_url),
        sourceUrl: c.source_url,
      })),
    [cards]
  );

  const boardLightboxItems: LightboxItem[] = useMemo(
    () =>
      (activeBoard?.data?.board_images || []).map((b) => ({
        url: b.image_url,
        title: b.title,
        desc: b.desc,
        badge: '对比全景看板',
        fileName: fileNameFromUrl(b.image_url),
      })),
    [activeBoard]
  );

  const toggleSelect = (id: string) => {
    setSelectedCardIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleCopyPrompt = async () => {
    if (!activeBoard?.data) return;
    const data = activeBoard.data;
    const picked = data.cards.filter((c) => selectedCardIds.includes(c.id));
    const lines = [
      `请参照技能文档 \`.agents/skills/doudian-main-image/SKILL.md\` 继续推进主图优化：`,
      `- 看板文件：\`data/${activeBoard.type === 'auto-assets' ? activeBoard.rel : `reports/${activeBoard.rel}`}\``,
      `- 商品：${data.product_name}（product_id: ${data.product_id}）`,
      `- 日期：${data.date}`,
    ];
    if (picked.length > 0) {
      lines.push(`- 已勾选心仪方案（${picked.length} 张）：`);
      picked.forEach((c) => {
        lines.push(`  - [${c.label}] ${c.title}（${c.image_url}）`);
      });
    } else {
      lines.push(`- 已勾选心仪方案：（尚未勾选）`);
    }
    if (note.trim()) {
      lines.push(`- 批注与修改意见：${note.trim()}`);
    }
    const ok = await copyToClipboard(lines.join('\n'));
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const allSourceExtraUrls = useMemo(() => {
    const data = activeBoard?.data;
    if (!data) return [];
    const list: { label?: string; url: string }[] = [];
    data.cards.forEach((c) => {
      if (c.source_url && /^https?:\/\//i.test(c.source_url)) {
        list.push({ url: c.source_url });
      }
    });
    data.competitor_table?.forEach((r) => {
      if (r.url && /^https?:\/\//i.test(r.url)) {
        list.push({ label: r.shop.slice(0, 10), url: r.url });
      }
    });
    return list;
  }, [activeBoard]);

  if (loading) {
    return <div className="py-16 text-center text-sm text-slate-400">正在扫描主图优化看板与本地图库…</div>;
  }

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
        暂未检测到 <code className="rounded bg-slate-100 px-1.5 py-0.5">data/reports/main_image_optimization_*.json/html</code> 或 <code className="rounded bg-slate-100 px-1.5 py-0.5">data/assets/main_images/</code>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      {/* Selector & controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedName}
            onChange={(e) => {
              const nextName = e.target.value;
              setSelectedName(nextName);
              setSelectedCardIds([]);
              setGroupFilter('all');
              const chosen = items.find((i) => i.name === nextName);
              if (chosen?.type === 'auto-assets' && chosen.product_id) {
                updateQuery({ product: chosen.product_id, file: null }, { replace: true });
              } else {
                updateQuery({ file: nextName, product: null }, { replace: true });
              }
            }}
            className="max-w-lg rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-[13px] font-semibold text-slate-900 focus:border-rose-400 focus:outline-none"
          >
            {items.map((item) => (
              <option key={item.name} value={item.name}>
                {item.type === 'auto-assets' ? '[图集]' : `[${item.format.toUpperCase()}]`} {item.date || '未定日期'} · {item.title}
              </option>
            ))}
          </select>

          {activeBoard?.format === 'json' && (
            <>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                {(['all', 'candidate', 'ours', 'competitor'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGroupFilter(g)}
                    className={`rounded-md px-2.5 py-1 text-[12px] font-medium transition ${
                      groupFilter === g
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {GROUP_LABELS[g]}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowPriceOverlay((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-semibold transition ${
                  showPriceOverlay
                    ? 'border-rose-200 bg-rose-50 text-rose-700'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                {showPriceOverlay ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                价格贴纸模拟
              </button>
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 md:inline-flex items-center gap-1">
            <Images className="h-3 w-3" />
            共 {items.length} 份看板/图集
          </span>
          {activeBoard?.rawUrl && (
            <a
              href={activeBoard.rawUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
            >
              打开源文件
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>

      {/* Legacy HTML iframe fallback */}
      {activeBoard?.format === 'html' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-amber-50/70 px-4 py-2 text-xs text-amber-800">
            <span>当前为历史 HTML 看板，已自动使用内嵌 iframe 预览。如需原生 3:4 批注模式，请生成对应 JSON 文件。</span>
            {activeBoard.product_id && <ProductLinks productId={activeBoard.product_id} compact />}
          </div>
          <iframe
            title={activeBoard.title}
            src={activeBoard.rawUrl}
            className="h-[780px] w-full border-0"
          />
        </div>
      )}

      {/* Native JSON Rendering */}
      {activeBoard?.format === 'json' && activeBoard.data && (
        <>
          {/* Board Header & Notes */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  {activeBoard.type === 'auto-assets' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                      <Sparkles className="h-3 w-3" />
                      本地图集自动聚合
                    </span>
                  )}
                  <h2 className="text-base font-bold text-slate-900">{activeBoard.data.title}</h2>
                </div>
                <div className="flex flex-wrap gap-2 text-xs text-slate-500">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono">
                    ID: {activeBoard.data.product_id}
                  </span>
                  {activeBoard.data.baseline?.price && (
                    <span className="rounded-md bg-rose-50 px-2 py-0.5 font-medium text-rose-700">
                      {activeBoard.data.baseline.price}
                    </span>
                  )}
                  {activeBoard.data.baseline?.ctr && (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5">
                      基线 CTR: {activeBoard.data.baseline.ctr}
                    </span>
                  )}
                  {activeBoard.data.baseline?.cvr && (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5">
                      基线 CVR: {activeBoard.data.baseline.cvr}
                    </span>
                  )}
                </div>
              </div>
              <span className="rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-white">
                {activeBoard.data.cards.length} 张单图
                {activeBoard.data.board_images?.length ? ` · ${activeBoard.data.board_images.length} 张全景看板` : ''}
              </span>
            </div>

            {/* Product Quick Links */}
            <ProductLinks
              productId={activeBoard.data.product_id}
              extraUrls={allSourceExtraUrls}
              notes={activeBoard.data.notes}
            />

            {activeBoard.data.notes && (
              <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-slate-600">
                {activeBoard.data.notes}
              </p>
            )}
          </div>

          {/* Panorama Board Images */}
          {activeBoard.data.board_images && activeBoard.data.board_images.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">同行主图对比全景看板大图</h3>
                <span className="text-[11.5px] text-slate-400">点击大图可进入灯箱全屏预览与翻页</span>
              </div>
              <div className={`grid gap-4 ${activeBoard.data.board_images.length > 1 ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'}`}>
                {activeBoard.data.board_images.map((b, idx) => (
                  <div
                    key={b.image_url}
                    className="group overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                  >
                    <div
                      className="relative cursor-zoom-in overflow-hidden"
                      onClick={() => setLightboxState({ items: boardLightboxItems, index: idx })}
                    >
                      <img
                        src={b.image_url}
                        alt={b.title}
                        className="max-h-[420px] w-full object-contain bg-slate-100 transition duration-300 group-hover:scale-[1.01]"
                        loading="lazy"
                      />
                      <div className="absolute right-3 top-3 rounded-full bg-black/55 p-2 text-white opacity-0 transition group-hover:opacity-100">
                        <ZoomIn className="h-4 w-4" />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-2.5">
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-semibold text-slate-900">{b.title}</div>
                        {b.desc && <div className="truncate text-[11.5px] text-slate-500">{b.desc}</div>}
                      </div>
                      <a
                        href={b.image_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11.5px] font-medium text-indigo-600 hover:bg-indigo-50"
                      >
                        新标签看原图
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3:4 Card Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((card, idx) => {
              const isPicked = selectedCardIds.includes(card.id);
              const badgeCls = BADGE_CLASS[card.badge_color || 'dark'] || BADGE_CLASS.dark;
              return (
                <div
                  key={card.id}
                  className={`flex flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
                    isPicked
                      ? 'border-emerald-500 ring-2 ring-emerald-200'
                      : card.highlight
                        ? 'border-rose-400'
                        : 'border-slate-200'
                  }`}
                >
                  <div
                    className="group relative aspect-[3/4] cursor-zoom-in overflow-hidden bg-slate-100"
                    onClick={() => setLightboxState({ items: cardLightboxItems, index: idx })}
                  >
                    <img
                      src={card.image_url}
                      alt={card.title}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                      loading="lazy"
                    />
                    {card.badge && (
                      <span
                        className={`absolute left-2.5 top-2.5 rounded-md px-2 py-1 text-[11px] font-bold shadow ${badgeCls}`}
                      >
                        {card.badge}
                      </span>
                    )}
                    <button
                      type="button"
                      title="点击放大预览"
                      className="absolute right-2.5 top-2.5 rounded-full bg-black/50 p-1.5 text-white opacity-0 transition group-hover:opacity-100"
                    >
                      <ZoomIn className="h-3.5 w-3.5" />
                    </button>
                    {showPriceOverlay && card.price_text && (
                      <div className="absolute bottom-2.5 left-2.5 flex items-baseline gap-1 rounded-lg bg-gradient-to-r from-rose-600 to-orange-500 px-2.5 py-1 text-white shadow-md">
                        {card.price_sub && (
                          <span className="text-[10px] opacity-90">{card.price_sub}</span>
                        )}
                        <span className="text-[13px] font-bold">{card.price_text}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-medium text-slate-600">
                        {GROUP_LABELS[card.group] || card.group}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleSelect(card.id)}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold transition ${
                          isPicked
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {isPicked ? '已选' : '勾选'}
                      </button>
                    </div>
                    <h3 className="mt-2 text-[13px] font-bold text-slate-900">{card.title}</h3>
                    {card.desc && (
                      <p className="mt-1 flex-1 text-[12px] leading-relaxed text-slate-500">
                        {card.desc}
                      </p>
                    )}
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2">
                      <a
                        href={card.image_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-indigo-600 hover:underline"
                      >
                        打开原图
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      {card.source_url && /^https?:\/\//i.test(card.source_url) && (
                        <a
                          href={card.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:underline"
                        >
                          {card.source_url.includes('1688.com') ? '1688 货源' : '查看来源'}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Competitor table */}
          {activeBoard.data.competitor_table && activeBoard.data.competitor_table.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="mb-3 text-sm font-bold text-slate-900">竞品与货源溯源对照表</h3>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full border-collapse text-left text-[12.5px]">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">店铺 / 供应商</th>
                      <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">类型 / 标题</th>
                      <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">价格</th>
                      <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">销量 / 指标</th>
                      <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">特征与结论</th>
                      <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">来源链接</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeBoard.data.competitor_table.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/70">
                        <td className="px-3.5 py-2.5 font-semibold text-slate-900">{row.shop}</td>
                        <td className="px-3.5 py-2.5 text-slate-600">{row.title}</td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 font-semibold text-rose-600">
                          {row.price}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 text-slate-600">{row.sales}</td>
                        <td className="px-3.5 py-2.5 text-slate-600">{row.feature}</td>
                        <td className="whitespace-nowrap px-3.5 py-2.5">
                          {row.url ? (
                            row.url.startsWith('http') ? (
                              <a
                                href={row.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100"
                              >
                                {row.url.includes('1688.com') ? '1688 货源' : '打开链接'}
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            ) : (
                              <code
                                title={row.url}
                                className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-500"
                              >
                                {row.url.slice(0, 28)}…
                              </code>
                            )
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Prompt annotation bar */}
          <div className="sticky bottom-0 z-10 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-lg backdrop-blur">
            <div className="flex flex-col gap-3 md:flex-row md:items-center">
              <div className="flex items-center gap-2 text-[12.5px] font-semibold text-slate-700 shrink-0">
                <MessageSquarePlus className="h-4 w-4 text-rose-500" />
                <span>已选 {selectedCardIds.length} 张</span>
              </div>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="输入你的修改批注（例如：方案C首图文字再大一点，价格标放右下角避开水印）…"
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13px] focus:border-rose-400 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCopyPrompt}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-slate-800 active:scale-[0.98]"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <ClipboardCopy className="h-4 w-4" />}
                {copied ? '已复制 Prompt' : '一键复制结构化 Prompt'}
              </button>
            </div>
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
