import { useCallback, useEffect, useState } from "react";

import { fetchHookUsage } from "@/api/client";
import type { HookAgg, HookRunRow } from "@/api/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const HOOK_EVENT_COLORS = [
  "#2563eb",
  "#16a34a",
  "#ca8a04",
  "#dc2626",
  "#9333ea",
  "#0891b2",
  "#ea580c",
  "#db2777",
];

function sumInvocationsByEvent(aggregates: Record<string, HookAgg>): Map<string, number> {
  const m = new Map<string, number>();
  for (const a of Object.values(aggregates)) {
    m.set(a.event, (m.get(a.event) ?? 0) + a.invocations);
  }
  return m;
}

function conicByEvent(byEvent: Map<string, number>): string {
  const total = [...byEvent.values()].reduce((s, n) => s + n, 0);
  if (total <= 0) return "#e2e8f0";
  const sorted = [...byEvent.entries()].sort((a, b) => b[1] - a[1]);
  let acc = 0;
  const parts: string[] = [];
  sorted.forEach(([evt, count], i) => {
    const start = (acc / total) * 100;
    acc += count;
    const end = (acc / total) * 100;
    parts.push(`${HOOK_EVENT_COLORS[i % HOOK_EVENT_COLORS.length]} ${start}% ${end}%`);
  });
  return `conic-gradient(${parts.join(", ")})`;
}

export function HookUsageCharts() {
  const [data, setData] = useState<{ aggregates: Record<string, HookAgg>; runs: HookRunRow[] } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await fetchHookUsage();
    if (!result.ok) {
      setErr(result.error);
      return;
    }
    setErr(null);
    setData({ aggregates: result.aggregates, runs: result.runs });
  }, []);

  useEffect(() => {
    void load();
    const id = window.setInterval(() => void load(), 8000);
    return () => window.clearInterval(id);
  }, [load]);

  if (err) {
    return (
      <Card className="border-destructive/40 bg-destructive/5">
        <CardHeader className="pb-2">
          <CardTitle className="text-base text-destructive">无法加载 hook 统计</CardTitle>
          <CardDescription className="text-destructive/90">{err}</CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          若 API 已正常：再确认已启用 <code className="rounded bg-muted px-1 py-0.5">run-hook.mjs</code>，且仓库根目录存在{" "}
          <code className="rounded bg-muted px-1 py-0.5">.data/hook-usage.json</code>。
        </CardContent>
      </Card>
    );
  }

  if (!data) {
    return (
      <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
        <span className="size-4 animate-pulse rounded-full bg-primary/40" />
        加载 hook 统计…
      </div>
    );
  }

  const rows = Object.values(data.aggregates).sort((a, b) => b.invocations - a.invocations);
  const maxInv = Math.max(1, ...rows.map((r) => r.invocations));
  const byEvent = sumInvocationsByEvent(data.aggregates);
  const totalCalls = [...byEvent.values()].reduce((s, n) => s + n, 0);
  const sortedEvents = [...byEvent.entries()].sort((a, b) => b[1] - a[1]);
  const recent = [...data.runs].slice(-18).reverse();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="secondary" size="sm" onClick={() => void load()}>
          刷新统计
        </Button>
        <p className="text-xs text-muted-foreground">
          约每 8 秒自动刷新 · 数据来自 <code className="rounded bg-muted px-1 py-0.5">.data/hook-usage.json</code>
        </p>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed bg-muted/30 px-4 py-8 text-center text-sm text-muted-foreground">
          尚无 hook 调用记录。在 Cursor 里触发几次 Agent / 保存文件后即可在此查看。
        </p>
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,220px)_minmax(0,1fr)] lg:items-start">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">按 Cursor 事件</CardTitle>
                <CardDescription>调用次数占比</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col items-center">
                <div className="relative size-44">
                  <div
                    className="size-full rounded-full shadow-inner ring-1 ring-black/5"
                    style={{ background: conicByEvent(byEvent) }}
                  />
                  <div className="absolute inset-[26%] flex flex-col items-center justify-center rounded-full bg-card text-center shadow-sm ring-1 ring-black/5">
                    <span className="text-xl font-bold tabular-nums text-foreground">{totalCalls}</span>
                    <span className="text-[0.65rem] text-muted-foreground">次调用</span>
                  </div>
                </div>
                <div className="mt-4 flex max-w-full flex-wrap justify-center gap-x-3 gap-y-1.5 text-xs">
                  {sortedEvents.map(([evt, n], i) => (
                    <span key={evt} className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <span
                        className="size-2 shrink-0 rounded-sm"
                        style={{ background: HOOK_EVENT_COLORS[i % HOOK_EVENT_COLORS.length] }}
                      />
                      <span className="font-medium text-foreground">{evt}</span>({n})
                    </span>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">各 Hook 脚本</CardTitle>
                <CardDescription>条宽 = 相对调用量；绿 = 成功占比 / 红 = 失败占比</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {rows.map((a) => {
                  const inv = a.invocations;
                  const fail = Math.min(a.failures, inv);
                  const ok = Math.max(0, inv - fail);
                  const widthPct = (inv / maxInv) * 100;
                  const avgMs = inv ? Math.round(a.total_duration_ms / inv) : 0;
                  return (
                    <div key={`${a.event}-${a.script}`} className="space-y-1.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                        <span>
                          <span className="font-semibold text-foreground">{a.event}</span>{" "}
                          <code className="rounded bg-muted px-1 py-px text-[0.7rem]">{a.script}</code>
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          {inv} 次 · 失败 {fail} · 平均 {avgMs} ms
                        </span>
                      </div>
                      <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                        <div className="flex h-full rounded-full transition-[width]" style={{ width: `${widthPct}%` }}>
                          {fail > 0 ? (
                            <>
                              <div className="min-w-0 bg-gradient-to-b from-emerald-400 to-emerald-600" style={{ flex: ok || 1 }} />
                              <div className="min-w-0 bg-gradient-to-b from-red-400 to-red-600" style={{ flex: fail }} />
                            </>
                          ) : (
                            <div className="min-w-0 flex-1 bg-gradient-to-b from-emerald-400 to-emerald-600" />
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </div>

          {recent.length > 0 && (
            <>
              <Separator />
              <div>
                <h3 className="mb-3 text-sm font-semibold text-foreground">最近调用</h3>
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-24">时间 UTC</TableHead>
                      <TableHead>事件</TableHead>
                      <TableHead>脚本</TableHead>
                      <TableHead className="text-right">ms</TableHead>
                      <TableHead className="text-right">退出码</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recent.map((r, i) => (
                      <TableRow key={`${r.at}-${i}`}>
                        <TableCell className="font-mono text-xs" title={r.at}>
                          {r.at.slice(11, 19)}
                        </TableCell>
                        <TableCell className="text-xs">{r.event}</TableCell>
                        <TableCell className="font-mono text-xs">
                          <code>{r.script}</code>
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-xs">{r.duration_ms}</TableCell>
                        <TableCell className="text-right">
                          <Badge variant={r.exit_code === 0 ? "success" : "destructive"} className="tabular-nums">
                            {r.exit_code}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
