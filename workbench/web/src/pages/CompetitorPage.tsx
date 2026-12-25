import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileText,
  FlaskConical,
  Image as ImageIcon,
  Loader2,
  Play,
  RefreshCw,
  Rocket,
  Search,
  Send,
  Smartphone,
  Tag,
  Terminal,
  Trash2,
  TrendingDown,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import type {
  CompetitorMdReport,
  CompetitorOverviewResponse,
  CompetitorPriceFile,
  LightboxItem,
  MobileCompetitorStatusResponse,
  WatchedProduct,
} from '../types';
import { copyToClipboard } from '../lib/format';
import { renderRichMarkdown } from '../lib/markdown';
import { useRoute } from '../lib/router';
import { LightboxModal } from '../components/LightboxModal';
import { ProductLinks } from '../components/ProductLinks';

interface Props {
  refreshKey: number;
}

type CompetitorTab = 'watched' | 'reports';

function parseTabParam(tab?: string): CompetitorTab {
  if (tab === 'reports') return 'reports';
  return 'watched';
}

function fmtMoney(v: number | null | undefined): string {
  if (typeof v !== 'number' || !Number.isFinite(v)) return '—';
  return `¥${v.toFixed(2).replace(/\.00$/, '')}`;
}

function roleBadgeCls(role: string): string {
  if (role.includes('主力') || role.includes('热销')) {
    return 'border-rose-200 bg-rose-50 text-rose-700';
  }
  if (role.includes('预警') || role.includes('风险')) {
    return 'border-amber-200 bg-amber-50 text-amber-800';
  }
  return 'border-sky-200 bg-sky-50 text-sky-700';
}

function similarityCls(sim?: string): string {
  if (!sim) return 'bg-slate-100 text-slate-600';
  if (sim.includes('完全同款')) return 'bg-rose-50 text-rose-700 border border-rose-200';
  if (sim.includes('高度相似') || sim.includes('相似')) {
    return 'bg-amber-50 text-amber-800 border border-amber-200';
  }
  return 'bg-slate-100 text-slate-600';
}

function matchPriceFileToProduct(wp: WatchedProduct, pf: CompetitorPriceFile): boolean {
  const kw = (wp.competitor_search_keyword || '').trim().toLowerCase();
  const alias = (wp.alias || '').trim().toLowerCase();
  if (wp.product_id && pf.productId && pf.productId === wp.product_id) return true;
  if (kw && pf.keyword && pf.keyword.trim().toLowerCase() === kw) return true;
  if (alias && pf.alias && pf.alias.trim().toLowerCase() === alias) return true;
  if (kw && pf.name.toLowerCase().includes(kw)) return true;
  return false;
}

function buildInterpretPrompt(
  query: string,
  watchedProducts: WatchedProduct[]
): string {
  const target = query.trim();
  const matched = watchedProducts.find(
    (p) =>
      p.competitor_search_keyword === target ||
      p.alias === target ||
      p.product_id === target
  );
  const lines: string[] = [
    `【任务】基于 mobile-competitor 真机核价结果输出深度解读报告：${target || '全部主力品'}`,
  ];
  if (matched?.product_id) {
    lines.push(
      `【本店对应商品】${matched.alias || target}（product_id: ${matched.product_id}）`,
      `- 抖店编辑：https://fxg.jinritemai.com/ffa/g/create?product_id=${matched.product_id}`,
      `- 罗盘单品：https://compass.jinritemai.com/shop/product-detail?product_id=${matched.product_id}`
    );
  }
  if (typeof matched?.cost_reference === 'number') {
    lines.push(`【参考含邮成本】¥${matched.cost_reference.toFixed(2)}`);
  }
  lines.push(
    `【参考 Skill】.agents/skills/mobile-competitor/SKILL.md`,
    `【要求】`,
    `1. 读取最新 data/reports/competitor/ 核价 JSON 与 data/assets/competitor/ 截图；`,
    `2. 对照本店成本与在售价评估毛利空间、低价内卷风险及是否需要切换接力款；`,
    `3. 完善图文报告 data/reports/competitor/<YYYY-MM-DD>_同行巡检.md（附完整 https:// 链接与图片引用），并按规范记录 obsidian-kb/Journal/；`,
    `4. 汇报附直达链接 http://127.0.0.1:4180/competitor?tab=reports，并回写每日清单 taskId=competitor-copyright。`
  );
  return lines.join('\n');
}

