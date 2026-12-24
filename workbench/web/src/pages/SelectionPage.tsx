import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardCopy,
  Compass,
  ExternalLink,
  FileJson,
  FileText,
  FolderOpen,
  Layers,
  Search,
  Sparkles,
  Store,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import type {
  CompetitorPoolShop,
  CompetitorSnapshotFile,
  LightboxItem,
  MobileCandidateShop,
  SelectionBatchListItem,
  SelectionItem,
  SelectionListResponse,
  SelectionReason,
} from '../types';
import { copyToClipboard } from '../lib/format';
import { matchesBatch, useRoute } from '../lib/router';
import { LightboxModal } from '../components/LightboxModal';
import { ProductLinks } from '../components/ProductLinks';

interface Props {
  refreshKey: number;
}

type SubView = 'batches' | 'competitors';

const DECISION_STYLE: Record<string, string> = {
  优先找货: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  看成本: 'border-amber-200 bg-amber-50 text-amber-700',
  暂缓: 'border-slate-200 bg-slate-100 text-slate-600',
};

const REASON_TAG_STYLE: Record<string, string> = {
  强: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  优: 'bg-sky-100 text-sky-800 border-sky-200',
  稳: 'bg-slate-100 text-slate-700 border-slate-200',
  需关注: 'bg-amber-100 text-amber-800 border-amber-200',
};

const TIER_STYLE = (tier?: string) => {
  const t = (tier || '').toUpperCase();
  if (t.startsWith('S')) return 'border-rose-200 bg-rose-50 text-rose-700';
  if (t.startsWith('A')) return 'border-amber-200 bg-amber-50 text-amber-700';
  if (t.startsWith('B')) return 'border-sky-200 bg-sky-50 text-sky-700';
  return 'border-slate-200 bg-slate-100 text-slate-600';
};

function extractProductIdFromUrl(url?: string | null): string {
  if (!url) return '';
  const m =
    url.match(/[?&](?:id|product_id)=(\d{15,22})/i) ||
    url.match(/promotionDetail\/(\d{15,22})/i);
  return m ? m[1] : '';
}

