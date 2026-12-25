import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  LayoutDashboard,
  ListTodo,
  Loader2,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { copyToClipboard } from '../lib/format';
import { renderRichMarkdown } from '../lib/markdown';
import { useRoute } from '../lib/router';
import type {
  ChecklistApiResponse,
  ChecklistLink,
  ChecklistOwner,
  ChecklistState,
  CustomTodoItem,
  PageId,
} from '../types';

interface Props {
  refreshKey: number;
}

type OwnerFilter = 'all' | ChecklistOwner;

const OWNER_META: Record<
  ChecklistOwner,
  { label: string; badgeClass: string; icon: typeof User }
> = {
  human: {
    label: '人工处理',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    icon: User,
  },
  agent: {
    label: 'Agent 自动',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    icon: Bot,
  },
  hybrid: {
    label: '人机协同',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    icon: Users,
  },
};

function getTodayStr(): string {
  const shifted = new Date(Date.now() - 4 * 60 * 60 * 1000);
  return `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, '0')}-${String(
    shifted.getDate()
  ).padStart(2, '0')}`;
}

function shiftDateStr(dateStr: string, deltaDays: number): string {
  const base = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(base.getTime())) return dateStr;
  base.setDate(base.getDate() + deltaDays);
  return `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(
    base.getDate()
  ).padStart(2, '0')}`;
}

