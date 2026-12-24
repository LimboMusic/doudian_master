import { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Calendar,
  ExternalLink,
  Eye,
  FileText,
  Images,
  Link2,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react';
import type {
  AssetProductEntry,
  AssetsIndexResponse,
  DailyDetailResponse,
  DailySummaryResponse,
  LightboxItem,
} from '../types';
import { formatMoney, formatPct } from '../lib/format';
import { renderRichMarkdown } from '../lib/markdown';
import { useRoute } from '../lib/router';
import { useAssetsIndex } from '../hooks/useAssetsIndex';
import { LightboxModal } from '../components/LightboxModal';
import { ProductLinks } from '../components/ProductLinks';

interface Props {
  refreshKey: number;
  onOpenMainImage?: (productId: string) => void;
}

function entryToLightboxItems(entry: AssetProductEntry): LightboxItem[] {
  const out: LightboxItem[] = [];
  const pushAll = (
    list: AssetProductEntry['groups']['candidates'],
    badge: string
  ) => {
    list.forEach((img) => {
      out.push({
        url: img.url,
        title: `${entry.product_name} · ${img.name.replace(/\.[^.]+$/, '')}`,
        desc: `data/${img.rel}`,
        badge,
        fileName: img.name,
      });
    });
  };
  pushAll(entry.groups.candidates, '优化方案');
  pushAll(entry.groups.board, '对比看板');
  pushAll(entry.groups.ours, '原图/旧图');
  pushAll(entry.groups.competitors, '竞品参考');
  return out;
}

function findMatchingAsset(
  row: Record<string, string>,
  assetsIndex: AssetsIndexResponse
): AssetProductEntry | null {
  const directId = String(row['商品ID'] || row['product_id'] || '').trim();
  if (directId && assetsIndex.products[directId]) {
    return assetsIndex.products[directId];
  }
  const name = String(row['商品名称'] || '').trim();
  if (!name) return null;
  for (const entry of Object.values(assetsIndex.products)) {
    const cleanTarget = entry.product_name.replace(/\[.*?\]/g, '').trim();
    const cleanName = name.replace(/（罗盘匹配）/g, '').replace(/\[.*?\]/g, '').trim();
    if (
      cleanTarget &&
      cleanTarget.length >= 6 &&
      (cleanName.includes(cleanTarget.slice(0, 8)) || cleanTarget.includes(cleanName.slice(0, 8)))
    ) {
      return entry;
    }
  }
  return null;
}

export function DailyReportPage({ refreshKey, onOpenMainImage }: Props) {
  const { params, updateQuery } = useRoute();
  const [summaryData, setSummaryData] = useState<DailySummaryResponse | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(() => params.date || '');
  const [detail, setDetail] = useState<DailyDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'exposure' | 'orders' | 'markdown'>('exposure');
  const [lightboxState, setLightboxState] = useState<{ items: LightboxItem[]; index: number } | null>(null);

  const assetsIndex = useAssetsIndex(refreshKey);
  const assetEntries = useMemo(
    () => Object.values(assetsIndex.products).sort((a, b) => b.total - a.total),
    [assetsIndex.products]
  );

  useEffect(() => {
    let cancelled = false;
    setLoading((prev) => (summaryData ? prev : true));
    fetch('/api/daily/summary')
      .then((r) => r.json())
      .then((data: DailySummaryResponse) => {
        if (cancelled) return;
        setSummaryData(data);
        setSelectedDate((cur) => {
          const urlDate = params.date;
          if (urlDate && data.dates.includes(urlDate)) return urlDate;
          if (cur && data.dates.includes(cur)) return cur;
          return data.dates[data.dates.length - 1] || '';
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

  // Sync URL ?date= -> selectedDate (e.g. browser back/forward)
  useEffect(() => {
    if (!summaryData?.dates.length) return;
    if (params.date && summaryData.dates.includes(params.date)) {
      setSelectedDate(params.date);
    }
  }, [params.date, summaryData]);

  // Keep URL ?date= synced once selectedDate is resolved
  useEffect(() => {
    if (!selectedDate) return;
    if (!params.date) {
      updateQuery({ date: selectedDate }, { replace: true });
    }
  }, [selectedDate, params.date, updateQuery]);

  useEffect(() => {
    if (!selectedDate) return;
    let cancelled = false;
    setDetailLoading(true);
    fetch(`/api/daily/${encodeURIComponent(selectedDate)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: DailyDetailResponse | null) => {
        if (!cancelled) setDetail(data);
      })
      .catch(() => {
        if (!cancelled) setDetail(null);
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedDate, refreshKey]);

  const currentSummary = detail?.summary || summaryData?.rows.find((r) => r._date === selectedDate) || null;

  const trend14 = useMemo(() => {
    const rows = summaryData?.rows || [];
    return rows.slice(-14).map((r) => ({
      date: r._date.slice(5),
      fullDate: r._date,
      曝光人数: r._exposure ?? 0,
      点击人数: r._clicks ?? 0,
      实付金额: r._gmv ?? 0,
      总单数: r._orders ?? 0,
      净利: r._netProfit ?? 0,
    }));
  }, [summaryData]);

  const ctr =
    currentSummary &&
    currentSummary._exposure &&
    currentSummary._exposure > 0 &&
    currentSummary._clicks !== null
      ? (currentSummary._clicks / currentSummary._exposure) * 100
      : null;

  const cvr =
    currentSummary &&
    currentSummary._clicks &&
    currentSummary._clicks > 0 &&
    currentSummary._validOrders !== null
      ? (currentSummary._validOrders / currentSummary._clicks) * 100
      : null;

  const renderedMd = useMemo(() => {
    if (!detail?.markdown) return '';
    return renderRichMarkdown(detail.markdown);
  }, [detail?.markdown]);

  const openAssetLightbox = (entry: AssetProductEntry) => {
    const items = entryToLightboxItems(entry);
    if (items.length === 0) return;
    const coverIdx = Math.max(0, items.findIndex((i) => i.url === entry.cover));
    setLightboxState({ items, index: coverIdx });
  };

  if (loading) {
    return <div className="py-16 text-center text-sm text-slate-400">正在加载经营日报数据…</div>;
  }

  if (!summaryData || summaryData.dates.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
        暂未检测到 <code className="rounded bg-slate-100 px-1.5 py-0.5">data/reports/daily_summary.csv</code> 数据
      </div>
    );
  }

  const datesDesc = [...summaryData.dates].reverse();

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      {/* Date toolbar */}
      <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Calendar className="h-4 w-4 text-rose-500" />
            <label className="text-[13px] font-semibold text-slate-700">选择日期</label>
            <select
              value={selectedDate}
              onChange={(e) => {
                const next = e.target.value;
                setSelectedDate(next);
                updateQuery({ date: next }, { replace: true });
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-[13px] font-semibold text-slate-900 focus:border-rose-400 focus:outline-none"
            >
              {datesDesc.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            {detailLoading && <span className="text-xs text-slate-400">加载明细中…</span>}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            {currentSummary?.['体验分'] && (
              <span className="rounded-full bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700">
                体验分 {String(currentSummary['体验分'])}
              </span>
            )}
            {detail?.htmlUrl && (
              <a
                href={detail.htmlUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-medium text-slate-600 hover:bg-slate-50"
              >
                打开原 HTML 日报
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {detail?.mdUrl && (
              <a
                href={detail.mdUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-medium text-slate-600 hover:bg-slate-50"
              >
                原 MD
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {detail?.rawJsonUrl && (
              <a
                href={detail.rawJsonUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-medium text-slate-600 hover:bg-slate-50"
              >
                原始采集 JSON
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>

        {/*当日后台直达链接 */}
        {detail?.sourceLinks && detail.sourceLinks.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 mr-1">
              <Link2 className="h-3 w-3 text-indigo-500" />
              当日后台直达 & 原始数据源：
            </span>
            {detail.sourceLinks.map((sl) => (
              <a
                key={sl.key}
                href={sl.url}
                target="_blank"
                rel="noopener noreferrer"
                title={sl.url}
                className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50/70 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700 transition hover:bg-indigo-100"
              >
                {sl.label}
                <ExternalLink className="h-2.5 w-2.5" />
              </a>
            ))}
          </div>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-6">
        <KpiCard
          label="实付成交额"
          value={formatMoney(currentSummary?._gmv)}
          sub={`有效单 ${currentSummary?._validOrders ?? '—'} / 总单 ${currentSummary?._orders ?? '—'}`}
          accent="slate"
        />
        <KpiCard
          label="全店净利（含未退）"
          value={formatMoney(currentSummary?._netProfit)}
          sub={`毛利 ${formatMoney(currentSummary?._grossProfit)}`}
          accent={
            currentSummary?._netProfit !== null && currentSummary?._netProfit !== undefined
              ? currentSummary._netProfit > 0
                ? 'emerald'
                : currentSummary._netProfit < 0
                  ? 'rose'
                  : 'slate'
              : 'slate'
          }
        />
        <KpiCard
          label="商品曝光人数"
          value={
            currentSummary?._exposure !== null && currentSummary?._exposure !== undefined
              ? currentSummary._exposure.toLocaleString()
              : '—'
          }
          sub={`点击 ${currentSummary?._clicks ?? '—'} 人`}
          accent="indigo"
        />
        <KpiCard
          label="点击率 (CTR)"
          value={formatPct(ctr, 2)}
          sub="点击人数 ÷ 曝光人数"
          accent={ctr !== null && ctr >= 5 ? 'emerald' : 'amber'}
        />
        <KpiCard
          label="自然转化率 (CVR)"
          value={formatPct(cvr, 2)}
          sub="有效单 ÷ 点击人数"
          accent={cvr !== null && cvr >= 10 ? 'emerald' : 'slate'}
        />
        <KpiCard
          label="退款 / 取消单"
          value={`${currentSummary?._refundOrders ?? '—'} 单`}
          sub={`采购成本 ${formatMoney(currentSummary?._cost)}`}
          accent={
            currentSummary?._refundOrders && currentSummary._refundOrders > 0 ? 'rose' : 'slate'
          }
        />
      </div>

      {/* Daily memo */}
      {currentSummary?.['备注'] && (
        <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-[12.5px] leading-relaxed text-amber-900">
          <span className="font-bold">当日经营备注：</span>
          {String(currentSummary['备注'])}
        </div>
      )}

      {/* Local visual assets wall */}
      {assetEntries.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Images className="h-4 w-4 text-rose-500" />
              <h2 className="text-sm font-bold text-slate-900">本地商品视觉素材墙（快捷预览）</h2>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                {assetsIndex.count} 款核心品 · 共 {assetsIndex.totalImages} 张图
              </span>
            </div>
            <span className="text-[11px] text-slate-400">点击缩略图灯箱看全套方案/竞品图</span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {assetEntries.map((entry) => (
              <div
                key={entry.product_id}
                className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-50/60 transition hover:border-rose-300 hover:shadow-md"
              >
                <div
                  className="relative aspect-[3/4] cursor-zoom-in overflow-hidden bg-slate-200"
                  onClick={() => openAssetLightbox(entry)}
                >
                  <img
                    src={entry.cover}
                    alt={entry.product_name}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    loading="lazy"
                  />
                  <span className="absolute right-2 top-2 rounded-full bg-black/65 px-2 py-0.5 text-[10.5px] font-bold text-white">
                    {entry.total} 张
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-1.5 p-2.5 bg-white">
                  <div
                    className="truncate text-[12px] font-bold text-slate-900"
                    title={entry.product_name}
                  >
                    {entry.product_name}
                  </div>
                  <div className="font-mono text-[10px] text-slate-400 truncate">
                    {entry.product_id}
                  </div>
                  <div className="mt-auto flex items-center justify-between gap-1 pt-1">
                    <button
                      type="button"
                      onClick={() => openAssetLightbox(entry)}
                      className="text-[11px] font-medium text-slate-600 hover:text-indigo-600"
                    >
                      看图集
                    </button>
                    {onOpenMainImage && (
                      <button
                        type="button"
                        onClick={() => onOpenMainImage(entry.product_id)}
                        className="rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        主图看板 →
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Charts: 14-day trends */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-indigo-500" />
            <h2 className="text-sm font-bold text-slate-900">近 14 天曝光与点击趋势</h2>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend14} margin={{ top: 5, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#64748b' }} width={46} />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  width={38}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="曝光人数"
                  stroke="#4f46e5"
                  strokeWidth={2.2}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="点击人数"
                  stroke="#f97316"
                  strokeWidth={2}
                  dot={{ r: 2.5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-rose-500" />
            <h2 className="text-sm font-bold text-slate-900">近 14 天实付金额与总单数</h2>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend14} margin={{ top: 5, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#64748b' }} width={46} />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  width={36}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="实付金额"
                  stroke="#e11d48"
                  strokeWidth={2.2}
                  dot={{ r: 3 }}
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="净利"
                  stroke="#10b981"
                  strokeWidth={2}
                  dot={{ r: 2.5 }}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="总单数"
                  stroke="#0ea5e9"
                  strokeDasharray="4 3"
                  strokeWidth={1.8}
                  dot={{ r: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Tabs: Exposure / Orders / Markdown */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50/70 px-4 pt-3">
          <TabButton
            active={activeTab === 'exposure'}
            onClick={() => setActiveTab('exposure')}
            icon={Eye}
            label={`商品曝光 Top 表 (${detail?.exposure.rows.length ?? 0})`}
          />
          <TabButton
            active={activeTab === 'orders'}
            onClick={() => setActiveTab('orders')}
            icon={ShoppingBag}
            label={`当日订单明细 (${detail?.orders.rows.length ?? 0})`}
          />
          <TabButton
            active={activeTab === 'markdown'}
            onClick={() => setActiveTab('markdown')}
            icon={FileText}
            label="日报文字摘要 (.md)"
          />
        </div>

        <div className="p-4">
          {activeTab === 'exposure' && (
            <DataTable
              headers={detail?.exposure.headers || []}
              rows={detail?.exposure.rows || []}
              emptyText="当日暂无商品曝光明细 CSV"
              assetsIndex={assetsIndex}
              onClickAsset={openAssetLightbox}
            />
          )}
          {activeTab === 'orders' && (
            <DataTable
              headers={detail?.orders.headers || []}
              rows={detail?.orders.rows || []}
              emptyText="当日暂无订单明细 CSV"
              assetsIndex={assetsIndex}
              onClickAsset={openAssetLightbox}
            />
          )}
          {activeTab === 'markdown' &&
            (detail?.markdown ? (
              <div
                className="md-body max-w-none"
                dangerouslySetInnerHTML={{ __html: renderedMd }}
              />
            ) : (
              <div className="py-10 text-center text-sm text-slate-400">当日暂无 Markdown 日报文档</div>
            ))}
        </div>
      </div>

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

function KpiCard({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string;
  sub: string;
  accent: 'slate' | 'emerald' | 'rose' | 'indigo' | 'amber';
}) {
  const colorMap = {
    slate: 'text-slate-900',
    emerald: 'text-emerald-600',
    rose: 'text-rose-600',
    indigo: 'text-indigo-600',
    amber: 'text-amber-600',
  };
  return (
    <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3.5 shadow-sm">
      <div className="text-[11.5px] font-medium text-slate-500">{label}</div>
      <div className={`mt-1 text-xl font-bold tracking-tight ${colorMap[accent]}`}>{value}</div>
      <div className="mt-1 truncate text-[11px] text-slate-400">{sub}</div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  icon: Icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: typeof Eye;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-t-lg border-x border-t px-3.5 py-2 text-[12.5px] font-semibold transition ${
        active
          ? 'border-slate-200 bg-white text-slate-900 -mb-px'
          : 'border-transparent text-slate-500 hover:text-slate-800'
      }`}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </button>
  );
}

function DataTable({
  headers,
  rows,
  emptyText,
  assetsIndex,
  onClickAsset,
}: {
  headers: string[];
  rows: Record<string, string>[];
  emptyText: string;
  assetsIndex: AssetsIndexResponse;
  onClickAsset: (entry: AssetProductEntry) => void;
}) {
  if (!headers.length || !rows.length) {
    return <div className="py-10 text-center text-sm text-slate-400">{emptyText}</div>;
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="w-full border-collapse text-left text-[12px]">
        <thead className="bg-slate-50 text-slate-600">
          <tr>
            <th className="whitespace-nowrap border-b border-slate-200 px-3 py-2.5 font-semibold">
              主图 / 快捷操作
            </th>
            {headers.map((h) => (
              <th key={h} className="whitespace-nowrap border-b border-slate-200 px-3 py-2.5 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row, idx) => {
            const asset = findMatchingAsset(row, assetsIndex);
            const pid = String(row['商品ID'] || row['product_id'] || asset?.product_id || '').trim();
            return (
              <tr key={idx} className="hover:bg-slate-50/80">
                <td className="px-3 py-2 align-top">
                  <div className="flex items-start gap-2.5 min-w-[180px]">
                    {asset?.cover ? (
                      <button
                        type="button"
                        onClick={() => onClickAsset(asset)}
                        title={`点击灯箱预览全部 ${asset.total} 张图`}
                        className="group relative h-16 w-12 shrink-0 overflow-hidden rounded-md border border-slate-200 bg-slate-100 shadow-sm"
                      >
                        <img
                          src={asset.cover}
                          alt={asset.product_name}
                          className="h-full w-full object-cover transition duration-200 group-hover:scale-110"
                          loading="lazy"
                        />
                        <span className="absolute bottom-0 right-0 rounded-tl bg-black/65 px-1 text-[9px] font-bold text-white">
                          {asset.total}
                        </span>
                      </button>
                    ) : (
                      <div className="flex h-16 w-12 shrink-0 items-center justify-center rounded-md border border-dashed border-slate-200 bg-slate-50 text-[9.5px] text-slate-300">
                        无图
                      </div>
                    )}
                    <div className="min-w-0 pt-0.5">
                      {pid ? (
                        <ProductLinks productId={pid} compact />
                      ) : (
                        <span className="text-[11px] text-slate-300">—</span>
                      )}
                    </div>
                  </div>
                </td>
                {headers.map((h) => (
                  <td
                    key={h}
                    className={`px-3 py-2 align-top text-slate-700 ${
                      h.includes('商品名称') || h.includes('备注') ? 'min-w-[200px] max-w-[340px]' : 'whitespace-nowrap'
                    }`}
                  >
                    {row[h] || '—'}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
