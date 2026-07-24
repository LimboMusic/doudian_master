import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { fetchOperationRuns, fetchRunDetail, startOrResumeRun } from "@/api/operations-client";
import type { OperationStep, WorkflowIndexEntry } from "@/api/operations-types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatAsiaShanghai } from "@/lib/format-time";

export function CompetitorMonitorWorkflowPage() {
  const nav = useNavigate();
  const [runs, setRuns] = useState<WorkflowIndexEntry[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [steps, setSteps] = useState<OperationStep[]>([]);
  const [fixtureId, setFixtureId] = useState("normal");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const r = await fetchOperationRuns({});
      setRuns(r.runs.slice(0, 30));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    if (!selectedId) {
      setSteps([]);
      return;
    }
    void fetchRunDetail(selectedId)
      .then((d) => setSteps(d.steps))
      .catch((e) => setErr(e instanceof Error ? e.message : String(e)));
  }, [selectedId]);

  async function start(force: boolean) {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const result = await startOrResumeRun({
        force,
        fixtureId: fixtureId.trim() || undefined,
      });
      setMsg(
        `${result.reused ? "复用" : "创建"} Run ${result.runId} · ${result.status}`,
      );
      await reload();
      setSelectedId(result.runId);
      nav(`/operations/runs/${result.runId}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function resumeSelected() {
    if (!selectedId) return;
    setBusy(true);
    setErr(null);
    try {
      const result = await startOrResumeRun({ runId: selectedId });
      setMsg(`Resume ${result.runId} · ${result.status}`);
      const d = await fetchRunDetail(result.runId);
      setSteps(d.steps);
      await reload();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">同行监控工作流</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          统一入口 competitor-monitor-daily · observe 只读。Asia/Shanghai 17:00
          后禁止启动新 Step（fixture / COMPETITOR_MONITOR_IGNORE_CUTOFF 可绕过测试）。
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">启动 / 续跑</CardTitle>
          <CardDescription>同日默认幂等；force 创建新 Run 不覆盖旧 Run</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <label className="text-sm">
            <span className="mb-1 block text-muted-foreground">fixtureId（离线）</span>
            <input
              className="rounded-md border border-border bg-background px-3 py-1.5 text-sm font-mono"
              value={fixtureId}
              onChange={(e) => setFixtureId(e.target.value)}
              placeholder="normal / agent-fail / …"
            />
          </label>
          <Button disabled={busy} onClick={() => void start(false)}>
            启动今日
          </Button>
          <Button disabled={busy} variant="secondary" onClick={() => void start(true)}>
            Force 新 Run
          </Button>
          <Button
            disabled={busy || !selectedId}
            variant="outline"
            onClick={() => void resumeSelected()}
          >
            Resume 选中
          </Button>
          {msg && <p className="w-full text-sm text-emerald-600">{msg}</p>}
          {err && <p className="w-full text-sm text-destructive">{err}</p>}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">最近 Run</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>日期</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>runId</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {runs.map((r) => (
                  <TableRow
                    key={r.runId}
                    className={selectedId === r.runId ? "bg-muted/50" : "cursor-pointer"}
                    onClick={() => setSelectedId(r.runId)}
                  >
                    <TableCell className="font-mono text-xs">{r.reportDate}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{r.status}</Badge>
                    </TableCell>
                    <TableCell>
                      <Link
                        className="font-mono text-xs text-primary hover:underline"
                        to={`/operations/runs/${r.runId}`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {r.runId.slice(0, 12)}…
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Step 时间线</CardTitle>
            <CardDescription>
              {selectedId ? `Run ${selectedId.slice(0, 8)}…` : "选择左侧 Run"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {steps.length === 0 && (
              <p className="text-sm text-muted-foreground">无 Step 或未选择</p>
            )}
            {steps.map((s) => (
              <div
                key={s.stepId}
                className="rounded-md border border-border px-3 py-2 text-sm"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{s.name}</span>
                  <Badge variant="secondary">{s.status}</Badge>
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {s.startedAt ? formatAsiaShanghai(s.startedAt) : "—"}
                  {s.endedAt ? ` → ${formatAsiaShanghai(s.endedAt)}` : ""}
                </div>
                {s.error?.message && (
                  <p className="mt-1 text-xs text-destructive">{s.error.message}</p>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
