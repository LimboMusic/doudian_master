import { useState } from 'react';
import {
  BarChart3,
  Calculator,
  Check,
  Compass,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Link2,
  ListTodo,
  Radar,
  RefreshCw,
  Store,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useLiveEvents } from './hooks/useLiveEvents';
import { copyToClipboard, formatTime } from './lib/format';
import { useRoute } from './lib/router';
import type { PageId } from './types';
import { ChecklistPage } from './pages/ChecklistPage';
import { DailyReportPage } from './pages/DailyReportPage';
import { SelectionPage } from './pages/SelectionPage';
import { CompetitorPage } from './pages/CompetitorPage';
import { MainImagePage } from './pages/MainImagePage';
import { PricingPage } from './pages/PricingPage';
import { ReportsHubPage } from './pages/ReportsHubPage';

const NAV_ITEMS: { id: PageId; label: string; desc: string; icon: typeof BarChart3 }[] = [
  { id: 'checklist', label: '每日运营清单', desc: '必做 · 周期 · 打卡', icon: ListTodo },
  { id: 'daily', label: '经营日报', desc: '趋势 · 曝光 · 订单', icon: BarChart3 },
  { id: 'selection', label: '选品中心', desc: '批次 · 竞店 · 快照', icon: Compass },
  { id: 'competitor', label: '同行竞争', desc: '真机核价 · 防卷价', icon: Radar },
  { id: 'pricing', label: '新品定价试算台', desc: '券后 · 净利实时算', icon: Calculator },
  { id: 'main-image', label: '主图优化看板', desc: '3:4 对比 · 批注', icon: ImageIcon },
  { id: 'reports', label: '运营报告中心', desc: 'MD / 历史 HTML', icon: FileText },
];

const QUICK_LINKS = [
  { label: '抖店后台', url: 'https://fxg.jinritemai.com', tone: 'rose' },
  { label: '草稿箱/商品', url: 'https://fxg.jinritemai.com/ffa/g/list', tone: 'indigo' },
  { label: '电商罗盘', url: 'https://compass.jinritemai.com', tone: 'emerald' },
  { label: '妙手ERP', url: 'https://erp.91miaoshou.com', tone: 'sky' },
  { label: '晓风上货', url: 'https://xfdyorder.zzbtool.com', tone: 'amber' },
  { label: '蝉妈妈', url: 'https://www.chanmama.com', tone: 'orange' },
  { label: '1688', url: 'https://www.1688.com', tone: 'slate' },
] as const;