function renderRichText(text?: string | null) {
  if (!text) return null;
  const parts: Array<{ type: 'text' | 'link'; label: string; url?: string }> = [];
  const regex = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|(https?:\/\/[^\s)）》"'，,；;<>]+)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: 'text', label: text.slice(lastIndex, match.index) });
    }
    if (match[1] && match[2]) {
      parts.push({ type: 'link', label: match[1], url: match[2] });
    } else if (match[3]) {
      const cleaned = match[3].replace(/[.,;:!?。；，、】]+$/, '');
      parts.push({ type: 'link', label: cleaned, url: cleaned });
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < text.length) {
    parts.push({ type: 'text', label: text.slice(lastIndex) });
  }
  return parts.map((p, idx) =>
    p.type === 'link' && p.url ? (
      <a
        key={idx}
        href={p.url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-0.5 font-medium text-indigo-600 underline decoration-indigo-200 underline-offset-2 hover:text-indigo-800"
      >
        <span>{p.label}</span>
        <ExternalLink className="h-3 w-3 shrink-0" />
      </a>
    ) : (
      <span key={idx}>{p.label}</span>
    )
  );
}

function LinkPill({
  label,
  url,
  tone = 'slate',
}: {
  label: string;
  url?: string | null;
  tone?: 'orange' | 'blue' | 'amber' | 'indigo' | 'emerald' | 'slate';
}) {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  const tones = {
    orange: 'border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100',
    blue: 'border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100',
    amber: 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100',
    indigo: 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100',
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100',
    slate: 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100',
  };
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title={url}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition ${tones[tone]}`}
    >
      <span>{label}</span>
      <ExternalLink className="h-2.5 w-2.5 shrink-0" />
    </a>
  );
}

function parseCompTabParam(tab?: string): 'pool' | 'mobile' | 'snapshots' {
  if (tab === 'candidates' || tab === 'mobile') return 'mobile';
  if (tab === 'snapshots') return 'snapshots';
  return 'pool';
}

function toCompTabParam(tab: 'pool' | 'mobile' | 'snapshots'): 'pools' | 'candidates' | 'snapshots' {
  if (tab === 'mobile') return 'candidates';
  if (tab === 'snapshots') return 'snapshots';
  return 'pools';
}

function getBatchUrlParam(batch: SelectionBatchListItem): string {
  const relNorm = (batch.rel || batch.id || '').replace(/\\/g, '/');
  const parts = relNorm.split('/').filter(Boolean);
  if (parts.length >= 2 && /^selection\.json$/i.test(parts[parts.length - 1])) {
    return parts[parts.length - 2];
  }
  return batch.id;
}

export function SelectionPage({ refreshKey }: Props) {
  const { params, updateQuery } = useRoute();
  const [data, setData] = useState<SelectionListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [subView, setSubView] = useState<SubView>(() =>
    params.view === 'competitors' ? 'competitors' : 'batches'
  );
  const [selectedBatchId, setSelectedBatchId] = useState('');

  // Prompt selection state for batches
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [itemNote, setItemNote] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  // Competitor view state
  const [compSubTab, setCompSubTab] = useState<'pool' | 'mobile' | 'snapshots'>(() =>
    parseCompTabParam(params.tab)
  );
  const [compSearch, setCompSearch] = useState('');
  const [compTier, setCompTier] = useState('ALL');
  const [checkedShops, setCheckedShops] = useState<Record<string, boolean>>({});

  // Collapsible sections
  const [openImaRounds, setOpenImaRounds] = useState<Record<number, boolean>>({ 0: true, 1: true });
  const [lightboxState, setLightboxState] = useState<{ items: LightboxItem[]; index: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/selection/list')
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return (await r.json()) as SelectionListResponse;
      })
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setError('');
        setSelectedBatchId((cur) => {
          if (params.batch) {
            const match = res.batches.find((b) => matchesBatch(b, params.batch));
            if (match) return match.id;
          }
          if (cur && res.batches.some((b) => b.id === cur)) return cur;
          return res.batches[0]?.id || '';
        });
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || '加载选品数据失败');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  // Sync URL ?view= / ?tab= / ?batch= -> state (e.g. browser back/forward)
  useEffect(() => {
    if (params.view === 'competitors' || params.view === 'batches') {
      setSubView(params.view);
    }
  }, [params.view]);

  useEffect(() => {
    if (params.tab) {
      setCompSubTab(parseCompTabParam(params.tab));
    }
  }, [params.tab]);

  useEffect(() => {
    if (!params.batch || !data?.batches.length) return;
    const match = data.batches.find((b) => matchesBatch(b, params.batch));
    if (match) setSelectedBatchId(match.id);
  }, [params.batch, data]);

  const switchToBatches = () => {
    setSubView('batches');
    const bParam = activeBatch ? getBatchUrlParam(activeBatch) : null;
    updateQuery({ view: 'batches', tab: null, batch: bParam }, { replace: true });
  };

  const switchToCompetitors = (tab?: 'pool' | 'mobile' | 'snapshots') => {
    const nextTab = tab ?? compSubTab;
    setSubView('competitors');
    setCompSubTab(nextTab);
    updateQuery({ view: 'competitors', batch: null, tab: toCompTabParam(nextTab) }, { replace: true });
  };

  const activeBatch: SelectionBatchListItem | null = useMemo(() => {
    if (!data?.batches.length) return null;
    return data.batches.find((b) => b.id === selectedBatchId) || data.batches[0];
  }, [data, selectedBatchId]);

  const triggerCopy = async (key: string, text: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((c) => (c === key ? '' : c)), 2000);
    }
  };

  const buildStartSelectionPrompt = () => {
    return [
      '请按 `.agents/skills/doudian-product-selection/SKILL.md` 启动新一轮多 Subagent 并行选品：',
      '- 目标：抱抱玩具屋，毛绒布艺类商品卡为主（≥51%），优先瞄准 ¥35～60 中客单白牌/送礼场景款；',
      '- 请并行派发 2～4 套不同方案（如方案 1 蝉妈妈双榜、方案 2 罗盘飙升榜+蓝海词、方案 3 真机新品标洗流、方案 7 竞店快照 Diff）；',
      '- 完成后把 `selection.json` 和无隐私截图落盘到 `data/reports/competitor/YYYY-MM-DD_选品/selection.json`，并在每款入选品里附带 10+ 维度 `reasons`、全套直达链接（蝉妈妈 / 抖音 C端 / 1688 首选+备源）与老杨 ima 两轮复核，工作台会自动实时渲染。',
    ].join('\n');
  };

  const buildCheckedItemsPrompt = (mode: 'upload' | 'rerun') => {
    const batch = activeBatch;
    const selected = (batch?.data?.items || []).filter((it) => checkedItems[it.name]);
    if (mode === 'rerun') {
      const lines = [
        '请按 `.agents/skills/doudian-product-selection/SKILL.md` 启动新一轮多 Subagent 并行选品。',
      ];
      if (selected.length > 0) {
        lines.push('上一轮重点参考/延续以下款方向：');
        selected.forEach((it) => {
          lines.push(`- ${it.name}${it.price ? `（对标价 ¥${it.price}）` : ''}${it.cmm ? ` | 蝉妈妈: ${it.cmm}` : ''}`);
        });
      }
      if (itemNote.trim()) lines.push(`补充要求：${itemNote.trim()}`);
      return lines.join('\n');
    }

    const lines = [
      `以下 ${selected.length} 款选品已勾选，请结合 \`.agents/skills/xiaofeng-uploader/SKILL.md\` 与 \`.agents/skills/doudian-pricing/SKILL.md\` 执行下一步上货/初次定价调研（只存草稿，绝不误发布）：`,
    ];
    selected.forEach((it, idx) => {
      lines.push(
        `${idx + 1}. **${it.name}**（对标店：${it.shop || '—'}｜售价：${it.price ? `¥${it.price}` : '待核'}）`
      );
      if (it.cmm) lines.push(`   - 蝉妈妈：${it.cmm}`);
      if (it.dy) lines.push(`   - 抖音C端：${it.dy}`);
      if (it.supply_url) lines.push(`   - 1688首选：${it.supply_url}`);
      (it.extra_links || []).forEach((el) => {
        if (el?.url) lines.push(`   - ${el.label || '备源'}：${el.url}`);
      });
    });
    if (itemNote.trim()) lines.push(`\n用户批注：${itemNote.trim()}`);
    return lines.join('\n');
  };

  const buildCompetitorDiffPrompt = () => {
    const names = Object.entries(checkedShops)
      .filter(([, v]) => v)
      .map(([k]) => k);
    return [
      '请按 `.agents/skills/doudian-product-selection/SKILL.md` 的「方案 7：竞店每日 L1+L2 快照 Diff 找品法」执行巡检：',
      names.length > 0
        ? `- 重点检查以下勾选竞店（共 ${names.length} 家）：${names.join('、')}`
        : '- 检查当前竞店池内全部 S/A 级核心竞店与重点盯防店；',
      '- L1 网页端采集最新商品快照存入 `data/competitor_snapshots/YYYY-MM-DD/<店名>.json` 并运行 diff 脚本；',
      '- 命中新上架或销量异动的单品，派发 L2 真机核价、评价率与底部「生产厂家」；',
      '- 若发现值得跟的款，汇总写入 `data/reports/competitor/YYYY-MM-DD_选品/selection.json`。',
    ].join('\n');
  };

  const poolFile = data?.competitorPools?.[0] || null;
  const mobileFile = data?.mobileCandidates?.[0] || null;
  const snapshots: CompetitorSnapshotFile[] = data?.snapshots || [];

  const allPoolShops: CompetitorPoolShop[] = useMemo(() => {
    if (!poolFile?.data) return [];
    const core = (poolFile.data.core_shops || []).map((s) => ({ ...s, tier: s.tier || 'S' }));
    const obs = (poolFile.data.observe_shops || []).map((s) => ({ ...s, tier: s.tier || 'C' }));
    return [...core, ...obs];
  }, [poolFile]);

  const filteredPoolShops = useMemo(() => {
    const q = compSearch.trim().toLowerCase();
    return allPoolShops.filter((s) => {
      if (compTier !== 'ALL' && !(s.tier || '').toUpperCase().startsWith(compTier)) return false;
      if (!q) return true;
      const hay = [
        s.shop_name,
        s.shop_scale,
        s.top_product?.title,
        s.other_products_summary,
        ...(s.top_product?.tags || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [allPoolShops, compSearch, compTier]);

  const filteredMobileShops: MobileCandidateShop[] = useMemo(() => {
    const q = compSearch.trim().toLowerCase();
    return (mobileFile?.data?.shops || []).filter((s) => {
      if (compTier !== 'ALL' && !(s.tier || '').toUpperCase().startsWith(compTier)) return false;
      if (!q) return true;
      const hay = [
        s.shop_name,
        s.white_label_check,
        s.structure_fit,
        s.hero_product?.title,
        ...(s.hero_product?.labels || []),
        ...(s.top_products_by_sales || []).map((p) => p.title),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [mobileFile, compSearch, compTier]);

  const filteredSnapshots = useMemo(() => {
    const q = compSearch.trim().toLowerCase();
    return snapshots.filter((snap) => {
      if (!q) return true;
      const hay = [
        snap.shop_name,
        snap.date,
        snap.shop_meta?.style,
        snap.shop_meta?.status,
        ...snap.products.map((p) => `${p.title} ${p.sales_raw || ''} ${p.ip_note || ''}`),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [snapshots, compSearch]);

  const openGallery = (gallery: LightboxItem[], index: number) => {
    if (!gallery.length) return;
    setLightboxState({ items: gallery, index: Math.max(0, Math.min(index, gallery.length - 1)) });
  };

  const renderItemGallery = (item: SelectionItem): LightboxItem[] => {
    const out: LightboxItem[] = [];
    if (item.image) {
      out.push({
        url: item.image,
        title: item.name,
        badge: item.decision || '候选主图',
        desc: `对标店：${item.shop || '—'} · 售价：${item.price ? `¥${item.price}` : '待核'}`,
        sourceUrl: item.cmm || item.dy,
      });
    }
    (item.screenshots || []).forEach((sc) => {
      if (!sc.src) return;
      out.push({
        url: sc.src,
        title: `${item.name} · ${sc.label}`,
        badge: sc.type === 'phone' ? '真机截图' : '网页截图',
        desc: sc.meta,
        sourceUrl: sc.url || item.cmm,
      });
    });
    return out;
  };

  const selectedItemCount = Object.values(checkedItems).filter(Boolean).length;
  const selectedShopCount = Object.values(checkedShops).filter(Boolean).length;

  if (loading && !data) {
    return (
      <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white text-sm text-slate-500">
        正在扫描选品批次、竞店池与每日快照…
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        读取 `/api/selection/list` 失败：{error}
      </div>
    );
  }

  const batches = data?.batches || [];

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      {/* Header switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={switchToBatches}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[13px] font-semibold transition ${
              subView === 'batches'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            <span>选品批次看板</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10.5px] ${
                subView === 'batches' ? 'bg-white/20 text-white' : 'bg-white text-slate-600'
              }`}
            >
              {batches.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => switchToCompetitors()}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[13px] font-semibold transition ${
              subView === 'competitors'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            <Store className="h-4 w-4" />
            <span>竞店池 &amp; 真机候选 / 每日快照</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10.5px] ${
                subView === 'competitors' ? 'bg-white/20 text-white' : 'bg-white text-slate-600'
              }`}
            >
              {allPoolShops.length + snapshots.length}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => triggerCopy('start-sel', buildStartSelectionPrompt())}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-[12px] font-semibold text-indigo-700 transition hover:bg-indigo-100"
          >
            {copiedKey === 'start-sel' ? <Check className="h-3.5 w-3.5" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
            <span>{copiedKey === 'start-sel' ? '已复制启动选品 Prompt' : '复制新一轮并行选品 Prompt'}</span>
          </button>
        </div>
      </div>

      {/* ========================= VIEW A: 选品批次看板 ========================= */}
      {subView === 'batches' && (
        <div className="space-y-5">
          {batches.length === 0 ? (
            <div className="space-y-5">
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-sm">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                  <Compass className="h-6 w-6" />
                </div>
                <h2 className="mt-3 text-base font-bold text-slate-900">尚未生成本轮 selection.json</h2>
                <p className="mx-auto mt-1.5 max-w-2xl text-[13px] leading-relaxed text-slate-500">
                  将选品 Skill 产出的 <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[12px] text-slate-700">selection.json</code>{' '}
                  与商品图片放入{' '}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[12px] text-slate-700">
                    data/reports/competitor/YYYY-MM-DD_选品/selection.json
                  </code>{' '}
                  （或 <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[12px] text-slate-700">data/reports/selection/</code>），工作台将通过 SSE 自动实时渲染图文卡片、10+ 维度理由、淘汰证据表与老杨 ima 复核。
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => triggerCopy('empty-start', buildStartSelectionPrompt())}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-[13px] font-semibold text-white shadow-sm transition hover:bg-slate-800"
                  >
                    {copiedKey === 'empty-start' ? <Check className="h-4 w-4" /> : <ClipboardCopy className="h-4 w-4" />}
                    <span>{copiedKey === 'empty-start' ? '已复制启动 Prompt' : '一键复制启动选品 Prompt'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => switchToCompetitors()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-[13px] font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    <Store className="h-4 w-4" />
                    <span>查看现有竞店池（{allPoolShops.length} 店 / {snapshots.length} 快照）</span>
                  </button>
                </div>
              </div>

              {/* Preview summary of real existing data */}
              <div className="grid gap-4 md:grid-cols-3">
                <button
                  type="button"
                  onClick={() => switchToCompetitors('pool')}
                  className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-indigo-300"
                >
                  <div className="text-xs font-medium text-slate-500">核心竞店池</div>
                  <div className="mt-1 text-2xl font-bold text-slate-900">{allPoolShops.length} 家</div>
                  <div className="mt-1 truncate text-[12px] text-slate-500">
                    最新：{poolFile?.name || '暂无'}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => switchToCompetitors('mobile')}
                  className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-indigo-300"
                >
                  <div className="text-xs font-medium text-slate-500">真机候选门店</div>
                  <div className="mt-1 text-2xl font-bold text-slate-900">
                    {mobileFile?.data?.shops?.length || 0} 家
                  </div>
                  <div className="mt-1 truncate text-[12px] text-slate-500">
                    最新：{mobileFile?.name || '暂无'}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => switchToCompetitors('snapshots')}
                  className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-indigo-300"
                >
                  <div className="text-xs font-medium text-slate-500">每日竞店快照 JSON</div>
                  <div className="mt-1 text-2xl font-bold text-slate-900">{snapshots.length} 份</div>
                  <div className="mt-1 truncate text-[12px] text-slate-500">
                    最新日期：{snapshots[0]?.date || '暂无'}
                  </div>
                </button>
              </div>
            </div>
          ) : (
            activeBatch?.data && (
              <>
                {/* Batch selector & links */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="text-xs font-semibold text-slate-500">选品批次</label>
                    <select
                      value={activeBatch.id}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setSelectedBatchId(nextId);
                        setCheckedItems({});
                        const chosen = batches.find((b) => b.id === nextId);
                        updateQuery(
                          { view: 'batches', batch: chosen ? getBatchUrlParam(chosen) : nextId, tab: null },
                          { replace: true }
                        );
                      }}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[13px] font-medium text-slate-800 outline-none focus:border-indigo-400"
                    >
                      {batches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.date ? `[${b.date}] ` : ''}
                          {b.title}（入选 {b.data?.items?.length || 0} / 淘汰 {b.data?.rejected?.length || 0}）
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={activeBatch.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11.5px] font-medium text-slate-600 hover:bg-slate-50"
                    >
                      <FileJson className="h-3.5 w-3.5" />
                      selection.json
                    </a>
                    {activeBatch.reportMdUrl && (
                      <a
                        href={activeBatch.reportMdUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11.5px] font-medium text-slate-600 hover:bg-slate-50"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        report.md
                      </a>
                    )}
                    {activeBatch.indexHtmlUrl && (
                      <a
                        href={activeBatch.indexHtmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11.5px] font-medium text-slate-600 hover:bg-slate-50"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        离线 HTML
                      </a>
                    )}
                  </div>
                </div>

                {/* KPI overview */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="text-[11.5px] font-medium text-slate-500">榜单扫描记录 (rows)</div>
                    <div className="mt-1 text-2xl font-bold text-slate-900">{activeBatch.data.rows ?? '—'}</div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="text-[11.5px] font-medium text-slate-500">去重商品数 (unique)</div>
                    <div className="mt-1 text-2xl font-bold text-slate-900">{activeBatch.data.unique ?? '—'}</div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="text-[11.5px] font-medium text-slate-500">深查商品数 (deep)</div>
                    <div className="mt-1 text-2xl font-bold text-indigo-700">{activeBatch.data.deep ?? '—'}</div>
                  </div>
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-sm">
                    <div className="text-[11.5px] font-medium text-emerald-700">最终入选数</div>
                    <div className="mt-1 text-2xl font-bold text-emerald-700">{activeBatch.data.items.length}</div>
                  </div>
                  <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4 shadow-sm">
                    <div className="text-[11.5px] font-medium text-rose-700">淘汰证据数</div>
                    <div className="mt-1 text-2xl font-bold text-rose-700">
                      {activeBatch.data.rejected?.length || 0}
                    </div>
                  </div>
                </div>

                {/* Scope / Next / Limits */}
                <div className="grid gap-4 lg:grid-cols-3">
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="text-xs font-bold text-slate-700">调研范围 (scope)</div>
                    <div className="mt-1.5 text-[12.5px] leading-relaxed text-slate-600">
                      {activeBatch.data.scope || '—'}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
                    <div className="text-xs font-bold text-emerald-800">今晚优先找哪两款 (next)</div>
                    <div className="mt-1.5 text-[12.5px] leading-relaxed text-emerald-900">
                      {renderRichText(activeBatch.data.next) || '—'}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>数据局限与缺口 (limits)</span>
                    </div>
                    <div className="mt-1.5 text-[12.5px] leading-relaxed text-amber-900">
                      {renderRichText(activeBatch.data.limits) || '—'}
                    </div>
                  </div>
                </div>

                {/* Sticky batch action bar for checked items */}
                <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
                  <span className="text-[12.5px] font-semibold text-slate-700">
                    已勾选 <span className="text-indigo-600">{selectedItemCount}</span> 款候选
                  </span>
                  <input
                    type="text"
                    value={itemNote}
                    onChange={(e) => setItemNote(e.target.value)}
                    placeholder="批注（例如：先做 25cm 礼袋款、重点核 1688 揽收率…）"
                    className="min-w-[240px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[12.5px] outline-none focus:border-indigo-400"
                  />
                  <button
                    type="button"
                    disabled={selectedItemCount === 0}
                    onClick={() => triggerCopy('checked-upload', buildCheckedItemsPrompt('upload'))}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-[12px] font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {copiedKey === 'checked-upload' ? <Check className="h-3.5 w-3.5" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
                    <span>{copiedKey === 'checked-upload' ? '已复制' : '复制去上货 / 初次定价 Prompt'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerCopy('checked-rerun', buildCheckedItemsPrompt('rerun'))}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    {copiedKey === 'checked-rerun' ? <Check className="h-3.5 w-3.5" /> : <Compass className="h-3.5 w-3.5" />}
                    <span>{copiedKey === 'checked-rerun' ? '已复制' : '复制新一轮并行选品 Prompt'}</span>
                  </button>
                </div>

                {/* Candidate summary table */}
                {activeBatch.data.items.length > 0 && (
                  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="border-b border-slate-100 px-4 py-3 text-[13px] font-bold text-slate-800">
                      候选品总表（{activeBatch.data.items.length} 款）
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[920px] border-collapse text-left text-[12.5px]">
                        <thead className="bg-slate-50 text-[11.5px] font-semibold text-slate-500">
                          <tr>
                            <th className="w-10 px-3 py-2.5 text-center">选</th>
                            <th className="px-3 py-2.5">商品</th>
                            <th className="px-3 py-2.5">对标店</th>
                            <th className="px-3 py-2.5">结论</th>
                            <th className="px-3 py-2.5">销量 / 卡占</th>
                            <th className="px-3 py-2.5">对标价</th>
                            <th className="px-3 py-2.5">一键直达链接</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {activeBatch.data.items.map((item, idx) => {
                            const gallery = renderItemGallery(item);
                            return (
                              <tr key={`${item.name}-${idx}`} className="hover:bg-slate-50/70">
                                <td className="px-3 py-2.5 text-center">
                                  <input
                                    type="checkbox"
                                    checked={!!checkedItems[item.name]}
                                    onChange={(e) =>
                                      setCheckedItems((prev) => ({
                                        ...prev,
                                        [item.name]: e.target.checked,
                                      }))
                                    }
                                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                                  />
                                </td>
                                <td className="px-3 py-2.5">
                                  <div className="flex items-center gap-2.5">
                                    {item.image ? (
                                      <button
                                        type="button"
                                        onClick={() => openGallery(gallery, 0)}
                                        className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
                                      >
                                        <img
                                          src={item.image}
                                          alt={item.name}
                                          className="h-full w-full object-contain"
                                        />
                                      </button>
                                    ) : null}
                                    <a
                                      href={`#sel-card-${idx}`}
                                      className="font-semibold text-slate-900 hover:text-indigo-600"
                                    >
                                      {item.name}
                                    </a>
                                  </div>
                                </td>
                                <td className="px-3 py-2.5 text-slate-600">{item.shop || '—'}</td>
                                <td className="px-3 py-2.5">
                                  <span
                                    className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                                      DECISION_STYLE[item.decision || ''] ||
                                      'border-slate-200 bg-slate-100 text-slate-600'
                                    }`}
                                  >
                                    {item.decision || '待定'}
                                  </span>
                                </td>
                                <td className="px-3 py-2.5 text-slate-700">
                                  <div>{item.sales || '—'}</div>
                                  {item.share && (
                                    <div className="text-[11px] text-slate-400">卡占 {item.share}</div>
                                  )}
                                </td>
                                <td className="px-3 py-2.5 font-semibold text-rose-600">
                                  {item.price ? `¥${item.price}` : '待核'}
                                </td>
                                <td className="px-3 py-2.5">
                                  <div className="flex flex-wrap gap-1">
                                    <LinkPill label="蝉妈妈" url={item.cmm} tone="orange" />
                                    <LinkPill label="抖音C端" url={item.dy} tone="blue" />
                                    <LinkPill label="1688首选" url={item.supply_url} tone="amber" />
                                    {(item.extra_links || []).slice(0, 2).map((el, i) => (
                                      <LinkPill
                                        key={i}
                                        label={el.label || `外链${i + 1}`}
                                        url={el.url}
                                        tone="slate"
                                      />
                                    ))}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Detailed cards */}
                <div className="space-y-5">
                  {activeBatch.data.items.map((item, idx) => {
                    const gallery = renderItemGallery(item);
                    const pid = extractProductIdFromUrl(item.dy);
                    const reasons: SelectionReason[] = Array.isArray(item.reasons) ? item.reasons : [];
                    return (
                      <section
                        key={`card-${item.name}-${idx}`}
                        id={`sel-card-${idx}`}
                        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                      >
                        {/* Top row */}
                        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
                          <div className="flex items-start gap-3">
                            <input
                              type="checkbox"
                              checked={!!checkedItems[item.name]}
                              onChange={(e) =>
                                setCheckedItems((prev) => ({
                                  ...prev,
                                  [item.name]: e.target.checked,
                                }))
                              }
                              className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600"
                            />
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-md bg-slate-900 px-1.5 py-0.5 text-[10.5px] font-bold text-white">
                                  #{idx + 1}
                                </span>
                                <h3 className="text-[16px] font-bold text-slate-900">{item.name}</h3>
                                <span
                                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                                    DECISION_STYLE[item.decision || ''] ||
                                    'border-slate-200 bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {item.decision || '待定'}
                                </span>
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-3 text-[12px] text-slate-500">
                                <span>对标店：{item.shop || '—'}</span>
                                <span>售价：{item.price ? <strong className="text-rose-600">¥{item.price}</strong> : '待核'}</span>
                                <span>销量：{item.sales || '—'}</span>
                                <span>卡占：{item.share || '—'}</span>
                                {item.cards && <span>卡销量：{item.cards}</span>}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <LinkPill label="蝉妈妈主链" url={item.cmm} tone="orange" />
                            <LinkPill label="抖音 C端" url={item.dy} tone="blue" />
                            <LinkPill label="1688 首选" url={item.supply_url} tone="amber" />
                            {(item.extra_links || []).map((el, i) => (
                              <LinkPill
                                key={i}
                                label={el.label || `扩展链接${i + 1}`}
                                url={el.url}
                                tone="slate"
                              />
                            ))}
                          </div>
                        </div>

                        {pid && (
                          <div className="mt-2.5 flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-medium text-slate-400">快捷直达：</span>
                            <ProductLinks productId={pid} sourceUrl={item.supply_url} compact />
                          </div>
                        )}

                        {/* Media + Core narrative */}
                        <div className="mt-4 grid gap-5 lg:grid-cols-[320px_1fr]">
                          {/* Image & screenshots */}
                          <div className="space-y-2.5">
                            {item.image ? (
                              <button
                                type="button"
                                onClick={() => openGallery(gallery, 0)}
                                className="group relative block w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2"
                              >
                                <img
                                  src={item.image}
                                  alt={item.name}
                                  className="mx-auto max-h-72 w-full object-contain"
                                />
                                <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-slate-900/75 px-2 py-0.5 text-[10.5px] text-white opacity-90 group-hover:bg-slate-900">
                                  <ZoomIn className="h-3 w-3" />
                                  放大查看
                                </span>
                              </button>
                            ) : (
                              <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-400">
                                暂无主图
                              </div>
                            )}

                            {(item.screenshots || []).length > 0 && (
                              <div className="grid grid-cols-2 gap-2">
                                {(item.screenshots || []).map((sc, sIdx) => {
                                  const gIdx = item.image ? sIdx + 1 : sIdx;
                                  return (
                                    <button
                                      key={sIdx}
                                      type="button"
                                      onClick={() => openGallery(gallery, gIdx)}
                                      className="group overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-1 text-left transition hover:border-indigo-300"
                                    >
                                      <img
                                        src={sc.src}
                                        alt={sc.label}
                                        className="h-24 w-full object-contain"
                                      />
                                      <div className="mt-1 truncate text-[10.5px] font-medium text-slate-600">
                                        {sc.label}
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          {/* Evidence / Why / Peer / Supply / Reconsider / Days */}
                          <div className="space-y-3.5 text-[12.5px] leading-relaxed">
                            {item.evidence && (
                              <div className="rounded-xl bg-slate-50 p-3">
                                <div className="text-[11px] font-bold text-slate-500">核心数据证据 (evidence)</div>
                                <div className="mt-1 text-slate-800">{renderRichText(item.evidence)}</div>
                              </div>
                            )}

                            <div className="grid gap-3 md:grid-cols-2">
                              {item.why && (
                                <div className="rounded-xl border border-slate-100 bg-white p-3">
                                  <div className="text-[11px] font-bold text-slate-500">购买理由与反证 (why)</div>
                                  <div className="mt-1 text-slate-700">{renderRichText(item.why)}</div>
                                </div>
                              )}
                              {item.peer && (
                                <div className="rounded-xl border border-slate-100 bg-white p-3">
                                  <div className="text-[11px] font-bold text-slate-500">跨店对标 (peer)</div>
                                  <div className="mt-1 text-slate-700">{renderRichText(item.peer)}</div>
                                </div>
                              )}
                              {item.supply && (
                                <div className="rounded-xl border border-amber-100 bg-amber-50/40 p-3">
                                  <div className="text-[11px] font-bold text-amber-800">1688 货源与成本 (supply)</div>
                                  <div className="mt-1 text-slate-700">{renderRichText(item.supply)}</div>
                                </div>
                              )}
                              {item.reconsider && (
                                <div className="rounded-xl border border-rose-100 bg-rose-50/40 p-3">
                                  <div className="text-[11px] font-bold text-rose-700">放弃 / 改判条件 (reconsider)</div>
                                  <div className="mt-1 text-slate-700">{renderRichText(item.reconsider)}</div>
                                </div>
                              )}
                            </div>

                            {/* Daily sales table */}
                            {Array.isArray(item.days) && item.days.length > 0 && (
                              <div className="overflow-hidden rounded-xl border border-slate-200">
                                <div className="bg-slate-50 px-3 py-1.5 text-[11px] font-bold text-slate-500">
                                  逐日销量走势
                                </div>
                                <div className="overflow-x-auto">
                                  <table className="w-full text-left text-[12px]">
                                    <thead className="border-b border-slate-100 bg-white text-[11px] text-slate-400">
                                      <tr>
                                        <th className="px-3 py-1.5">日期</th>
                                        <th className="px-3 py-1.5">浏览/曝光</th>
                                        <th className="px-3 py-1.5">销量档位</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                      {item.days.map((row, rIdx) => (
                                        <tr key={rIdx}>
                                          <td className="px-3 py-1.5 font-mono text-slate-700">{row[0]}</td>
                                          <td className="px-3 py-1.5 text-slate-600">{row[1]}</td>
                                          <td className="px-3 py-1.5 font-medium text-slate-800">{row[2]}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* 10+ Reasons grid */}
                        {reasons.length > 0 && (
                          <div className="mt-4 border-t border-slate-100 pt-4">
                            <div className="mb-2.5 flex items-center gap-2 text-[12.5px] font-bold text-slate-800">
                              <Layers className="h-4 w-4 text-indigo-500" />
                              <span>多维度选择理由（{reasons.length} 维）</span>
                            </div>
                            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                              {reasons.map((r, rIdx) => (
                                <div
                                  key={rIdx}
                                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[12px] font-bold text-slate-800">{r.dim}</span>
                                    <span
                                      className={`rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${
                                        REASON_TAG_STYLE[r.tag] ||
                                        'border-slate-200 bg-slate-100 text-slate-600'
                                      }`}
                                    >
                                      {r.tag}
                                    </span>
                                  </div>
                                  <div className="mt-1.5 text-[11.5px] leading-relaxed text-slate-600">
                                    {renderRichText(r.detail)}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Bottom links repeat */}
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <LinkPill label="蝉妈妈主链" url={item.cmm} tone="orange" />
                            <LinkPill label="抖音 C端" url={item.dy} tone="blue" />
                            <LinkPill label="1688 首选" url={item.supply_url} tone="amber" />
                            {(item.extra_links || []).map((el, i) => (
                              <LinkPill key={i} label={el.label || `外链${i + 1}`} url={el.url} tone="slate" />
                            ))}
                          </div>
                          {pid && (
                            <span className="font-mono text-[11px] text-slate-400">ID: {pid}</span>
                          )}
                        </div>
                      </section>
                    );
                  })}
                </div>

                {/* Rejected table */}
                {Array.isArray(activeBatch.data.rejected) && activeBatch.data.rejected.length > 0 && (
                  <div className="overflow-hidden rounded-2xl border border-rose-200/80 bg-white shadow-sm">
                    <div className="flex items-center gap-2 border-b border-rose-100 bg-rose-50/50 px-4 py-3 text-[13px] font-bold text-rose-800">
                      <XCircle className="h-4 w-4" />
                      <span>淘汰品证据表（{activeBatch.data.rejected.length} 款）</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[700px] border-collapse text-left text-[12.5px]">
                        <thead className="bg-slate-50 text-[11.5px] text-slate-500">
                          <tr>
                            <th className="w-16 px-3 py-2">图片</th>
                            <th className="px-3 py-2">商品</th>
                            <th className="px-3 py-2">来源链接</th>
                            <th className="px-3 py-2">具体淘汰理由</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {activeBatch.data.rejected.map((r, idx) => (
                            <tr key={idx}>
                              <td className="px-3 py-2">
                                {r.image ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openGallery(
                                        [{ url: r.image!, title: r.name, badge: '淘汰品', desc: r.reason, sourceUrl: r.url }],
                                        0
                                      )
                                    }
                                    className="h-10 w-10 overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
                                  >
                                    <img src={r.image} alt={r.name} className="h-full w-full object-contain" />
                                  </button>
                                ) : (
                                  <span className="text-[11px] text-slate-400">—</span>
                                )}
                              </td>
                              <td className="px-3 py-2 font-medium text-slate-800">{r.name}</td>
                              <td className="px-3 py-2">
                                {r.url ? (
                                  <LinkPill label="查看来源" url={r.url} tone="slate" />
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                              <td className="px-3 py-2 text-slate-600">{renderRichText(r.reason)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Process timeline */}
                {Array.isArray(activeBatch.data.process) && activeBatch.data.process.length > 0 && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <h3 className="text-[13.5px] font-bold text-slate-900">调研过程时间线 (process)</h3>
                    <div className="mt-3 space-y-3 border-l-2 border-indigo-100 pl-4">
                      {activeBatch.data.process.map((step, idx) => (
                        <div key={idx} className="relative rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-[12px]">
                          <span className="absolute -left-[23px] top-3.5 h-3 w-3 rounded-full border-2 border-white bg-indigo-500 shadow-sm" />
                          <div className="font-bold text-slate-800">
                            {idx + 1}. {step.action}
                          </div>
                          <div className="mt-1 grid gap-1.5 text-slate-600 md:grid-cols-3">
                            <div>
                              <span className="font-semibold text-slate-500">为什么查：</span>
                              {step.why}
                            </div>
                            <div>
                              <span className="font-semibold text-slate-500">看到什么：</span>
                              {renderRichText(step.observed)}
                            </div>
                            <div>
                              <span className="font-semibold text-slate-500">取舍：</span>
                              {step.decision}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Old Yang ima review */}
                {activeBatch.data.ima_review && (
                  <div className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-[14px] font-bold text-slate-900">老杨 ima 知识库两轮复核</h3>
                        <p className="mt-0.5 text-[11.5px] text-amber-700">
                          {activeBatch.data.ima_review.disclaimer ||
                            '老杨 ima 知识库 AI 检索课程原文生成，非讲师本人答复'}
                        </p>
                      </div>
                      {activeBatch.data.ima_review.url && (
                        <LinkPill label="打开 ima 知识库" url={activeBatch.data.ima_review.url} tone="indigo" />
                      )}
                    </div>

                    <div className="mt-3 space-y-2.5">
                      {(activeBatch.data.ima_review.rounds || []).map((round, idx) => {
                        const isOpen = !!openImaRounds[idx];
                        return (
                          <div key={idx} className="overflow-hidden rounded-xl border border-slate-200">
                            <button
                              type="button"
                              onClick={() =>
                                setOpenImaRounds((prev) => ({ ...prev, [idx]: !prev[idx] }))
                              }
                              className="flex w-full items-center justify-between bg-slate-50 px-3.5 py-2.5 text-left text-[12.5px] font-semibold text-slate-800 hover:bg-slate-100"
                            >
                              <span>{round.title}</span>
                              {isOpen ? (
                                <ChevronDown className="h-4 w-4 text-slate-400" />
                              ) : (
                                <ChevronRight className="h-4 w-4 text-slate-400" />
                              )}
                            </button>
                            {isOpen && (
                              <div className="space-y-2 p-3.5 text-[12px] leading-relaxed text-slate-700">
                                {round.ask && (
                                  <div>
                                    <span className="font-semibold text-slate-500">提问：</span>
                                    {round.ask}
                                  </div>
                                )}
                                {round.reply && (
                                  <div>
                                    <span className="font-semibold text-slate-500">答复：</span>
                                    {renderRichText(round.reply)}
                                  </div>
                                )}
                                {round.issues && (
                                  <div className="rounded-lg bg-amber-50 p-2 text-amber-800">
                                    <span className="font-semibold">发现冲突：</span>
                                    {round.issues}
                                  </div>
                                )}
                                {round.corrections && (
                                  <div className="rounded-lg bg-emerald-50 p-2 text-emerald-800">
                                    <span className="font-semibold">交叉纠偏：</span>
                                    {round.corrections}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {Array.isArray(activeBatch.data.ima_review.final_adjustments) &&
                      activeBatch.data.ima_review.final_adjustments.length > 0 && (
                        <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
                          <div className="text-[11.5px] font-bold text-emerald-800">最终调整结论</div>
                          <ul className="mt-1 list-inside list-disc space-y-1 text-[12px] text-emerald-900">
                            {activeBatch.data.ima_review.final_adjustments.map((adj, idx) => (
                              <li key={idx}>{adj}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                  </div>
                )}
              </>
            )
          )}
        </div>
      )}

      {/* ========================= VIEW B: 竞店池 & 真机候选 / 每日快照 ========================= */}
      {subView === 'competitors' && (
        <div className="space-y-4">
          {/* Controls bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => switchToCompetitors('pool')}
                className={`rounded-xl px-3 py-1.5 text-[12.5px] font-semibold transition ${
                  compSubTab === 'pool'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                核心竞店池（{allPoolShops.length}）
              </button>
              <button
                type="button"
                onClick={() => switchToCompetitors('mobile')}
                className={`rounded-xl px-3 py-1.5 text-[12.5px] font-semibold transition ${
                  compSubTab === 'mobile'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                真机候选门店（{mobileFile?.data?.shops?.length || 0}）
              </button>
              <button
                type="button"
                onClick={() => switchToCompetitors('snapshots')}
                className={`rounded-xl px-3 py-1.5 text-[12.5px] font-semibold transition ${
                  compSubTab === 'snapshots'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                每日快照 JSON（{snapshots.length}）
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={compSearch}
                  onChange={(e) => setCompSearch(e.target.value)}
                  placeholder="搜索店名 / 商品 / 标签…"
                  className="w-52 rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-[12px] outline-none focus:border-indigo-400"
                />
              </div>

              {compSubTab !== 'snapshots' && (
                <select
                  value={compTier}
                  onChange={(e) => setCompTier(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[12px] font-medium text-slate-700"
                >
                  <option value="ALL">全部等级</option>
                  <option value="S">S 级核心</option>
                  <option value="A">A 级重点</option>
                  <option value="B">B 级参考</option>
                  <option value="C">C 级观察</option>
                </select>
              )}

              <button
                type="button"
                onClick={() => triggerCopy('comp-diff', buildCompetitorDiffPrompt())}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-[12px] font-semibold text-white transition hover:bg-slate-800"
              >
                {copiedKey === 'comp-diff' ? <Check className="h-3.5 w-3.5" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
                <span>
                  {copiedKey === 'comp-diff'
                    ? '已复制 Prompt'
                    : `复制 L1+L2 快照 Diff Prompt${selectedShopCount > 0 ? `（${selectedShopCount} 店）` : ''}`}
                </span>
              </button>
            </div>
          </div>

          {/* Pool list */}
          {compSubTab === 'pool' && (
            <div className="space-y-3">
              {poolFile && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11.5px] text-slate-500">
                  <span>
                    数据文件：<code className="font-mono text-slate-700">{poolFile.rel}</code>（日期 {poolFile.date}）
                  </span>
                  <a
                    href={poolFile.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-indigo-600 hover:underline"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    查看原始 JSON
                  </a>
                </div>
              )}

              <div className="grid gap-4 md:grid-cols-2">
                {filteredPoolShops.map((shop, idx) => {
                  const gallery: LightboxItem[] = (shop.snapshots || []).map((url, sIdx) => ({
                    url,
                    title: `${shop.shop_name} · 截图 ${sIdx + 1}`,
                    badge: `${shop.tier || ''} 级竞店`,
                    sourceUrl: shop.chanmama_shop_url || shop.top_product?.chanmama_url || undefined,
                  }));
                  const checked = !!checkedShops[shop.shop_name];
                  return (
                    <div
                      key={`${shop.shop_name}-${idx}`}
                      className={`rounded-2xl border bg-white p-4 shadow-sm transition ${
                        checked ? 'border-indigo-400 ring-1 ring-indigo-200' : 'border-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setCheckedShops((prev) => ({
                                ...prev,
                                [shop.shop_name]: e.target.checked,
                              }))
                            }
                            className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600"
                          />
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${TIER_STYLE(shop.tier)}`}>
                                {shop.tier || '—'} 级
                              </span>
                              <h3 className="text-[14.5px] font-bold text-slate-900">{shop.shop_name}</h3>
                              {shop.score !== undefined && (
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                                  {shop.score} 分
                                </span>
                              )}
                            </div>
                            <div className="mt-1 text-[11.5px] text-slate-500">{shop.shop_scale || '—'}</div>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1">
                          {shop.chanmama_shop_url && (
                            <LinkPill label="蝉妈妈店" url={shop.chanmama_shop_url} tone="orange" />
                          )}
                          {shop.top_product?.chanmama_url && (
                            <LinkPill label="爆品链接" url={shop.top_product.chanmama_url} tone="blue" />
                          )}
                        </div>
                      </div>

                      {shop.top_product?.title && (
                        <div className="mt-3 rounded-xl bg-slate-50 p-3 text-[12px]">
                          <div className="font-semibold text-slate-800">{shop.top_product.title}</div>
                          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11.5px] text-slate-600">
                            {shop.top_product.price && (
                              <span>
                                价格：<strong className="text-rose-600">{shop.top_product.price}</strong>
                              </span>
                            )}
                            {shop.top_product.sales && <span>销量：{shop.top_product.sales}</span>}
                            {shop.top_product.card_ratio && <span>卡占：{shop.top_product.card_ratio}</span>}
                            {shop.top_product.listed_at && <span>上架：{shop.top_product.listed_at}</span>}
                          </div>
                          {(shop.top_product.tags || []).length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1">
                              {shop.top_product.tags!.slice(0, 6).map((t, tIdx) => (
                                <span
                                  key={tIdx}
                                  className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10.5px] text-slate-600"
                                >
                                  {t}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {shop.other_products_summary && (
                        <div className="mt-2 text-[11.5px] text-slate-500">
                          店内其余：{shop.other_products_summary}
                        </div>
                      )}

                      {gallery.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {gallery.map((g, gIdx) => (
                            <button
                              key={gIdx}
                              type="button"
                              onClick={() => openGallery(gallery, gIdx)}
                              className="group relative h-20 w-20 overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
                            >
                              <img src={g.url} alt={g.title} className="h-full w-full object-contain" />
                              <span className="absolute bottom-0.5 right-0.5 rounded bg-black/60 p-0.5 text-white">
                                <Camera className="h-2.5 w-2.5" />
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Mobile candidates list */}
          {compSubTab === 'mobile' && (
            <div className="space-y-3">
              {mobileFile && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11.5px] text-slate-500">
                  <span>
                    数据文件：<code className="font-mono text-slate-700">{mobileFile.rel}</code>（探索词：
                    {(mobileFile.data.search_keywords_explored || []).join(' / ')}）
                  </span>
                  <a
                    href={mobileFile.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-indigo-600 hover:underline"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    查看原始 JSON
                  </a>
                </div>
              )}

              <div className="grid gap-4 md:grid-cols-2">
                {filteredMobileShops.map((shop, idx) => {
                  const gallery: LightboxItem[] = [];
                  if (shop.snapshots?.pdp_url) {
                    gallery.push({
                      url: shop.snapshots.pdp_url,
                      title: `${shop.shop_name} · 商品详情截图`,
                      badge: shop.tier,
                    });
                  }
                  if (shop.snapshots?.shop_sales_url) {
                    gallery.push({
                      url: shop.snapshots.shop_sales_url,
                      title: `${shop.shop_name} · 店铺销量截图`,
                      badge: shop.tier,
                    });
                  }
                  const checked = !!checkedShops[shop.shop_name];
                  return (
                    <div
                      key={`${shop.shop_name}-${idx}`}
                      className={`rounded-2xl border bg-white p-4 shadow-sm transition ${
                        checked ? 'border-indigo-400 ring-1 ring-indigo-200' : 'border-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setCheckedShops((prev) => ({
                                ...prev,
                                [shop.shop_name]: e.target.checked,
                              }))
                            }
                            className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600"
                          />
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${TIER_STYLE(shop.tier)}`}>
                                {shop.tier || '候选'}
                              </span>
                              <h3 className="text-[14.5px] font-bold text-slate-900">{shop.shop_name}</h3>
                              {shop.rating !== undefined && (
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                                  口碑 {shop.rating}
                                </span>
                              )}
                            </div>
                            <div className="mt-1 text-[11.5px] text-slate-500">
                              总销：{shop.total_sales || '—'} · 发货：{shop.ship_from || '—'}
                            </div>
                          </div>
                        </div>
                      </div>

                      {shop.structure_fit && (
                        <div className="mt-2.5 text-[12px] text-slate-600">
                          <span className="font-semibold text-slate-700">结构：</span>
                          {shop.structure_fit}
                        </div>
                      )}
                      {shop.white_label_check && (
                        <div className="mt-1 text-[11.5px] text-slate-500">
                          <span className="font-semibold text-slate-600">白牌核查：</span>
                          {shop.white_label_check}
                        </div>
                      )}

                      {shop.hero_product?.title && (
                        <div className="mt-3 rounded-xl bg-slate-50 p-3 text-[12px]">
                          <div className="font-semibold text-slate-800">{shop.hero_product.title}</div>
                          <div className="mt-1 flex flex-wrap gap-3 text-[11.5px] text-slate-600">
                            <span>
                              价格：<strong className="text-rose-600">{shop.hero_product.price_note || `¥${shop.hero_product.price ?? '—'}`}</strong>
                            </span>
                            <span>销量：{shop.hero_product.sales || '—'}</span>
                          </div>
                        </div>
                      )}

                      {gallery.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {gallery.map((g, gIdx) => (
                            <button
                              key={gIdx}
                              type="button"
                              onClick={() => openGallery(gallery, gIdx)}
                              className="group relative h-24 w-20 overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
                            >
                              <img src={g.url} alt={g.title} className="h-full w-full object-contain" />
                              <span className="absolute bottom-0.5 right-0.5 rounded bg-black/60 p-0.5 text-white">
                                <ZoomIn className="h-2.5 w-2.5" />
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Daily snapshots */}
          {compSubTab === 'snapshots' && (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredSnapshots.map((snap) => {
                const checked = !!checkedShops[snap.shop_name];
                const shopGallery: LightboxItem[] = [];
                const seenUrls = new Set<string>();
                snap.products.forEach((p) => {
                  const primaryImg = p.image_url || p.screenshot_url;
                  if (primaryImg && !seenUrls.has(primaryImg)) {
                    seenUrls.add(primaryImg);
                    shopGallery.push({
                      url: primaryImg,
                      title: `${snap.shop_name} · ${p.title}`,
                      badge: p.image_url ? '商品主图' : '真机截图',
                      desc: [p.price !== null && p.price !== undefined ? `¥${p.price}` : '', p.sales_raw || '', p.review_info || '']
                        .filter(Boolean)
                        .join(' · '),
                      sourceUrl: typeof p.cmm_url === 'string' && /^https?:\/\//i.test(p.cmm_url) ? p.cmm_url : snap.shop_meta?.url,
                    });
                  }
                  if (p.screenshot_url && p.screenshot_url !== primaryImg && !seenUrls.has(p.screenshot_url)) {
                    seenUrls.add(p.screenshot_url);
                    shopGallery.push({
                      url: p.screenshot_url,
                      title: `${snap.shop_name} · 真机进店截图`,
                      badge: '真机截图',
                      desc: p.title,
                    });
                  }
                });
                const uniqueScreenshots = Array.from(
                  new Set(snap.products.map((p) => p.screenshot_url).filter((u): u is string => Boolean(u)))
                );
                return (
                  <div
                    key={snap.rel}
                    className={`rounded-2xl border bg-white p-4 shadow-sm transition ${
                      checked ? 'border-indigo-400 ring-1 ring-indigo-200' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setCheckedShops((prev) => ({
                              ...prev,
                              [snap.shop_name]: e.target.checked,
                            }))
                          }
                          className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600"
                        />
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-[14.5px] font-bold text-slate-900">{snap.shop_name}</h3>
                            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10.5px] text-slate-600">
                              {snap.date}
                            </span>
                            {snap.shop_meta?.status && (
                              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700">
                                {snap.shop_meta.status}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11.5px] text-slate-500">
                            {snap.shop_meta?.style || '—'}
                            {snap.shop_meta?.score ? ` · 评分 ${snap.shop_meta.score}` : ''}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <LinkPill label="蝉妈妈" url={snap.shop_meta?.url} tone="orange" />
                        <a
                          href={snap.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                        >
                          <FileJson className="h-2.5 w-2.5" />
                          JSON
                        </a>
                      </div>
                    </div>

                    {snap.products.length > 0 ? (
                      <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-100 bg-slate-50/70">
                        {snap.products.map((p, pIdx) => {
                          const isUrl = typeof p.cmm_url === 'string' && /^https?:\/\//i.test(p.cmm_url);
                          const hasPid = /^\d{15,22}$/.test(String(p.product_id || ''));
                          const thumbUrl = p.image_url || p.screenshot_url || '';
                          const galleryIdx = thumbUrl ? shopGallery.findIndex((g) => g.url === thumbUrl) : -1;
                          return (
                            <div key={pIdx} className="flex items-start gap-3 p-2.5 text-[12px]">
                              {thumbUrl && (
                                <button
                                  type="button"
                                  onClick={() => openGallery(shopGallery, galleryIdx >= 0 ? galleryIdx : 0)}
                                  title="点击放大查看原图"
                                  className="group relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
                                >
                                  <img
                                    src={thumbUrl}
                                    alt={p.title}
                                    className="h-full w-full object-contain transition group-hover:scale-105"
                                  />
                                  <span className="absolute bottom-0.5 right-0.5 rounded bg-black/55 p-0.5 text-white opacity-80 group-hover:opacity-100">
                                    <ZoomIn className="h-2.5 w-2.5" />
                                  </span>
                                </button>
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="font-medium text-slate-800">{p.title}</div>
                                  <span className="shrink-0 font-semibold text-rose-600">
                                    {p.price !== null && p.price !== undefined ? `¥${p.price}` : '—'}
                                  </span>
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                                  {p.sales_raw && <span>{p.sales_raw}</span>}
                                  {p.card_ratio !== null && p.card_ratio !== undefined && (
                                    <span>卡占 {p.card_ratio}%</span>
                                  )}
                                  {p.review_info && <span>{p.review_info}</span>}
                                  {p.ip_note && (
                                    <span className="rounded bg-white px-1.5 py-0.5 text-slate-600">
                                      {p.ip_note}
                                    </span>
                                  )}
                                </div>
                                {(isUrl || hasPid || p.screenshot_url) && (
                                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                    {isUrl && <LinkPill label="蝉妈妈" url={p.cmm_url} tone="orange" />}
                                    {hasPid && <ProductLinks productId={p.product_id} compact />}
                                    {p.screenshot_url && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const idx = shopGallery.findIndex((g) => g.url === p.screenshot_url);
                                          openGallery(shopGallery, idx >= 0 ? idx : 0);
                                        }}
                                        className="inline-flex items-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10.5px] font-medium text-violet-700 hover:bg-violet-100"
                                      >
                                        <Camera className="h-2.5 w-2.5" />
                                        真机截图
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="mt-3 text-[11.5px] text-slate-400">暂无商品明细记录</div>
                    )}

                    {uniqueScreenshots.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        {uniqueScreenshots.map((scUrl, scIdx) => {
                          const gIdx = shopGallery.findIndex((g) => g.url === scUrl);
                          return (
                            <button
                              key={scIdx}
                              type="button"
                              onClick={() => openGallery(shopGallery, gIdx >= 0 ? gIdx : 0)}
                              className="group relative h-16 w-14 overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
                            >
                              <img src={scUrl} alt="真机截图" className="h-full w-full object-contain" />
                              <span className="absolute bottom-0.5 right-0.5 rounded bg-black/60 p-0.5 text-white">
                                <Camera className="h-2.5 w-2.5" />
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <LightboxModal
        items={lightboxState?.items || []}
        index={lightboxState?.index ?? null}
        onClose={() => setLightboxState(null)}
        onChangeIndex={(nextIndex) =>
          setLightboxState((prev) => (prev ? { ...prev, index: nextIndex } : null))
        }
      />
    </div>
  );
}