export function CompetitorPage({ refreshKey }: Props) {
  const { params, updateQuery } = useRoute();
  const [data, setData] = useState<CompetitorOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [mobileStatus, setMobileStatus] = useState<MobileCompetitorStatusResponse | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [startingAppium, setStartingAppium] = useState(false);
  const [startingJob, setStartingJob] = useState(false);
  const [dispatching, setDispatching] = useState(false);

  const [activeTab, setActiveTab] = useState<CompetitorTab>(() => parseTabParam(params.tab));
  const [searchQuery, setSearchQuery] = useState('');
  const [actionMsg, setActionMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Terminal logs state
  const [logsCollapsed, setLogsCollapsed] = useState(false);
  const [clearedLogKey, setClearedLogKey] = useState('');
  const logEndRef = useRef<HTMLDivElement | null>(null);
  const prevRunningRef = useRef(false);

  // Per-watched-product selected historical price file rel
  const [selectedPfRelByProduct, setSelectedPfRelByProduct] = useState<Record<string, string>>({});

  // Reports tab state
  const [selectedReportRel, setSelectedReportRel] = useState('');

  // Unmatched history fold
  const [showOtherPriceFiles, setShowOtherPriceFiles] = useState(false);

  // Lightbox
  const [lightboxState, setLightboxState] = useState<{ items: LightboxItem[]; index: number } | null>(
    null
  );

  const showFeedback = useCallback((type: 'ok' | 'err', text: string) => {
    setActionMsg({ type, text });
    window.setTimeout(() => {
      setActionMsg((cur) => (cur?.text === text ? null : cur));
    }, 3600);
  }, []);

  const fetchOverview = useCallback(async () => {
    try {
      const r = await fetch('/api/competitor/overview');
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const res = (await r.json()) as CompetitorOverviewResponse;
      setData(res);
      setError('');
      setSelectedReportRel((cur) => {
        if (cur && res.mdReports.some((m) => m.rel === cur)) return cur;
        return res.mdReports[0]?.rel || '';
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载同行核价数据失败');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchMobileStatus = useCallback(async (manual = false) => {
    if (manual) setCheckingStatus(true);
    try {
      const r = await fetch('/api/competitor/mobile-status');
      if (!r.ok) return;
      const res = (await r.json()) as MobileCompetitorStatusResponse;
      setMobileStatus(res);
      if (prevRunningRef.current && !res.activeJob?.running) {
        fetchOverview();
      }
      prevRunningRef.current = Boolean(res.activeJob?.running);
    } catch {
      // Ignore transient status probe error
    } finally {
      if (manual) setCheckingStatus(false);
    }
  }, [fetchOverview]);

  // Initial & SSE refresh
  useEffect(() => {
    fetchOverview();
    fetchMobileStatus(false);
  }, [refreshKey, fetchOverview, fetchMobileStatus]);

  // Lightweight polling while Appium is starting or a job is running
  useEffect(() => {
    const needsPoll = Boolean(mobileStatus?.activeJob?.running || mobileStatus?.appiumStarting);
    if (!needsPoll) return;
    const timer = window.setInterval(() => {
      fetchMobileStatus(false);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [mobileStatus?.activeJob?.running, mobileStatus?.appiumStarting, fetchMobileStatus]);

  // Auto-scroll log terminal
  useEffect(() => {
    if (!logsCollapsed && logEndRef.current) {
      logEndRef.current.scrollIntoView({ block: 'end' });
    }
  }, [mobileStatus?.activeJob?.logs.length, logsCollapsed]);

  // Sync URL ?tab= -> state
  useEffect(() => {
    setActiveTab(parseTabParam(params.tab));
  }, [params.tab]);

  const switchTab = (tab: CompetitorTab) => {
    setActiveTab(tab);
    updateQuery({ tab }, { replace: true });
  };

  const handleStartAppium = async () => {
    setStartingAppium(true);
    try {
      const r = await fetch('/api/competitor/mobile-dev', { method: 'POST' });
      const json = await r.json().catch(() => ({}));
      if (!r.ok || !json?.ok) {
        throw new Error(json?.error || `HTTP ${r.status}`);
      }
      if (json.status === 'ready') {
        showFeedback('ok', 'Appium 4723 已就绪');
      } else {
        showFeedback('ok', '正在后台启动 Appium（mobile-dev.mjs），请稍候…');
      }
      await fetchMobileStatus(false);
    } catch (err) {
      showFeedback('err', `启动 Appium 失败：${err instanceof Error ? err.message : '未知错误'}`);
    } finally {
      setStartingAppium(false);
    }
  };

  const triggerMobileRun = async (
    mode: 'watched' | 'keyword' | 'dry',
    keyword?: string
  ) => {
    const kw = (keyword ?? '').trim();
    if (mode === 'keyword' && !kw) {
      showFeedback('err', '请先输入要搜索的商品关键词');
      return;
    }
    setStartingJob(true);
    setLogsCollapsed(false);
    setClearedLogKey('');
    try {
      const r = await fetch('/api/competitor/mobile-run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, keyword: mode === 'keyword' ? kw : undefined }),
      });
      const json = await r.json().catch(() => ({}));
      if (!r.ok || !json?.ok) {
        throw new Error(json?.error || `HTTP ${r.status}`);
      }
      const label =
        mode === 'dry' ? '离线演练' : mode === 'watched' ? '全部主力品巡检' : `真机搜词：${kw}`;
      showFeedback('ok', `已启动${label}`);
      if (json.activeJob) {
        setMobileStatus((prev) =>
          prev ? { ...prev, activeJob: json.activeJob } : prev
        );
      }
      prevRunningRef.current = true;
      await fetchMobileStatus(false);
    } catch (err) {
      showFeedback('err', `启动失败：${err instanceof Error ? err.message : '未知错误'}`);
    } finally {
      setStartingJob(false);
    }
  };

  const handleDispatchInterpret = async () => {
    setDispatching(true);
    try {
      const q = searchQuery.trim();
      const prompt = buildInterpretPrompt(q, data?.watchedProducts || []);
      await copyToClipboard(prompt);
      const resp = await fetch('/api/checklist/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId: 'competitor-copyright',
          title: `同行核价解读：${q || '全部主力品'}`,
          prompt,
        }),
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok || !json?.ok) {
        throw new Error(json?.error || `HTTP ${resp.status}`);
      }
      showFeedback(
        'ok',
        json.mode === 'api'
          ? '已派发 Agent 会话并复制指令'
          : '已唤起客户端并复制解读指令'
      );
    } catch (err) {
      showFeedback('err', `派发失败（指令已复制）：${err instanceof Error ? err.message : '未知错误'}`);
    } finally {
      setDispatching(false);
    }
  };

  const openLightbox = (items: LightboxItem[], index = 0) => {
    if (items.length === 0) return;
    setLightboxState({ items, index });
  };

  // Group ALL historical priceFiles per watched product
  const watchedMatches = useMemo(() => {
    const map = new Map<string, CompetitorPriceFile[]>();
    const usedRels = new Set<string>();
    const watched = data?.watchedProducts || [];
    const files = data?.priceFiles || [];

    for (const wp of watched) {
      const key = wp.product_id || wp.alias;
      const hits = files.filter((pf) => matchPriceFileToProduct(wp, pf));
      if (hits.length > 0) {
        map.set(key, hits);
        for (const h of hits) usedRels.add(h.rel);
      }
    }

    const unmatched = files.filter((f) => !usedRels.has(f.rel));
    return { map, unmatched };
  }, [data]);

  const activeMdReport: CompetitorMdReport | null = useMemo(() => {
    const list = data?.mdReports || [];
    return list.find((r) => r.rel === selectedReportRel) || list[0] || null;
  }, [data, selectedReportRel]);

  const activeReportHtml = useMemo(
    () => (activeMdReport?.content ? renderRichMarkdown(activeMdReport.content) : ''),
    [activeMdReport]
  );

  const activeJob = mobileStatus?.activeJob;
  const isJobRunning = Boolean(activeJob?.running);
  const jobSig = activeJob ? `${activeJob.startedAt}-${activeJob.mode}-${activeJob.keyword}` : '';
  const showLogsPanel = Boolean(
    activeJob &&
      activeJob.logs.length > 0 &&
      (activeJob.running || clearedLogKey !== jobSig)
  );

  const onlineDevices = (mobileStatus?.devices || []).filter((d) => d.state === 'device');
  const firstOnlineId = onlineDevices[0]?.id || '';
  const isBusy = isJobRunning || startingJob;

  const tabs: { id: CompetitorTab; label: string; count: number; icon: typeof Tag }[] = [
    { id: 'watched', label: '主力品同款价格带', count: data?.watchedProducts.length || 0, icon: Tag },
    { id: 'reports', label: '同行巡检报告', count: data?.mdReports.length || 0, icon: FileText },
  ];

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      {/* Top Android Device & Appium Status Strip */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-semibold ${
              onlineDevices.length > 0
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                onlineDevices.length > 0 ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            <Smartphone className="h-3.5 w-3.5" />
            {mobileStatus === null ? (
              <span>检测真机中…</span>
            ) : onlineDevices.length > 0 ? (
              <span>
                真机在线: <code className="font-mono">{firstOnlineId}</code>
                {onlineDevices.length > 1 ? ` 等 ${onlineDevices.length} 台` : ''}
              </span>
            ) : (
              <span>未检测到在线真机，请连 USB 并解锁</span>
            )}
          </div>

          <div
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-semibold ${
              mobileStatus?.appiumReady
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                mobileStatus?.appiumReady
                  ? 'bg-emerald-500'
                  : mobileStatus?.appiumStarting
                    ? 'bg-amber-400 animate-pulse'
                    : 'bg-amber-500'
              }`}
            />
            {mobileStatus === null ? (
              <span>检测 Appium 中…</span>
            ) : mobileStatus.appiumReady ? (
              <span>Appium 4723 就绪</span>
            ) : mobileStatus.appiumStarting ? (
              <span>Appium 启动中…</span>
            ) : (
              <span>Appium 未启动</span>
            )}
          </div>

          {mobileStatus && !mobileStatus.appiumReady && (
            <button
              type="button"
              onClick={handleStartAppium}
              disabled={startingAppium || mobileStatus.appiumStarting}
              className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-3 py-1 text-[11.5px] font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {(startingAppium || mobileStatus.appiumStarting) ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Play className="h-3 w-3" />
              )}
              {mobileStatus.appiumStarting ? '启动中…' : '一键启动 Appium'}
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => fetchMobileStatus(true)}
          disabled={checkingStatus}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${checkingStatus ? 'animate-spin' : ''}`} />
          重新检测
        </button>
      </section>

      {/* One-click Mobile Competitor Control Panel */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <Smartphone className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-[14.5px] font-bold text-slate-900">
                一键真机同款核价（mobile-competitor）
              </h2>
              <p className="text-[11.5px] text-slate-500">
                直跑 Android 真机抖音商城搜索同款价格带，实时落盘 JSON/MD 并自动刷新下方看板
              </p>
            </div>
          </div>

          {actionMsg && (
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11.5px] font-medium ${
                actionMsg.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {actionMsg.type === 'ok' && <Check className="h-3.5 w-3.5" />}
              {actionMsg.text}
            </span>
          )}
        </div>

        <div className="mt-3.5 flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !isBusy) triggerMobileRun('keyword', searchQuery);
              }}
              placeholder="输入要搜同款的关键词（例：奶芙小羊抱枕）"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-[13px] text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-rose-400 focus:bg-white focus:ring-2 focus:ring-rose-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => triggerMobileRun('keyword', searchQuery)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2.5 text-[12.5px] font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-55"
            >
              {isJobRunning && activeJob?.mode === 'keyword' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Smartphone className="h-3.5 w-3.5" />
              )}
              真机立即搜同款
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => triggerMobileRun('watched')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2.5 text-[12.5px] font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-55"
            >
              {isJobRunning && activeJob?.mode === 'watched' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Rocket className="h-3.5 w-3.5" />
              )}
              巡检全部主力品
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => triggerMobileRun('dry')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[12.5px] font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-55"
            >
              {isJobRunning && activeJob?.mode === 'dry' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-500" />
              ) : (
                <FlaskConical className="h-3.5 w-3.5 text-slate-500" />
              )}
              离线演练
            </button>

            <button
              type="button"
              disabled={dispatching}
              onClick={handleDispatchInterpret}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2.5 text-[12.5px] font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-55"
            >
              <Send className="h-3.5 w-3.5" />
              {dispatching ? '派发中…' : '派发 Agent 深度解读'}
            </button>
          </div>
        </div>

        {/* Watched keyword quick-fill pills */}
        {data?.watchedProducts && data.watchedProducts.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-400">主力品快捷词：</span>
            {data.watchedProducts.map((wp) => {
              const kw = wp.competitor_search_keyword || wp.alias || wp.title.slice(0, 12);
              return (
                <button
                  key={wp.product_id || wp.alias}
                  type="button"
                  onClick={() => setSearchQuery(kw)}
                  className="inline-flex items-center gap-1 rounded-full border border-rose-200/80 bg-rose-50/70 px-2.5 py-0.5 text-[11px] font-medium text-rose-700 transition hover:bg-rose-100"
                >
                  <Smartphone className="h-3 w-3 opacity-75" />
                  <span>{kw}</span>
                  {wp.alias && wp.alias !== kw && (
                    <span className="text-[10px] text-rose-500">({wp.alias})</span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Live Terminal Log Panel */}
        {showLogsPanel && activeJob && (
          <div className="mt-4 overflow-hidden rounded-xl border border-slate-800 bg-slate-950 text-slate-100 shadow-inner">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/90 px-3.5 py-2">
              <button
                type="button"
                onClick={() => setLogsCollapsed((v) => !v)}
                className="flex items-center gap-2 text-[12px] font-semibold text-slate-100"
              >
                {logsCollapsed ? (
                  <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                )}
                <Terminal className="h-3.5 w-3.5 text-slate-400" />
                <span>运行日志</span>
                {activeJob.running ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/20 px-2 py-0.5 text-[10.5px] font-medium text-indigo-300">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    执行中 ({activeJob.mode === 'dry' ? '离线演练' : activeJob.mode === 'watched' ? '全部主力品' : activeJob.keyword})
                  </span>
                ) : activeJob.exitCode === 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10.5px] font-medium text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    已完成
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-2 py-0.5 text-[10.5px] font-medium text-rose-300">
                    <XCircle className="h-3 w-3" />
                    失败 (code {activeJob.exitCode})
                  </span>
                )}
                <span className="font-mono text-[10.5px] font-normal text-slate-400">
                  {activeJob.logs.length} 行
                </span>
              </button>

              {!activeJob.running && (
                <button
                  type="button"
                  onClick={() => setClearedLogKey(jobSig)}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] text-slate-400 transition hover:bg-slate-800 hover:text-slate-200"
                >
                  <Trash2 className="h-3 w-3" />
                  清空
                </button>
              )}
            </div>

            {!logsCollapsed && (
              <div className="max-h-56 overflow-y-auto px-3.5 py-2.5 font-mono text-[11.5px] leading-relaxed text-slate-200">
                {activeJob.logs.map((line, idx) => (
                  <div
                    key={idx}
                    className={
                      line.includes('[error]') || line.includes('[stderr]') || line.includes('❌')
                        ? 'text-rose-300'
                        : line.includes('✅')
                          ? 'text-emerald-300'
                          : 'text-slate-200'
                    }
                  >
                    {line}
                  </div>
                ))}
                <div ref={logEndRef} />
              </div>
            )}
          </div>
        )}
      </section>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => switchTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-[12.5px] font-semibold transition ${
                  active
                    ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10.5px] font-bold ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>
        <div className="text-[11px] text-slate-400">
          监控来源：<code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">config/shop-rules.json</code>
          {' · '}竞店池/快照已归入
          <span className="ml-1 font-medium text-slate-600">「选品中心」</span>
        </div>
      </div>

      {loading && !data ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          正在加载主力品同款核价数据…
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
          加载失败：{error}
        </div>
      ) : !data ? null : (
        <>
          {/* ===== TAB 1: WATCHED ===== */}
          {activeTab === 'watched' && (
            <div className="space-y-5">
              {data.watchedProducts.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                  尚未在 <code>config/shop-rules.json</code> 中配置 <code>watched_products</code>
                </div>
              ) : (
                data.watchedProducts.map((wp) => {
                  const wpKey = wp.product_id || wp.alias;
                  const matchedList = watchedMatches.map.get(wpKey) || [];
                  const chosenRel = selectedPfRelByProduct[wpKey];
                  const activePf =
                    matchedList.find((m) => m.rel === chosenRel) || matchedList[0] || null;
                  const kw = wp.competitor_search_keyword || wp.alias || wp.product_id;

                  const productLbItems: LightboxItem[] = wp.images.map((img) => ({
                    url: img.url,
                    title: `${wp.alias || wp.product_id} · ${img.name}`,
                    desc: `group: ${img.group} (${img.rel})`,
                    fileName: img.name,
                  }));
                  const shotItems: LightboxItem[] = (activePf?.screenshots || []).map((url, idx) => ({
                    url,
                    title: `${wp.alias || wp.product_id} · 真机搜索截图 ${idx + 1}`,
                    desc: `${activePf?.date || ''} · 关键词：${activePf?.keyword || ''}`,
                  }));
                  const costRef = wp.cost_reference ?? activePf?.cost_reference ?? null;
                  const medianPrice = activePf?.stats?.median ?? null;
                  const grossMargin =
                    costRef !== null && medianPrice !== null && medianPrice > 0
                      ? ((medianPrice - costRef) / medianPrice) * 100
                      : null;
                  const marginWarn = grossMargin !== null && grossMargin < 15;

                  return (
                    <article
                      key={wpKey}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                    >
                      {/* Product header */}
                      <div className="flex flex-col gap-4 md:flex-row">
                        <div className="shrink-0">
                          {wp.cover ? (
                            <button
                              type="button"
                              onClick={() => openLightbox(productLbItems, 0)}
                              className="group relative block h-40 w-[120px] overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
                            >
                              <img
                                src={wp.cover}
                                alt={wp.alias || wp.title}
                                className="h-full w-full object-cover transition group-hover:scale-105"
                              />
                              <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-0.5 rounded-md bg-black/65 px-1.5 py-0.5 text-[10px] font-medium text-white">
                                <ZoomIn className="h-2.5 w-2.5" />
                                {wp.assetTotal > 1 ? `${wp.assetTotal}图` : '放大'}
                              </span>
                            </button>
                          ) : (
                            <div className="flex h-40 w-[120px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-[11px] text-slate-400">
                              <ImageIcon className="mb-1 h-5 w-5" />
                              暂无本地图
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 flex-1 space-y-2.5">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-[15.5px] font-bold text-slate-900">
                                  {wp.alias || wp.title}
                                </h3>
                                {wp.role && (
                                  <span
                                    className={`rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${roleBadgeCls(wp.role)}`}
                                  >
                                    {wp.role}
                                  </span>
                                )}
                                {wp.competitor_search_keyword && (
                                  <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10.5px] text-slate-600">
                                    搜索词：{wp.competitor_search_keyword}
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-[12.5px] text-slate-600">{wp.title}</p>
                            </div>

                            <button
                              type="button"
                              onClick={() => triggerMobileRun('keyword', kw)}
                              disabled={isBusy}
                              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-[12px] font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-55"
                            >
                              <Smartphone className="h-3.5 w-3.5" />
                              真机重查
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-3 text-[12px] text-slate-600">
                            <span>
                              参考含邮成本：
                              <strong className="ml-0.5 font-mono text-slate-900">
                                {costRef !== null ? `¥${costRef.toFixed(2)}` : '未配置'}
                              </strong>
                            </span>
                            {wp.status && (
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11.5px] text-slate-700">
                                状态：{wp.status}
                              </span>
                            )}
                          </div>

                          {wp.suppliers.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-slate-500">
                              <span className="font-medium text-slate-600">参考货源：</span>
                              {wp.suppliers.map((sup, i) => (
                                <span
                                  key={`${sup.name}-${i}`}
                                  className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700"
                                >
                                  {sup.name}
                                  {sup.typical_cost ? ` · ${sup.typical_cost}` : ''}
                                </span>
                              ))}
                            </div>
                          )}

                          <ProductLinks productId={wp.product_id} />
                        </div>
                      </div>

                      {/* Matched price check panel */}
                      {activePf ? (
                        <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2 text-[12.5px] font-semibold text-slate-800">
                              <TrendingDown className="h-4 w-4 text-rose-500" />
                              <span>同款核价：{activePf.keyword}</span>
                              <span className="text-[11px] font-normal text-slate-500">
                                有效价 {activePf.stats.count} / 共 {activePf.stats.totalCount} 条
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {matchedList.length > 1 && (
                                <div className="flex flex-wrap items-center gap-1">
                                  <span className="text-[11px] text-slate-400">历史对比：</span>
                                  {matchedList.map((pf) => {
                                    const active = pf.rel === activePf.rel;
                                    const isDry = /dryrun/i.test(pf.name);
                                    return (
                                      <button
                                        key={pf.rel}
                                        type="button"
                                        onClick={() =>
                                          setSelectedPfRelByProduct((prev) => ({
                                            ...prev,
                                            [wpKey]: pf.rel,
                                          }))
                                        }
                                        className={`rounded-full border px-2 py-0.5 font-mono text-[10.5px] font-medium transition ${
                                          active
                                            ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                                            : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                                        }`}
                                      >
                                        {pf.date}
                                        {isDry ? ' 演练' : ''}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                              {matchedList.length === 1 && (
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                                  {activePf.date}
                                  {/dryrun/i.test(activePf.name) ? ' · 演练' : ''}
                                </span>
                              )}
                              <a
                                href={activePf.fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:underline"
                              >
                                原始 JSON
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </div>
                          </div>

                          {/* Stats strip */}
                          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                              <div className="text-[10.5px] text-slate-500">最低价</div>
                              <div className="mt-0.5 font-mono text-[15px] font-bold text-rose-600">
                                {fmtMoney(activePf.stats.min)}
                              </div>
                            </div>
                            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2">
                              <div className="text-[10.5px] text-indigo-600">中位价</div>
                              <div className="mt-0.5 font-mono text-[15px] font-bold text-indigo-700">
                                {fmtMoney(activePf.stats.median)}
                              </div>
                            </div>
                            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                              <div className="text-[10.5px] text-slate-500">均价</div>
                              <div className="mt-0.5 font-mono text-[15px] font-bold text-slate-900">
                                {fmtMoney(activePf.stats.avg)}
                              </div>
                            </div>
                            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                              <div className="text-[10.5px] text-slate-500">最高价</div>
                              <div className="mt-0.5 font-mono text-[15px] font-bold text-slate-700">
                                {fmtMoney(activePf.stats.max)}
                              </div>
                            </div>
                            <div
                              className={`rounded-xl border px-3 py-2 ${
                                marginWarn
                                  ? 'border-rose-200 bg-rose-50/80'
                                  : 'border-emerald-200 bg-emerald-50/70'
                              }`}
                            >
                              <div
                                className={`text-[10.5px] ${
                                  marginWarn ? 'text-rose-700' : 'text-emerald-700'
                                }`}
                              >
                                按中位粗算毛利{marginWarn ? '（偏低预警）' : ''}
                              </div>
                              <div
                                className={`mt-0.5 font-mono text-[15px] font-bold ${
                                  marginWarn ? 'text-rose-700' : 'text-emerald-700'
                                }`}
                              >
                                {grossMargin !== null && medianPrice !== null && costRef !== null
                                  ? `${fmtMoney(medianPrice - costRef)} (${grossMargin.toFixed(1)}%)`
                                  : '—'}
                              </div>
                            </div>
                          </div>

                          {activePf.stats.verdict && (
                            <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-[12px] leading-relaxed text-amber-900">
                              <strong>核价结论：</strong>
                              {activePf.stats.verdict}
                            </div>
                          )}

                          {/* Screenshots strip if available */}
                          {shotItems.length > 0 && (
                            <div>
                              <div className="mb-1.5 text-[11px] font-semibold text-slate-500">
                                真机抖音商城搜索截图（点击放大）
                              </div>
                              <div className="flex flex-wrap gap-2.5">
                                {shotItems.map((sc, idx) => (
                                  <button
                                    key={sc.url}
                                    type="button"
                                    onClick={() => openLightbox(shotItems, idx)}
                                    className="group relative h-28 w-20 overflow-hidden rounded-lg border border-slate-200 bg-slate-100"
                                  >
                                    <img
                                      src={sc.url}
                                      alt={sc.title}
                                      className="h-full w-full object-cover transition group-hover:scale-105"
                                    />
                                    <span className="absolute bottom-1 right-1 rounded bg-black/65 px-1 py-0.2 text-[9.5px] text-white">
                                      #{idx + 1}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Products table */}
                          {activePf.products.length > 0 && (
                            <div className="overflow-x-auto rounded-xl border border-slate-200">
                              <table className="w-full min-w-[680px] text-left text-[12px]">
                                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500">
                                  <tr>
                                    <th className="w-12 px-3 py-2">#</th>
                                    <th className="px-3 py-2">同行商品</th>
                                    <th className="w-28 px-3 py-2">相似判定</th>
                                    <th className="w-28 px-3 py-2">价格/说明</th>
                                    <th className="w-24 px-3 py-2">销量</th>
                                    <th className="w-36 px-3 py-2">店铺/标签</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {activePf.products.map((it, idx) => (
                                    <tr key={idx} className="hover:bg-slate-50/70">
                                      <td className="px-3 py-2 font-mono text-[11px] text-slate-400">
                                        {it.screen ? `S${it.screen}` : idx + 1}
                                        {it.position ? `·${it.position}` : ''}
                                      </td>
                                      <td className="px-3 py-2 text-slate-800">
                                        <div className="flex items-center gap-2">
                                          {it.image_url && (
                                            <img
                                              src={it.image_url}
                                              alt={it.title || ''}
                                              className="h-9 w-9 shrink-0 cursor-pointer rounded-md border border-slate-200 object-cover"
                                              onClick={() =>
                                                openLightbox(
                                                  [
                                                    {
                                                      url: it.image_url!,
                                                      title: it.title || '同行商品',
                                                      desc: it.detail || it.price || '',
                                                      sourceUrl: it.url,
                                                    },
                                                  ],
                                                  0
                                                )
                                              }
                                            />
                                          )}
                                          <div className="min-w-0 font-medium text-slate-900">
                                            {it.url ? (
                                              <a
                                                href={it.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1 text-indigo-700 hover:underline"
                                              >
                                                <span>{it.title || '查看商品'}</span>
                                                <ExternalLink className="h-3 w-3 shrink-0" />
                                              </a>
                                            ) : (
                                              it.title || '—'
                                            )}
                                          </div>
                                        </div>
                                      </td>
                                      <td className="px-3 py-2">
                                        {it.similarity ? (
                                          <span
                                            className={`inline-block rounded-full px-2 py-0.5 text-[10.5px] font-medium ${similarityCls(it.similarity)}`}
                                          >
                                            {it.similarity}
                                          </span>
                                        ) : (
                                          <span className="text-slate-400">—</span>
                                        )}
                                      </td>
                                      <td className="px-3 py-2">
                                        <div className="font-mono font-bold text-slate-900">
                                          {typeof it.priceValue === 'number'
                                            ? fmtMoney(it.priceValue)
                                            : it.price || '—'}
                                        </div>
                                        {it.detail && (
                                          <div className="text-[10.5px] text-slate-500">
                                            {it.detail}
                                          </div>
                                        )}
                                      </td>
                                      <td className="px-3 py-2 text-slate-600">{it.sales || '—'}</td>
                                      <td className="px-3 py-2">
                                        {it.shop && (
                                          <div className="text-[11px] font-medium text-slate-700">
                                            {it.shop}
                                          </div>
                                        )}
                                        {Array.isArray(it.tags) && it.tags.length > 0 && (
                                          <div className="mt-0.5 flex flex-wrap gap-1">
                                            {it.tags.slice(0, 4).map((tg) => (
                                              <span
                                                key={tg}
                                                className="rounded bg-slate-100 px-1.5 py-0.2 text-[10px] text-slate-600"
                                              >
                                                {tg}
                                              </span>
                                            ))}
                                          </div>
                                        )}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}

                          {activePf.notes.length > 0 && (
                            <ul className="space-y-1 text-[11px] text-slate-500">
                              {activePf.notes.map((n, idx) => (
                                <li key={idx}>• {n}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ) : (
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-3 text-[12px] text-slate-500">
                          <span>
                            暂未在 <code>data/reports/competitor/</code> 中匹配到该品的历史核价 JSON。
                          </span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => triggerMobileRun('keyword', kw)}
                            className="font-semibold text-rose-600 hover:underline disabled:opacity-50"
                          >
                            立即真机重查 →
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })
              )}

              {/* Screenshots gallery */}
              {data.screenshots.length > 0 && (
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="flex items-center gap-2 text-[13.5px] font-bold text-slate-900">
                      <Camera className="h-4 w-4 text-slate-500" />
                      真机搜索截图库（data/assets/competitor/）
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        {data.screenshots.length} 张
                      </span>
                    </h3>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
                    {data.screenshots.map((sc, idx) => {
                      const lb: LightboxItem[] = data.screenshots.map((x) => ({
                        url: x.url,
                        title: x.name,
                        desc: `${x.date} · ${x.rel}`,
                        fileName: x.name,
                      }));
                      return (
                        <button
                          key={sc.rel}
                          type="button"
                          onClick={() => openLightbox(lb, idx)}
                          className="group overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-left transition hover:border-indigo-300"
                        >
                          <div className="aspect-[3/4] w-full overflow-hidden bg-slate-100">
                            <img
                              src={sc.url}
                              alt={sc.name}
                              className="h-full w-full object-cover transition group-hover:scale-105"
                            />
                          </div>
                          <div className="px-2 py-1.5">
                            <div className="truncate text-[11px] font-medium text-slate-800">
                              {sc.name}
                            </div>
                            <div className="font-mono text-[10px] text-slate-400">{sc.date}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Unmatched historical price files */}
              {watchedMatches.unmatched.length > 0 && (
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <button
                    type="button"
                    onClick={() => setShowOtherPriceFiles((v) => !v)}
                    className="flex w-full items-center justify-between px-5 py-3.5 text-left text-[13px] font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <span className="flex items-center gap-2">
                      {showOtherPriceFiles ? (
                        <ChevronDown className="h-4 w-4 text-slate-500" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-slate-500" />
                      )}
                      历史其他关键词核价记录（{watchedMatches.unmatched.length} 份）
                    </span>
                  </button>
                  {showOtherPriceFiles && (
                    <div className="divide-y divide-slate-100 border-t border-slate-100">
                      {watchedMatches.unmatched.map((pf) => (
                        <div
                          key={pf.rel}
                          className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-[12px]"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                              {pf.date}
                            </span>
                            <span className="font-semibold text-slate-900">{pf.keyword}</span>
                            <span className="text-slate-500">
                              有效 {pf.stats.count} 条 · 最低 {fmtMoney(pf.stats.min)} / 中位{' '}
                              {fmtMoney(pf.stats.median)} / 最高 {fmtMoney(pf.stats.max)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setSearchQuery(pf.keyword)}
                              className="text-[11px] font-medium text-rose-600 hover:underline"
                            >
                              填入搜索框重查
                            </button>
                            <a
                              href={pf.fileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 text-[11px] text-indigo-600 hover:underline"
                            >
                              JSON <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </div>
          )}

          {/* ===== TAB 2: REPORTS ===== */}
          {activeTab === 'reports' && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[290px_minmax(0,1fr)]">
              <aside className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                <div className="mb-2 px-2 text-[12px] font-bold text-slate-700">
                  同行巡检报告（{data.mdReports.length}）
                </div>
                {data.mdReports.length === 0 ? (
                  <div className="px-2 py-6 text-center text-[12px] text-slate-400">
                    暂无 Markdown 巡检报告
                  </div>
                ) : (
                  <div className="space-y-1">
                    {data.mdReports.map((rep) => {
                      const active = activeMdReport?.rel === rep.rel;
                      return (
                        <button
                          key={rep.rel}
                          type="button"
                          onClick={() => setSelectedReportRel(rep.rel)}
                          className={`flex w-full flex-col rounded-xl px-3 py-2 text-left transition ${
                            active
                              ? 'bg-slate-900 text-white shadow-sm'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <span className="truncate text-[12.5px] font-semibold">{rep.name}</span>
                          <span
                            className={`mt-0.5 font-mono text-[10.5px] ${
                              active ? 'text-slate-300' : 'text-slate-400'
                            }`}
                          >
                            {rep.date || '—'} · {(rep.size / 1024).toFixed(1)} KB
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </aside>

              <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                {activeMdReport ? (
                  <>
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div className="min-w-0">
                        <h3 className="truncate text-[15px] font-bold text-slate-900">
                          {activeMdReport.name}
                        </h3>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                          data/reports/{activeMdReport.rel}
                        </div>
                      </div>
                      <a
                        href={activeMdReport.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11.5px] font-medium text-slate-700 hover:bg-slate-50"
                      >
                        打开源文件 <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                    <div
                      className="prose prose-sm max-w-none prose-headings:font-bold prose-headings:text-slate-900 prose-a:text-indigo-600 prose-table:text-[12px] prose-th:bg-slate-50 prose-th:px-2.5 prose-th:py-1.5 prose-td:px-2.5 prose-td:py-1.5"
                      dangerouslySetInnerHTML={{ __html: activeReportHtml }}
                    />
                  </>
                ) : (
                  <div className="py-12 text-center text-sm text-slate-400">
                    请从左侧选择一份同行巡检报告
                  </div>
                )}
              </section>
            </div>
          )}
        </>
      )}

      {/* Lightbox Modal */}
      <LightboxModal
        items={lightboxState?.items || []}
        index={lightboxState ? lightboxState.index : null}
        onClose={() => setLightboxState(null)}
        onChangeIndex={(nextIdx) =>
          setLightboxState((cur) => (cur ? { ...cur, index: nextIdx } : null))
        }
      />
    </div>
  );
}
