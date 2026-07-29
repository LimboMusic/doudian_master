import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ackAlert,
  fetchAlerts,
  fetchOperationRuns,
  fetchPointers,
} from "@/api/operations-client";
import type { AlertRecord, ReportPointers, WorkflowIndexEntry } from "@/api/operations-types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatAsiaShanghai } from "@/lib/format-time";

function statusBadge(status: string) {
  const variant =
    status === "completed"
      ? "default"
      : status === "partial" || status === "failed"
        ? "destructive"
        : "secondary";
  return <Badge variant={variant}>{status}</Badge>;
}

export function TodayOpsPage() {
  const [runs, setRuns] = useState<WorkflowIndexEntry[]>([]);
  const [reportDate, setReportDate] = useState<string | null>(null);
  const [pointers, setPointers] = useState<ReportPointers | null>(null);
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const [r, p, a] = await Promise.all([
        fetchOperationRuns({ today: true }),
        fetchPointers(),
        fetchAlerts({ archived: false }).catch(() => ({ alerts: [] as AlertRecord[] })),
      ]);
      setRuns(r.runs);
      setReportDate(r.reportDate);
      setPointers(p);
      setAlerts(a.alerts ?? []);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const degraded = alerts.filter((a) => a.type === "maintenance_degraded");

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">今日运营</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            reportDate（Asia/Shanghai）：{" "}
            <span className="font-mono text-foreground">{reportDate ?? "—"}</span>
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => void reload()} disabled={loading}>
            刷新
          </Button>
          <Button asChild size="sm">
            <Link to="/operations/competitor-monitor">同行监控工作流</Link>
          </Button>
        </div>
      </div>

      {err && <p className="text-sm text-destructive">{err}</p>}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">最新运行 vs 最新完整报告</CardTitle>
            <CardDescription>partial/failed 不会覆盖历史完整报告指针</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">今日最新运行（观察）</span>
              {pointers?.latestRunId ? (
                <Link
                  className="font-mono text-primary underline-offset-2 hover:underline"
                  to={`/operations/runs/${pointers.latestRunId}`}
                >
                  {pointers.latestRunId.slice(0, 8)}…
                </Link>
              ) : (
                <span>—</span>
              )}
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">最新完整报告（正式推荐）</span>
              {pointers?.latestCompleteRunId ? (
                <Link
                  className="font-mono text-primary underline-offset-2 hover:underline"
                  to={`/operations/runs/${pointers.latestCompleteRunId}`}
                >
                  {pointers.latestCompleteRunId.slice(0, 8)}…
                </Link>
              ) : (
                <span>—</span>
              )}
            </div>
            {pointers?.latestRunId &&
              pointers.latestCompleteRunId &&
              pointers.latestRunId !== pointers.latestCompleteRunId && (
                <p className="text-xs text-amber-600">
                  最新运行与完整报告不同（可能为 partial/failed 补跑）。
                </p>
              )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">告警摘要</CardTitle>
            <CardDescription>含 maintenance_degraded；确认已读不改变事实状态</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {degraded.length === 0 && alerts.length === 0 && (
              <p className="text-sm text-muted-foreground">今日无活跃告警</p>
            )}
            {degraded.map((a) => (
              <div key={a.alertId} className="flex flex-wrap items-center gap-2 text-sm">
                <Badge variant="destructive">maintenance_degraded</Badge>
                <span className="font-mono text-xs">{a.alertId.slice(0, 8)}</span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    void ackAlert({ alertId: a.alertId, note: "acked from today ops" }).then(reload)
                  }
                >
                  确认已读
                </Button>
              </div>
            ))}
            {alerts
              .filter((a) => a.type !== "maintenance_degraded")
              .slice(0, 5)
              .map((a) => (
                <div key={a.alertId} className="text-xs text-muted-foreground">
                  {a.type} · {a.occurredAt}
                </div>
              ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">今日运行列表</CardTitle>
          <CardDescription>候选数量与报告状态见 Run 详情</CardDescription>
        </CardHeader>
        <CardContent>
          {loading && <p className="text-sm text-muted-foreground">加载中…</p>}
          {!loading && runs.length === 0 && (
            <p className="text-sm text-muted-foreground">今日尚无 Run</p>
          )}
          {runs.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>runId</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>正式报告</TableHead>
                  <TableHead>更新时间</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {runs.map((r) => (
                  <TableRow key={r.runId}>
                    <TableCell>
                      <Link
                        className="font-mono text-xs text-primary underline-offset-2 hover:underline"
                        to={`/operations/runs/${r.runId}`}
                      >
                        {r.runId}
                      </Link>
                    </TableCell>
                    <TableCell>{statusBadge(r.status)}</TableCell>
                    <TableCell>{r.formalReportSelected ? "是" : "否"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatAsiaShanghai(r.updatedAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
