import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  fetchAudit,
  fetchRunDetail,
  fetchRunReport,
  startOrResumeRun,
} from "@/api/operations-client";
import type { AuditEvent, OperationRun, OperationStep } from "@/api/operations-types";
import { CandidateFeedbackPanel } from "@/components/operations/CandidateFeedbackPanel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatAsiaShanghai } from "@/lib/format-time";

export function RunDetailPage() {
  const { runId = "" } = useParams<{ runId: string }>();
  const [run, setRun] = useState<OperationRun | null>(null);
  const [steps, setSteps] = useState<OperationStep[]>([]);
  const [audit, setAudit] = useState<AuditEvent[]>([]);
  const [report, setReport] = useState<Awaited<ReturnType<typeof fetchRunReport>> | null>(null);
  const [feedbackId, setFeedbackId] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    if (!runId) return;
    setErr(null);
    try {
      const [d, a, r] = await Promise.all([
        fetchRunDetail(runId),
        fetchAudit({ runId, limit: 80 }),
        fetchRunReport(runId).catch(() => null),
      ]);
      setRun(d.run);
      setSteps(d.steps);
      setAudit(a.events);
      setReport(r);
      const top = r?.manifest?.top5CandidateIds?.[0];
      if (top) setFeedbackId((prev) => prev || top);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }, [runId]);

  useEffect(() => {
    void reload();
    const t = setInterval(() => void reload(), 8000);
    return () => clearInterval(t);
  }, [reload]);

  const top5 = useMemo(() => report?.manifest?.top5CandidateIds ?? [], [report]);

  async function onResume() {
    setBusy(true);
    try {
      await startOrResumeRun({ runId });
      await reload();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/operations/today" className="text-xs text-muted-foreground hover:underline">
            ← 今日运营
          </Link>
          <h1 className="mt-1 text-xl font-semibold tracking-tight">Run 详情</h1>
          <p className="mt-1 font-mono text-xs text-muted-foreground">{runId}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => void reload()}>
            刷新
          </Button>
          <Button size="sm" disabled={busy} onClick={() => void onResume()}>
            Resume
          </Button>
          {report?.htmlUrl && (
            <Button asChild size="sm" variant="secondary">
              <a href={report.htmlUrl} target="_blank" rel="noreferrer">
                打开报告 HTML
              </a>
            </Button>
          )}
        </div>
      </div>

      {err && <p className="text-sm text-destructive">{err}</p>}

      {run && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex flex-wrap items-center gap-2 text-base">
              {run.reportDate} <Badge>{run.status}</Badge>
            </CardTitle>
            <CardDescription>
              trigger={run.trigger} · mode={run.mode} · updated{" "}
              {formatAsiaShanghai(run.updatedAt)}
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm">
            {(run.warnings?.length ?? 0) > 0 && (
              <p className="text-amber-600">警告：{run.warnings!.join(", ")}</p>
            )}
            {report?.manifest?.integrity && !report.manifest.integrity.ok && (
              <p className="text-destructive">
                完整性问题：{report.manifest.integrity.issues?.join(", ")}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Steps</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {steps.map((s) => (
              <div key={s.stepId} className="rounded border border-border px-3 py-2 text-sm">
                <div className="flex gap-2">
                  <span className="font-medium">{s.name}</span>
                  <Badge variant="outline">{s.status}</Badge>
                </div>
                {s.outputSummary && (
                  <pre className="mt-1 max-h-24 overflow-auto text-[10px] text-muted-foreground">
                    {JSON.stringify(s.outputSummary, null, 0)}
                  </pre>
                )}
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">审计事件</CardTitle>
          </CardHeader>
          <CardContent className="max-h-96 space-y-1.5 overflow-y-auto">
            {audit.length === 0 && (
              <p className="text-sm text-muted-foreground">无审计（或仅全局反馈）</p>
            )}
            {audit.map((e) => (
              <div key={e.eventId} className="text-xs">
                <Badge variant="secondary" className="mr-1">
                  {e.type}
                </Badge>
                <span className="text-muted-foreground">{e.occurredAt}</span>
                {e.candidateId && <span className="ml-1 font-mono">{e.candidateId}</span>}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">候选反馈</CardTitle>
          <CardDescription>Top5 快捷选择；也可手输 candidateId</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {top5.map((id) => (
              <Button
                key={id}
                size="sm"
                variant={feedbackId === id ? "default" : "outline"}
                onClick={() => setFeedbackId(id)}
              >
                {id}
              </Button>
            ))}
          </div>
          <input
            className="w-full max-w-md rounded-md border border-border bg-background px-3 py-1.5 font-mono text-sm"
            value={feedbackId}
            onChange={(e) => setFeedbackId(e.target.value)}
            placeholder="candidateId"
          />
          {feedbackId && <CandidateFeedbackPanel candidateId={feedbackId} runId={runId} />}
        </CardContent>
      </Card>
    </div>
  );
}
