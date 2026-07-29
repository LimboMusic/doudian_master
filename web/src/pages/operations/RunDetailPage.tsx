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

const EXECUTION_ZH: Record<string, string> = {
  running: "执行中",
  completed: "已完成",
  failed: "失败",
  cancelled: "已取消",
};
const QUALITY_ZH: Record<string, string> = {
  complete: "完整",
  partial: "部分完成",
  degraded: "已降级",
};
const RECOMMENDATION_ZH: Record<string, string> = {
  eligible: "可正式推荐",
  warming_up: "历史积累中",
  blocked: "暂不具备推荐资格",
};
const INTENT_ZH: Record<string, string> = {
  daily_observe: "每日观察",
  repair_probe: "同日修复探测",
  new_formal_snapshot: "新建正式快照",
};
const RESOURCE_ZH: Record<string, string> = {
  available: "可用",
  degraded: "降级",
  unavailable: "不可用",
};
const BADGE_TONE: Record<string, "success" | "warning" | "destructive" | "secondary"> = {
  completed: "success",
  complete: "success",
  eligible: "success",
  failed: "destructive",
  cancelled: "destructive",
  degraded: "warning",
  partial: "warning",
  warming_up: "warning",
  blocked: "destructive",
  running: "secondary",
};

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
              {run.operationIntent && (
                <Badge variant="outline">{INTENT_ZH[run.operationIntent] ?? run.operationIntent}</Badge>
              )}
              {report?.manifest?.reportKind && (
                <Badge variant="secondary">
                  {report.manifest.reportKind === "formal_recommendation" ? "正式推荐报告" : "观察报告"}
                </Badge>
              )}
            </CardTitle>
            <CardDescription>
              trigger={run.trigger} · mode={run.mode} · updated{" "}
              {formatAsiaShanghai(run.updatedAt)}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {(run.warnings?.length ?? 0) > 0 && (
              <p className="text-amber-600">警告：{run.warnings!.join(", ")}</p>
            )}
            {report?.manifest?.integrity && !report.manifest.integrity.ok && (
              <p className="text-destructive">
                完整性问题：{report.manifest.integrity.issues?.join(", ")}
              </p>
            )}
            {run.triAxis && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-muted-foreground">三轴状态：</span>
                <Badge variant={BADGE_TONE[run.triAxis.executionStatus] ?? "secondary"}>
                  执行 · {EXECUTION_ZH[run.triAxis.executionStatus] ?? run.triAxis.executionStatus}
                </Badge>
                <Badge variant={BADGE_TONE[run.triAxis.qualityStatus] ?? "secondary"}>
                  质量 · {QUALITY_ZH[run.triAxis.qualityStatus] ?? run.triAxis.qualityStatus}
                </Badge>
                <Badge variant={BADGE_TONE[run.triAxis.recommendationStatus] ?? "secondary"}>
                  推荐 · {RECOMMENDATION_ZH[run.triAxis.recommendationStatus] ?? run.triAxis.recommendationStatus}
                </Badge>
              </div>
            )}
            {run.resourceMatrix && run.resourceMatrix.entries.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-muted-foreground">资源矩阵：</span>
                {run.resourceMatrix.entries.map((e) => (
                  <Badge key={e.id} variant={e.status === "available" ? "success" : "warning"}>
                    {e.id} · {RESOURCE_ZH[e.status] ?? e.status}
                  </Badge>
                ))}
              </div>
            )}
            {report?.manifest?.discoveryAuditSummary && (
              <p className="text-xs text-muted-foreground">
                发现漏斗：原始 {report.manifest.discoveryAuditSummary.rawCount} → Shortlist{" "}
                {report.manifest.discoveryAuditSummary.shortlistCount} → 深挖{" "}
                {report.manifest.discoveryAuditSummary.deepCount}
                {report.manifest.discoveryAuditSummary.sourceExhausted.length > 0 &&
                  ` · 已耗尽来源：${report.manifest.discoveryAuditSummary.sourceExhausted.join(", ")}`}
              </p>
            )}
            {run.nextRunPlan && run.nextRunPlan.items.length > 0 && (
              <div className="space-y-1.5 rounded-md border border-border p-3">
                <p className="font-medium">下一步建议（最多 3 项）</p>
                {run.nextRunPlan.items.slice(0, 3).map((item) => (
                  <div key={item.priority} className="text-xs">
                    <span className="font-medium">
                      {item.priority}. {item.goalZh}
                    </span>
                    <p className="text-muted-foreground">
                      建议：{INTENT_ZH[item.suggestedIntent] ?? item.suggestedIntent} ·{" "}
                      {item.expectedEvidenceZh}
                    </p>
                  </div>
                ))}
              </div>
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
