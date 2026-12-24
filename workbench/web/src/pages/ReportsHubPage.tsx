import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ClipboardCopy,
  Copy,
  ExternalLink,
  FileCode2,
  FileText,
  MessageSquarePlus,
  Search,
} from 'lucide-react';
import type { ReportListItem, ReportListResponse } from '../types';
import { copyToClipboard, formatFileSize } from '../lib/format';
import { renderRichMarkdown } from '../lib/markdown';
import { matchesIdentifier, useRoute } from '../lib/router';

interface Props {
  refreshKey: number;
}

const SKILLS = [
  { label: '罗盘巡店 (doudian-compass-patrol)', path: '.agents/skills/doudian-compass-patrol/SKILL.md' },
  { label: '滞销清理 (doudian-dongxiao-cleanup)', path: '.agents/skills/doudian-dongxiao-cleanup/SKILL.md' },
  { label: '版权排雷 (doudian-copyright-audit)', path: '.agents/skills/doudian-copyright-audit/SKILL.md' },
  { label: '主图优化 (doudian-main-image)', path: '.agents/skills/doudian-main-image/SKILL.md' },
  { label: '新品定价 (doudian-pricing)', path: '.agents/skills/doudian-pricing/SKILL.md' },
  { label: '经营日报 (doudian-daily-report)', path: '.agents/skills/doudian-daily-report/SKILL.md' },
];

function findReportMatch(
  items: ReportListItem[],
  fileParam?: string
): ReportListItem | undefined {
  if (!fileParam) return undefined;
  const exact = items.find((i) => i.rel === fileParam || i.name === fileParam);
  if (exact) return exact;
  return items.find(
    (i) => matchesIdentifier(i.rel, fileParam) || matchesIdentifier(i.name, fileParam)
  );
}