export default function App() {
  const { page: activePage, navigate } = useRoute();
  const [manualTick, setManualTick] = useState(0);
  const [manualUpdatedAt, setManualUpdatedAt] = useState<Date | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const { status, lastEvent, lastUpdatedAt, tick } = useLiveEvents();

  const handleOpenMainImage = (productId: string) => {
    navigate('main-image', { product: productId });
  };

  const handleCopyCurrentLink = async () => {
    const ok = await copyToClipboard(window.location.href);
    if (ok) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    }
  };

  const refreshKey = tick + manualTick;
  const displayUpdatedAt =
    manualUpdatedAt && (!lastUpdatedAt || manualUpdatedAt > lastUpdatedAt)
      ? manualUpdatedAt
      : lastUpdatedAt;

  const activeNav = NAV_ITEMS.find((n) => n.id === activePage)!;

  const handleManualRefresh = () => {
    setManualTick((t) => t + 1);
    setManualUpdatedAt(new Date());
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-900">
      {/* Sidebar */}
      <aside className="flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white">
        <div className="flex items-center gap-2.5 border-b border-slate-100 px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-orange-400 text-white shadow-sm">
            <Store className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-slate-900">抱抱玩具屋</div>
            <div className="truncate text-[11px] text-slate-500">抖店实时运营工作台</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? 'text-rose-300' : 'text-slate-400 group-hover:text-slate-700'
                  }`}
                />
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-semibold">{item.label}</div>
                  <div
                    className={`truncate text-[11px] ${
                      active ? 'text-slate-300' : 'text-slate-400'
                    }`}
                  >
                    {item.desc}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-4 text-[11px] leading-relaxed text-slate-500">
          <div className="font-medium text-slate-700">实时监听目录</div>
          <div className="mt-1 space-y-0.5 font-mono text-[10.5px] text-slate-400">
            <div>• data/reports/**</div>
            <div>• data/assets/**</div>
            <div>• data/competitor_snapshots/**</div>
            <div>• data/ops_data.db</div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Topbar */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="truncate text-[15px] font-bold text-slate-900">{activeNav.label}</h1>
            <span className="hidden rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500 sm:inline">
              {activeNav.desc}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {lastEvent?.file && (
              <span
                className="hidden max-w-[220px] truncate rounded-md bg-emerald-50 px-2 py-1 text-[11px] text-emerald-700 lg:inline"
                title={`最近变动: ${lastEvent.scope}/${lastEvent.file}`}
              >
                已同步: {lastEvent.file.split('/').pop()}
              </span>
            )}

            <div
              className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium ${
                status === 'connected'
                  ? 'bg-emerald-50 text-emerald-700'
                  : status === 'connecting'
                    ? 'bg-amber-50 text-amber-700'
                    : 'bg-rose-50 text-rose-700'
              }`}
            >
              {status === 'connected' ? (
                <>
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                  </span>
                  <Wifi className="h-3 w-3" />
                  <span>实时监听中</span>
                </>
              ) : status === 'connecting' ? (
                <>
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                  <span>连接中…</span>
                </>
              ) : (
                <>
                  <WifiOff className="h-3 w-3" />
                  <span>监听已断开</span>
                </>
              )}
            </div>

            <span className="hidden text-[11.5px] text-slate-400 sm:inline">
              更新 {formatTime(displayUpdatedAt)}
            </span>

            <button
              type="button"
              onClick={handleCopyCurrentLink}
              title={typeof window !== 'undefined' ? window.location.href : '复制当前页面深链'}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] font-medium text-slate-700 transition hover:bg-slate-50 active:scale-[0.98]"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                  <span className="text-emerald-700">已复制</span>
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5 text-slate-500" />
                  <span className="hidden md:inline">复制当前链接</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleManualRefresh}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] font-medium text-slate-700 transition hover:bg-slate-50 active:scale-[0.98]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              刷新
            </button>
          </div>
        </header>

        {/* Secondary quick-links bar */}
        <div className="flex shrink-0 items-center gap-2 overflow-x-auto border-b border-slate-200 bg-slate-50/90 px-6 py-1.5">
          <span className="shrink-0 text-[11px] font-semibold text-slate-400">后台直达：</span>
          {QUICK_LINKS.map((item) => (
            <a
              key={item.label}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600 shadow-[0_1px_1px_rgba(0,0,0,0.02)] transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
            >
              <span>{item.label}</span>
              <ExternalLink className="h-2.5 w-2.5 opacity-70" />
            </a>
          ))}
        </div>

        {/* Scrollable page body */}
        <main className="flex-1 overflow-y-auto p-6">
          {activePage === 'checklist' && <ChecklistPage refreshKey={refreshKey} />}
          {activePage === 'daily' && (
            <DailyReportPage refreshKey={refreshKey} onOpenMainImage={handleOpenMainImage} />
          )}
          {activePage === 'selection' && <SelectionPage refreshKey={refreshKey} />}
          {activePage === 'competitor' && <CompetitorPage refreshKey={refreshKey} />}
          {activePage === 'main-image' && <MainImagePage refreshKey={refreshKey} />}
          {activePage === 'pricing' && <PricingPage refreshKey={refreshKey} />}
          {activePage === 'reports' && <ReportsHubPage refreshKey={refreshKey} />}
        </main>
      </div>
    </div>
  );
}