function formatNowTime(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

interface SessionTranscriptMessage {
  role: 'user' | 'assistant';
  text: string;
  createdAt?: string;
  model?: string;
  stepIndex: number;
}

interface SessionDrawerState {
  taskId: string;
  taskTitle: string;
  sessionId: string;
  title: string;
  loading: boolean;
  exists: boolean;
  totalSteps: number;
  messages: SessionTranscriptMessage[];
  error?: string;
}

function formatIsoToBeijing(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function ChecklistPage({ refreshKey }: Props) {
  const { params, navigate, updateQuery } = useRoute();
  const [data, setData] = useState<ChecklistApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ownerFilter, setOwnerFilter] = useState<OwnerFilter>('all');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);
  const [newTodoText, setNewTodoText] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [drawer, setDrawer] = useState<SessionDrawerState | null>(null);
  const [followUpText, setFollowUpText] = useState('');
  const [sendingFollowUp, setSendingFollowUp] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((cur) => (cur === msg ? null : cur)), 2400);
  }, []);

  const todayStr = data?.hints.today || getTodayStr();
  const selectedDate =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : todayStr;

  const fetchChecklist = useCallback(async () => {
    try {
      const qs =
        params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
          ? `?date=${encodeURIComponent(params.date)}`
          : '';
      const res = await fetch(`/api/checklist${qs}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`加载失败 (${res.status})`);
      const json: ChecklistApiResponse = await res.json();
      setData(json);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载清单失败');
    } finally {
      setLoading(false);
    }
  }, [params.date]);

  useEffect(() => {
    fetchChecklist();
  }, [fetchChecklist, refreshKey]);

  // Auto-rollover at 04:00 local time even if browser tab stays open overnight
  useEffect(() => {
    let lastOpDay = getTodayStr();
    const timer = setInterval(() => {
      const currentOpDay = getTodayStr();
      if (currentOpDay !== lastOpDay) {
        const prevOpDay = lastOpDay;
        lastOpDay = currentOpDay;
        if (params.date === prevOpDay) {
          updateQuery({ date: null });
        }
        fetchChecklist();
      }
    }, 60 * 1000);
    return () => clearInterval(timer);
  }, [fetchChecklist, params.date, updateQuery]);

  const persistState = useCallback(async (nextState: ChecklistState) => {
    setData((prev) => (prev ? { ...prev, state: nextState } : prev));
    setSaving(true);
    try {
      const qs = `?date=${encodeURIComponent(selectedDate)}`;
      const res = await fetch(`/api/checklist${qs}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextState),
      });
      if (!res.ok) throw new Error(`保存失败 (${res.status})`);
      const json = await res.json();
      if (json?.state && json?.hints) {
        setData((prev) => ({
          state: json.state,
          hints: json.hints,
          sessionStates: prev?.sessionStates,
        }));
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  }, [selectedDate]);

  const openSessionDrawer = useCallback(
    async (taskId: string, taskTitle: string, sessionId: string, title?: string) => {
      const cleanTitle = (title || taskTitle).replace(/\s*\(\d{2}:\d{2}\)\s*$/, '');
      setFollowUpText('');
      setDrawer({
        taskId,
        taskTitle,
        sessionId,
        title: cleanTitle,
        loading: true,
        exists: true,
        totalSteps: 0,
        messages: [],
      });
      try {
        const res = await fetch(`/api/checklist/session/${encodeURIComponent(sessionId)}`, {
          cache: 'no-store',
        });
        if (!res.ok) throw new Error(`加载失败 (${res.status})`);
        const json = await res.json();
        setDrawer({
          taskId,
          taskTitle,
          sessionId,
          title: cleanTitle,
          loading: false,
          exists: Boolean(json.exists),
          totalSteps: Number(json.totalSteps || 0),
          messages: Array.isArray(json.messages) ? json.messages : [],
        });
      } catch (err) {
        setDrawer({
          taskId,
          taskTitle,
          sessionId,
          title: cleanTitle,
          loading: false,
          exists: false,
          totalSteps: 0,
          messages: [],
          error: err instanceof Error ? err.message : '读取汇报记录失败',
        });
      }
    },
    []
  );

  const handleDispatchTask = async (taskId: string, title: string, prompt: string) => {
    setDispatchingId(taskId);
    try {
      const res = await fetch('/api/checklist/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskId, title, prompt }),
      });
      if (!res.ok) throw new Error('派发失败');
      const json = await res.json();
      await copyToClipboard(prompt);
      if (json.mode === 'api') {
        showToast(`已派发给 Agent 执行：${title}`);
      } else {
        showToast('已唤起 Antigravity 并复制指令到剪贴板');
      }
    } catch {
      await copyToClipboard(prompt);
      showToast('已复制指令到剪贴板，可直接粘贴给 Agent');
    } finally {
      setDispatchingId(null);
    }
  };

  const handleSendFollowUp = async () => {
    if (!drawer || !followUpText.trim()) return;
    const userAsk = followUpText.trim();
    const prompt = `接续今天「${drawer.taskTitle}」（原会话 ID: ${drawer.sessionId}）的进展，请继续处理：\n${userAsk}`;
    setSendingFollowUp(true);
    try {
      const res = await fetch('/api/checklist/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId: drawer.taskId,
          title: `${drawer.title} · 追问`,
          prompt,
        }),
      });
      await copyToClipboard(prompt);
      if (res.ok) {
        const json = await res.json();
        setFollowUpText('');
        showToast(
          json.mode === 'api'
            ? '追问已派发给 Agent 执行'
            : '已唤起 Antigravity 并复制追问指令'
        );
      } else {
        showToast('已复制追问指令到剪贴板');
      }
    } catch {
      await copyToClipboard(prompt);
      showToast('已复制追问指令到剪贴板');
    } finally {
      setSendingFollowUp(false);
    }
  };

  const state = data?.state;
  const hints = data?.hints;

  const dayChecks = useMemo(() => {
    return state?.dailyChecks?.[selectedDate] || {};
  }, [state, selectedDate]);

  const dayCustomTodos = useMemo(() => {
    return state?.customTodos?.[selectedDate] || [];
  }, [state, selectedDate]);

  const filteredDailyTasks = useMemo(() => {
    if (!state) return [];
    if (ownerFilter === 'all') return state.dailyTasks;
    return state.dailyTasks.filter((t) => t.owner === ownerFilter);
  }, [state, ownerFilter]);

  const totalDaily = state?.dailyTasks.length || 0;
  const { doneDaily, issueDaily } = useMemo(() => {
    if (!state) return { doneDaily: 0, issueDaily: 0 };
    let done = 0;
    let issues = 0;
    for (const t of state.dailyTasks) {
      const s = data?.sessionStates?.[t.id];
      const running =
        s?.status === 'running' ||
        s?.runState === 'RUN_STATE_RUNNING' ||
        s?.runState === 'RUN_STATE_CANCELLING';
      const hasIss = !running && Boolean(s?.issue) && !dayChecks[t.id]?.done;
      if (hasIss) {
        issues += 1;
      } else if (!running && Boolean(dayChecks[t.id]?.done)) {
        done += 1;
      }
    }
    return { doneDaily: done, issueDaily: issues };
  }, [state, dayChecks, data?.sessionStates]);
  const progressPct = totalDaily > 0 ? Math.round((doneDaily / totalDaily) * 100) : 0;

  const handleToggleDaily = (taskId: string) => {
    if (!state) return;
    const prev = state.dailyChecks[selectedDate]?.[taskId];
    const sessionState = data?.sessionStates?.[taskId];
    const isRunning =
      sessionState?.status === 'running' ||
      sessionState?.runState === 'RUN_STATE_RUNNING' ||
      sessionState?.runState === 'RUN_STATE_CANCELLING';
    if (isRunning) {
      showToast('对应会话的 Agent 正在运行，运行完毕后自动打勾');
      return;
    }
    const nextDone = !prev?.done;
    const nextRec = {
      ...prev,
      done: nextDone,
      doneAt: nextDone ? formatNowTime() : undefined,
      manualOverride: !nextDone && prev?.sessionId ? true : undefined,
    };
    const nextState: ChecklistState = {
      ...state,
      dailyChecks: {
        ...state.dailyChecks,
        [selectedDate]: {
          ...(state.dailyChecks[selectedDate] || {}),
          [taskId]: nextRec,
        },
      },
    };
    persistState(nextState);
  };

  const handleSaveNote = (taskId: string) => {
    if (!state) return;
    const prev = state.dailyChecks[selectedDate]?.[taskId] || { done: false };
    const nextState: ChecklistState = {
      ...state,
      dailyChecks: {
        ...state.dailyChecks,
        [selectedDate]: {
          ...(state.dailyChecks[selectedDate] || {}),
          [taskId]: {
            ...prev,
            note: noteDraft.trim() || undefined,
          },
        },
      },
    };
    setEditingNoteId(null);
    persistState(nextState);
  };

  const handleResetDay = () => {
    if (!state) return;
    const nextChecks = { ...state.dailyChecks };
    delete nextChecks[selectedDate];
    persistState({
      ...state,
      dailyChecks: nextChecks,
    });
  };

  const handleAddCustomTodo = () => {
    const text = newTodoText.trim();
    if (!text || !state) return;
    const item: CustomTodoItem = {
      id: `todo-${Date.now().toString(36)}`,
      text,
      done: false,
      createdAt: formatNowTime(),
    };
    const nextList = [...dayCustomTodos, item];
    setNewTodoText('');
    persistState({
      ...state,
      customTodos: {
        ...state.customTodos,
        [selectedDate]: nextList,
      },
    });
  };

  const handleToggleCustomTodo = (todoId: string) => {
    if (!state) return;
    const nextList = dayCustomTodos.map((it) =>
      it.id === todoId ? { ...it, done: !it.done } : it
    );
    persistState({
      ...state,
      customTodos: {
        ...state.customTodos,
        [selectedDate]: nextList,
      },
    });
  };

  const handleDeleteCustomTodo = (todoId: string) => {
    if (!state) return;
    const nextList = dayCustomTodos.filter((it) => it.id !== todoId);
    persistState({
      ...state,
      customTodos: {
        ...state.customTodos,
        [selectedDate]: nextList,
      },
    });
  };

  const renderLinkButton = (link: ChecklistLink, key: string) => {
    if (link.page) {
      return (
        <button
          key={key}
          type="button"
          onClick={() => navigate(link.page as PageId, link.query)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11.5px] font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
        >
          <span>{link.label}</span>
        </button>
      );
    }
    if (link.url) {
      return (
        <a
          key={key}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11.5px] font-medium text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
        >
          <span>{link.label}</span>
          <ExternalLink className="h-3 w-3 opacity-70" />
        </a>
      );
    }
    return null;
  };

  if (loading && !data) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-slate-400">
        正在加载每日运营清单…
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg">
          <Check className="h-4 w-4 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Hero Summary Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <ListTodo className="h-4 w-4" />
              </span>
              <h2 className="text-lg font-bold text-slate-900">抱抱玩具屋 · 每日运营总控台</h2>
              {saving && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500">
                  保存中…
                </span>
              )}
            </div>
            <p className="text-[12.5px] text-slate-500">
              只看这一页就够了：Agent 跑完自动亮绿勾，点卡片直接看完整汇报并可继续追问；未跑的点一下直接派发。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
              <button
                type="button"
                title="查看前一天历史数据"
                onClick={() => updateQuery({ date: shiftDateStr(selectedDate, -1) })}
                className="flex h-8 w-7 items-center justify-center text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-900"
                aria-label="前一天"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <label className="inline-flex items-center gap-1.5 border-x border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => updateQuery({ date: e.target.value || null })}
                  className="bg-transparent text-xs font-semibold text-slate-800 outline-none"
                />
              </label>
              <button
                type="button"
                title="查看后一天"
                onClick={() => {
                  const nextDay = shiftDateStr(selectedDate, 1);
                  updateQuery({ date: nextDay === todayStr ? null : nextDay });
                }}
                disabled={selectedDate >= todayStr}
                className="flex h-8 w-7 items-center justify-center text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-35"
                aria-label="后一天"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            {selectedDate !== todayStr && (
              <button
                type="button"
                onClick={() => updateQuery({ date: null })}
                className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
              >
                回到今天
              </button>
            )}
            <button
              type="button"
              onClick={handleResetDay}
              title="清空当前日期的勾选记录"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              重置当日
            </button>
          </div>
        </div>

        {/* Progress + Filters */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
          <div className="flex min-w-[240px] flex-1 items-center gap-3">
            <div className="text-xs font-semibold text-slate-600">
              {selectedDate === todayStr ? '今日进度：' : `${selectedDate} 历史进度：`}
              <span className="ml-1 text-slate-900">
                {doneDaily} / {totalDaily}
              </span>
            </div>
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  progressPct === 100
                    ? 'bg-emerald-500'
                    : 'bg-gradient-to-r from-rose-500 to-orange-400'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span
              className={`text-xs font-bold ${
                progressPct === 100 ? 'text-emerald-600' : 'text-slate-700'
              }`}
            >
              {progressPct}%
            </span>
            {issueDaily > 0 && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                <span>{issueDaily} 项需处理</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 p-1 text-xs">
            {(
              [
                ['all', '全部'],
                ['human', '人工处理'],
                ['hybrid', '人机协同'],
                ['agent', 'Agent 自动'],
              ] as [OwnerFilter, string][]
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setOwnerFilter(val)}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  ownerFilter === val
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}
      </section>

      {/* Section 1: All 9 Daily Must-Do Tasks */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-bold text-slate-900">每日必做（共 {totalDaily} 项）</h3>
          <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-600">
            04:00 切日 · 自动同步
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredDailyTasks.map((task, idx) => {
            const check = dayChecks[task.id];
            const sessionState = data?.sessionStates?.[task.id];
            const isRunning =
              sessionState?.status === 'running' ||
              sessionState?.runState === 'RUN_STATE_RUNNING' ||
              sessionState?.runState === 'RUN_STATE_CANCELLING';
            const issue = sessionState?.issue || null;
            const hasIssue = !isRunning && Boolean(issue) && !check?.done;
            const isErrorIssue = hasIssue && issue?.level === 'error';
            const isDone = !isRunning && !hasIssue && Boolean(check?.done);
            const progress = sessionState?.progress;
            const hasStepList = Boolean(progress && progress.stepsTotal > 0);
            const stepPct = hasStepList
              ? Math.round(((progress?.stepsDone || 0) / Math.max(progress?.stepsTotal || 1, 1)) * 100)
              : 0;
            const ownerInfo = OWNER_META[task.owner];
            const OwnerIcon = ownerInfo.icon;
            const autoHint = hints?.daily?.[task.id];
            const reportLinks = autoHint?.reports || [];
            const hasSession = Boolean(check?.sessionId);

            return (
              <div
                key={task.id}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                  isRunning
                    ? 'border-sky-200 bg-sky-50/40'
                    : isErrorIssue
                      ? 'border-rose-300 bg-rose-50/45 shadow-sm'
                      : hasIssue
                        ? 'border-amber-300 bg-amber-50/45 shadow-sm'
                        : isDone
                          ? 'border-emerald-200 bg-emerald-50/35'
                          : 'border-slate-200 bg-white shadow-sm hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => handleToggleDaily(task.id)}
                      className="mt-0.5 shrink-0 text-slate-400 transition hover:text-emerald-600"
                      title={
                        isRunning
                          ? '对应会话的 Agent 正在运行，运行完毕后自动打勾'
                          : hasIssue
                            ? `遇到问题：${issue?.reason || ''}（点击可手动标记完成）`
                            : isDone
                              ? '取消完成'
                              : '标记完成'
                      }
                      aria-label={
                        isRunning
                          ? 'Agent 运行中'
                          : hasIssue
                            ? '遇到问题，点击可手动标记完成'
                            : isDone
                              ? '取消完成'
                              : '标记完成'
                      }
                    >
                      {isRunning ? (
                        <Loader2 className="h-6 w-6 animate-spin text-sky-500" />
                      ) : isErrorIssue ? (
                        <AlertTriangle className="h-6 w-6 text-rose-500" />
                      ) : hasIssue ? (
                        <AlertTriangle className="h-6 w-6 text-amber-500" />
                      ) : isDone ? (
                        <CheckCircle2 className="h-6 w-6 text-emerald-500" />
                      ) : (
                        <Circle className="h-6 w-6" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-md bg-slate-100 px-1.5 text-[11px] font-bold text-slate-500">
                          {idx + 1}
                        </span>
                        <span
                          className={`text-[14.5px] font-bold ${
                            isDone ? 'text-slate-600' : 'text-slate-900'
                          }`}
                        >
                          {task.title}
                        </span>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          <Clock className="h-3 w-3 text-slate-400" />
                          {task.timeSlot}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${ownerInfo.badgeClass}`}
                        >
                          <OwnerIcon className="h-3 w-3" />
                          {ownerInfo.label}
                        </span>
                        {isRunning && (
                          <span className="inline-flex items-center gap-1.5 rounded-md border border-sky-200 bg-sky-100 px-2 py-0.5 text-[11px] font-semibold text-sky-700">
                            <span className="relative flex h-2 w-2">
                              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-75" />
                              <span className="relative inline-flex h-2 w-2 rounded-full bg-sky-500" />
                            </span>
                            Agent 运行中…
                          </span>
                        )}
                        {hasIssue && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                              isErrorIssue
                                ? 'border-rose-300 bg-rose-100 text-rose-700'
                                : 'border-amber-300 bg-amber-100 text-amber-800'
                            }`}
                          >
                            <AlertTriangle className="h-3 w-3" />
                            <span>{isErrorIssue ? '执行报错' : '遇到问题 / 需处理'}</span>
                          </span>
                        )}
                        {isDone && progress && progress.totalSteps > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                            共 {progress.totalSteps} 步
                          </span>
                        )}
                        {autoHint?.badge && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                              autoHint.autoDone
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            <Sparkles className="h-3 w-3" />
                            {autoHint.badge}
                          </span>
                        )}
                      </div>

                      {/* Issue Alert Box */}
                      {hasIssue && issue && (
                        <div
                          className={`mt-2.5 flex items-start justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                            isErrorIssue
                              ? 'border-rose-200 bg-rose-100/75 text-rose-900'
                              : 'border-amber-200 bg-amber-100/75 text-amber-950'
                          }`}
                        >
                          <div className="flex min-w-0 items-start gap-2">
                            <AlertTriangle
                              className={`mt-0.5 h-4 w-4 shrink-0 ${
                                isErrorIssue ? 'text-rose-600' : 'text-amber-600'
                              }`}
                            />
                            <div className="min-w-0 leading-relaxed">
                              <span className="font-semibold">
                                {isErrorIssue ? '执行异常：' : '卡点提示：'}
                              </span>
                              <span>{issue.reason}</span>
                            </div>
                          </div>
                          {hasSession && check?.sessionId && (
                            <button
                              type="button"
                              onClick={() =>
                                openSessionDrawer(
                                  task.id,
                                  task.title,
                                  check.sessionId!,
                                  check.sessionTitle
                                )
                              }
                              className={`shrink-0 rounded-lg bg-white px-2 py-1 text-[11px] font-semibold shadow-sm transition ${
                                isErrorIssue
                                  ? 'text-rose-700 hover:bg-rose-50'
                                  : 'text-amber-800 hover:bg-amber-50'
                              }`}
                            >
                              追问处理
                            </button>
                          )}
                        </div>
                      )}

                      {/* Live Progress Panel (shown while running or when facing an issue) */}
                      {(isRunning || hasIssue) && progress && (progress.stepsTotal > 0 || progress.totalSteps > 0 || progress.currentStep) && (
                        <div
                          className={`mt-2.5 rounded-xl border px-3 py-2 text-[11.5px] ${
                            isRunning
                              ? 'border-sky-200/80 bg-white/80 text-slate-700'
                              : isErrorIssue
                                ? 'border-rose-200/80 bg-white/75 text-slate-700'
                                : 'border-amber-200/80 bg-white/75 text-slate-700'
                          }`}
                        >
                          {hasStepList ? (
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate font-semibold text-slate-800">
                                  步骤 {progress.stepsDone}/{progress.stepsTotal}
                                  {progress.currentStep ? ` · ${progress.currentStep}` : ''}
                                </span>
                                <span className="shrink-0 font-bold text-slate-500">{stepPct}%</span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ${
                                    isErrorIssue
                                      ? 'bg-rose-500'
                                      : hasIssue
                                        ? 'bg-amber-500'
                                        : 'bg-sky-500'
                                  }`}
                                  style={{ width: `${stepPct}%` }}
                                />
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                {progress.steps.map((st, sIdx) => {
                                  const stDone = st.status === 'done' || st.status === 'completed';
                                  const stRun = st.status === 'in_progress' || st.status === 'running';
                                  const stFail = st.status === 'failed' || st.status === 'error';
                                  return (
                                    <span
                                      key={`${task.id}-st-${sIdx}`}
                                      title={`${st.title} (${st.status})`}
                                      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] ${
                                        stFail
                                          ? 'bg-rose-100 font-semibold text-rose-700'
                                          : stRun
                                            ? 'bg-sky-100 font-semibold text-sky-700'
                                            : stDone
                                              ? 'bg-emerald-50 text-emerald-700'
                                              : 'bg-slate-100 text-slate-500'
                                      }`}
                                    >
                                      <span
                                        className={`h-1.5 w-1.5 rounded-full ${
                                          stFail
                                            ? 'bg-rose-500'
                                            : stRun
                                              ? 'animate-pulse bg-sky-500'
                                              : stDone
                                                ? 'bg-emerald-500'
                                                : 'bg-slate-300'
                                        }`}
                                      />
                                      <span className="max-w-[120px] truncate">{st.title}</span>
                                    </span>
                                  );
                                })}
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate">
                                <span className="font-semibold text-slate-800">
                                  当前进度：第 {progress.totalSteps} 步
                                </span>
                                {progress.currentStep ? ` · ${progress.currentStep}` : ''}
                              </span>
                              {isRunning && (
                                <span className="shrink-0 text-[10.5px] font-semibold text-sky-600">
                                  实时更新中
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Direct 4180 AI Report / HTML / Board Links */}
                      {reportLinks.length > 0 && (
                        <div className="mt-2.5 flex flex-col gap-1.5">
                          {reportLinks.map((rep, rIdx) => {
                            const content = (
                              <>
                                <span className="flex min-w-0 items-center gap-2 text-xs font-semibold text-emerald-800">
                                  <LayoutDashboard className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                                  <span className="truncate">{rep.label}</span>
                                </span>
                                <span className="flex items-center gap-1.5 shrink-0">
                                  {rep.kind === 'html' && (
                                    <span className="rounded bg-emerald-200/70 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                                      HTML
                                    </span>
                                  )}
                                  <span className="inline-flex items-center gap-0.5 rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-emerald-700 shadow-sm">
                                    <span>打开报告</span>
                                    <ArrowUpRight className="h-3 w-3" />
                                  </span>
                                </span>
                              </>
                            );

                            if (rep.page) {
                              return (
                                <button
                                  key={`${task.id}-rep-${rIdx}`}
                                  type="button"
                                  onClick={() => navigate(rep.page as PageId, rep.query)}
                                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/85 px-3 py-2 text-left transition hover:border-emerald-300 hover:bg-emerald-100/80"
                                >
                                  {content}
                                </button>
                              );
                            }
                            if (rep.url) {
                              return (
                                <a
                                  key={`${task.id}-rep-${rIdx}`}
                                  href={rep.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/85 px-3 py-2 text-left transition hover:border-emerald-300 hover:bg-emerald-100/80"
                                >
                                  {content}
                                </a>
                              );
                            }
                            return null;
                          })}
                        </div>
                      )}

                      {/* Primary Action: View Agent Report Drawer directly in Browser */}
                      {hasSession && check?.sessionId && (
                        <button
                          type="button"
                          onClick={() =>
                            openSessionDrawer(
                              task.id,
                              task.title,
                              check.sessionId!,
                              check.sessionTitle
                            )
                          }
                          className="mt-2.5 flex w-full items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/90 px-3 py-2 text-left transition hover:border-indigo-300 hover:bg-indigo-100/80"
                        >
                          <span className="flex min-w-0 items-center gap-2 text-xs font-semibold text-indigo-800">
                            <FileText className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                            <span className="truncate">
                              查看本次 Agent 汇报
                              {check.sessionTitle ? ` · ${check.sessionTitle}` : ''}
                            </span>
                          </span>
                          <span className="shrink-0 rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-indigo-700 shadow-sm">
                            展开
                          </span>
                        </button>
                      )}

                      <p className="mt-2 text-xs leading-relaxed text-slate-500">{task.summary}</p>
                    </div>
                  </div>
                </div>

                {/* Clean Footer Actions */}
                <div className="mt-3.5 space-y-2 border-t border-slate-100 pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {task.agentPrompt && (
                        <button
                          type="button"
                          disabled={dispatchingId === task.id}
                          title={task.agentPrompt}
                          onClick={() =>
                            handleDispatchTask(task.id, task.title, task.agentPrompt!)
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11.5px] font-medium text-white transition hover:bg-slate-800 active:scale-[0.98] disabled:opacity-60"
                        >
                          {dispatchingId === task.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Send className="h-3 w-3 text-rose-300" />
                          )}
                          <span>{hasSession ? '重新派发' : '派发给 Agent'}</span>
                        </button>
                      )}
                      {task.links?.map((link, lIdx) =>
                        renderLinkButton(link, `${task.id}-link-${lIdx}`)
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (editingNoteId === task.id) {
                          setEditingNoteId(null);
                        } else {
                          setEditingNoteId(task.id);
                          setNoteDraft(check?.note || '');
                        }
                      }}
                      className="text-[11.5px] font-medium text-slate-400 hover:text-slate-700"
                    >
                      {check?.note ? '改备注' : '+ 备注'}
                    </button>
                  </div>

                  {check?.note && editingNoteId !== task.id && (
                    <div className="rounded-lg bg-amber-50/70 px-2.5 py-1.5 text-xs text-amber-900">
                      备注：{check.note}
                    </div>
                  )}

                  {editingNoteId === task.id && (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveNote(task.id);
                        }}
                        placeholder="写一句今天的进展或待跟进事项…"
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs outline-none focus:border-indigo-400"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveNote(task.id)}
                        className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-700"
                      >
                        保存
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 2: Today's Ad-hoc Custom Todos */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">{selectedDate} 临时待办</h3>
            <p className="mt-0.5 text-xs text-slate-400">
              随手记当天临时要跟进的杂事（例如：追 1688 退款、核对某笔动销签收、给新品补绑 7 折券）
            </p>
          </div>
          <span className="text-xs font-medium text-slate-500">
            已完成 {dayCustomTodos.filter((t) => t.done).length} / {dayCustomTodos.length}
          </span>
        </div>

        <div className="mt-3 flex gap-2">
          <input
            type="text"
            value={newTodoText}
            onChange={(e) => setNewTodoText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleAddCustomTodo();
            }}
            placeholder="输入一条临时待办，回车添加…"
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-800 outline-none transition focus:border-indigo-400 focus:bg-white"
          />
          <button
            type="button"
            onClick={handleAddCustomTodo}
            disabled={!newTodoText.trim()}
            className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
            添加
          </button>
        </div>

        {dayCustomTodos.length > 0 ? (
          <ul className="mt-3 divide-y divide-slate-100">
            {dayCustomTodos.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 py-2.5 text-xs"
              >
                <button
                  type="button"
                  onClick={() => handleToggleCustomTodo(item.id)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                >
                  {item.done ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                  ) : (
                    <Circle className="h-4 w-4 shrink-0 text-slate-300" />
                  )}
                  <span
                    className={
                      item.done ? 'text-slate-400 line-through' : 'font-medium text-slate-800'
                    }
                  >
                    {item.text}
                  </span>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] text-slate-400">{item.createdAt}</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteCustomTodo(item.id)}
                    className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="删除"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-3 rounded-xl border border-dashed border-slate-200 py-5 text-center text-xs text-slate-400">
            今天还没有临时待办
          </div>
        )}
      </section>

      {/* Clean Report & Follow-up Drawer */}
      {drawer && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]"
          onClick={() => setDrawer(null)}
        >
          <div
            className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 shrink-0 text-indigo-600" />
                  <h3 className="truncate text-sm font-bold text-slate-900">{drawer.title}</h3>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  共 {drawer.messages.length} 条关键对话 · 无需离开浏览器即可完整复盘
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    await copyToClipboard(drawer.title);
                    showToast('已复制会话标题');
                  }}
                  title="复制标题"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                >
                  <Copy className="h-3 w-3" />
                  <span>复制标题</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDrawer(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  aria-label="关闭"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {drawer.loading ? (
                <div className="flex h-40 items-center justify-center gap-2 text-xs text-slate-400">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>正在加载本次任务汇报…</span>
                </div>
              ) : drawer.error ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
                  {drawer.error}
                </div>
              ) : !drawer.exists || drawer.messages.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
                  暂无可展示的汇报内容。
                </div>
              ) : (
                drawer.messages.map((msg, i) => (
                  <div
                    key={`${msg.stepIndex}-${i}`}
                    className={`rounded-2xl border p-4 ${
                      msg.role === 'user'
                        ? 'border-indigo-100 bg-indigo-50/50'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between text-[11px]">
                      <span
                        className={`font-semibold ${
                          msg.role === 'user' ? 'text-indigo-700' : 'text-slate-700'
                        }`}
                      >
                        {msg.role === 'user' ? '指令' : 'Agent 汇报'}
                      </span>
                      <span className="text-slate-400">
                        {formatIsoToBeijing(msg.createdAt)}
                      </span>
                    </div>
                    {msg.role === 'user' ? (
                      <div className="whitespace-pre-wrap text-xs leading-relaxed text-slate-800">
                        {msg.text}
                      </div>
                    ) : (
                      <div
                        className="prose prose-xs max-w-none text-xs leading-relaxed text-slate-800 prose-headings:text-slate-900 prose-table:text-[11px]"
                        dangerouslySetInnerHTML={{ __html: renderRichMarkdown(msg.text) }}
                      />
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Bottom Follow-up Bar */}
            <div className="border-t border-slate-200 bg-slate-50 p-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={followUpText}
                  onChange={(e) => setFollowUpText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !sendingFollowUp) handleSendFollowUp();
                  }}
                  placeholder="看完汇报想继续追问或拍板执行？直接输入并回车派发…"
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-800 outline-none focus:border-indigo-400"
                />
                <button
                  type="button"
                  disabled={!followUpText.trim() || sendingFollowUp}
                  onClick={handleSendFollowUp}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {sendingFollowUp ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5 text-rose-300" />
                  )}
                  <span>继续追问</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