export function ReportsHubPage({ refreshKey }: Props) {
  const { params, updateQuery } = useRoute();
  const [data, setData] = useState<ReportListResponse>({ items: [], categories: [] });
  const [category, setCategory] = useState<string>(() => params.category || '全部');
  const [query, setQuery] = useState('');
  const [selectedRel, setSelectedRel] = useState<string>('');
  const [content, setContent] = useState<string>('');
  const [absPath, setAbsPath] = useState<string>('');
  const [loadingList, setLoadingList] = useState(true);
  const [loadingContent, setLoadingContent] = useState(false);
  const [note, setNote] = useState('');
  const [skillPath, setSkillPath] = useState(SKILLS[0].path);
  const [copied, setCopied] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/reports/list')
      .then((r) => r.json())
      .then((res: ReportListResponse) => {
        if (cancelled) return;
        setData(res);
        setSelectedRel((cur) => {
          const urlMatch = findReportMatch(res.items, params.file);
          if (urlMatch) return urlMatch.rel;
          if (cur && res.items.some((i) => i.rel === cur)) return cur;
          return res.items[0]?.rel || '';
        });
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingList(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  // Sync URL ?file= and ?category= -> state
  useEffect(() => {
    setCategory(params.category || '全部');
  }, [params.category]);

  useEffect(() => {
    if (!params.file || data.items.length === 0) return;
    const match = findReportMatch(data.items, params.file);
    if (match) {
      setSelectedRel(match.rel);
    }
  }, [params.file, data.items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.items.filter((item) => {
      if (category !== '全部' && item.category !== category) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.rel.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [data.items, category, query]);

  const activeItem: ReportListItem | null = useMemo(
    () => data.items.find((i) => i.rel === selectedRel) || null,
    [data.items, selectedRel]
  );

  useEffect(() => {
    if (!activeItem) {
      setContent('');
      setAbsPath('');
      return;
    }
    if (activeItem.ext !== '.md') {
      setContent('');
      setAbsPath('');
      return;
    }
    let cancelled = false;
    setLoadingContent(true);
    fetch(`/api/reports/content?path=${encodeURIComponent(activeItem.rel)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((res: { content?: string; absPath?: string } | null) => {
        if (!cancelled) {
          setContent(res?.content || '');
          setAbsPath(res?.absPath || '');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setContent('');
          setAbsPath('');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingContent(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeItem, refreshKey]);

  const renderedMd = useMemo(() => {
    if (!content) return '';
    return renderRichMarkdown(content);
  }, [content]);

  const handleCopyPrompt = async () => {
    if (!activeItem) return;
    const text = [
      `请参照技能文档 \`${skillPath}\`，基于以下运营报告继续执行/回答：`,
      `- 报告路径：\`data/reports/${activeItem.rel}\``,
      `- 分类：${activeItem.category}`,
      `- 我的批注与指令：${note.trim() || '请提炼核心行动项并给出下一步执行建议'}`,
    ].join('\n');
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleCopyPath = async () => {
    if (!activeItem) return;
    const target = absPath || `data/reports/${activeItem.rel}`;
    const ok = await copyToClipboard(target);
    if (ok) {
      setCopiedPath(true);
      setTimeout(() => setCopiedPath(false), 1600);
    }
  };

  return (
    <div className="mx-auto flex h-[calc(100vh-138px)] max-w-[1440px] flex-col gap-4">
      <div className="flex min-h-0 flex-1 gap-4">
        {/* Left list */}
        <div className="flex w-80 shrink-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="space-y-2.5 border-b border-slate-100 p-3.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索报告名称或日期…"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-[12.5px] focus:border-indigo-400 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {['全部', ...data.categories].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setCategory(cat);
                    updateQuery({ category: cat === '全部' ? null : cat }, { replace: true });
                  }}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                    category === cat
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {loadingList ? (
              <div className="py-10 text-center text-xs text-slate-400">正在扫描报告目录…</div>
            ) : filtered.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">没有匹配的报告</div>
            ) : (
              filtered.map((item) => {
                const active = item.rel === selectedRel;
                return (
                  <button
                    key={item.rel}
                    type="button"
                    onClick={() => {
                      setSelectedRel(item.rel);
                      updateQuery({ file: item.rel }, { replace: true });
                    }}
                    className={`flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition ${
                      active
                        ? 'bg-indigo-50 text-indigo-900 ring-1 ring-indigo-200'
                        : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    {item.ext === '.md' ? (
                      <FileText className={`mt-0.5 h-4 w-4 shrink-0 ${active ? 'text-indigo-600' : 'text-slate-400'}`} />
                    ) : (
                      <FileCode2 className={`mt-0.5 h-4 w-4 shrink-0 ${active ? 'text-rose-500' : 'text-amber-500'}`} />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12.5px] font-semibold">{item.name}</div>
                      <div className="mt-1 flex items-center gap-1.5 text-[10.5px] text-slate-400">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">
                          {item.category}
                        </span>
                        <span>{formatFileSize(item.size)}</span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right preview */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {activeItem ? (
            <>
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3">
                <div className="min-w-0">
                  <div className="truncate text-[14px] font-bold text-slate-900">{activeItem.name}</div>
                  <div className="truncate text-[11px] font-mono text-slate-400">
                    {absPath || `data/reports/${activeItem.rel}`}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyPath}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  >
                    {copiedPath ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                    {copiedPath ? '已复制路径' : '复制本地路径'}
                  </button>
                  <a
                    href={activeItem.rawUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                  >
                    新标签打开原始文件
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto p-5">
                {activeItem.ext === '.md' ? (
                  loadingContent ? (
                    <div className="py-12 text-center text-sm text-slate-400">加载 Markdown 内容中…</div>
                  ) : (
                    <article
                      className="md-body max-w-none"
                      dangerouslySetInnerHTML={{ __html: renderedMd }}
                    />
                  )
                ) : (
                  <iframe
                    title={activeItem.name}
                    src={activeItem.rawUrl}
                    className="h-full min-h-[560px] w-full rounded-xl border border-slate-200"
                  />
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center text-sm text-slate-400">
              从左侧选择一份报告进行预览
            </div>
          )}
        </div>
      </div>

      {/* Bottom Agent Collaboration Bar */}
      <div className="shrink-0 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-700 shrink-0">
            <MessageSquarePlus className="h-4 w-4 text-indigo-500" />
            <span>Agent 协同</span>
          </div>
          <select
            value={skillPath}
            onChange={(e) => setSkillPath(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[12px] text-slate-700 focus:border-indigo-400 focus:outline-none"
          >
            {SKILLS.map((s) => (
              <option key={s.path} value={s.path}>
                {s.label}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="输入批注或指令（例如：按报告里的 Top 3 滞销品生成下架确认清单）…"
            className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-[12.5px] focus:border-indigo-400 focus:bg-white focus:outline-none"
          />
          <button
            type="button"
            onClick={handleCopyPrompt}
            disabled={!activeItem}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-[12px] font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
            {copied ? '已复制 Prompt' : '一键复制 Prompt'}
          </button>
        </div>
      </div>
    </div>
  );
}
