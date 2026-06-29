import {
  EDIT_DRAFT_GOODS_STEPS,
  type EditDraftGoodsProcessItemMeta,
  type EditDraftGoodsStepPayload,
} from "@repo/src/features/edit-draft-goods/ui-pipeline";

import type { EditDraftGoodsProgressFold } from "@/lib/parse-job-steps";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";

type NodeVisual = "pending" | "active" | "done" | "skipped" | "warn" | "error";

function phaseToVisual(phase: EditDraftGoodsStepPayload["phase"] | undefined): NodeVisual {
  switch (phase) {
    case "start":
    case "active":
      return "active";
    case "done":
      return "done";
    case "skipped":
      return "skipped";
    case "warn":
      return "warn";
    case "error":
      return "error";
    default:
      return "pending";
  }
}

function badgeVariant(v: NodeVisual): "default" | "secondary" | "destructive" | "outline" | "success" | "warning" {
  switch (v) {
    case "done": return "success";
    case "skipped": return "secondary";
    case "warn": return "warning";
    case "error": return "destructive";
    case "active": return "default";
    default: return "outline";
  }
}

function badgeLabel(v: NodeVisual): string {
  switch (v) {
    case "pending": return "待定";
    case "active": return "进行中";
    case "done": return "完成";
    case "skipped": return "跳过";
    case "warn": return "注意";
    case "error": return "失败";
    default: return "—";
  }
}

function itemResultBadge(result: EditDraftGoodsProcessItemMeta["result"]) {
  switch (result) {
    case "success":
      return { variant: "success" as const, label: "成功" };
    case "retry":
      return { variant: "warning" as const, label: "将重试" };
    case "failed":
      return { variant: "destructive" as const, label: "已失败" };
  }
}

type Props = {
  fold: EditDraftGoodsProgressFold;
  subtitle?: string;
};

export function EditDraftGoodsProgress({ fold, subtitle }: Props) {
  const stepKeys = Object.keys(fold).filter((k) => k !== "batchSnapshot" && k !== "batchItems");
  const hasStructured = stepKeys.length > 0 || fold.batchSnapshot != null || (fold.batchItems?.length ?? 0) > 0;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">流程进度（草稿编辑）</CardTitle>
        <CardDescription>
          {subtitle ?? "节点来自运行日志中的结构化标记；旧记录可能无节点，请以原始日志为准。"}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!hasStructured ? (
          <p className="text-sm text-muted-foreground">
            暂无结构化进度事件。运行功能后，此处将显示各步骤状态与关键参数。
          </p>
        ) : null}

        {fold.batchSnapshot ? (
          <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-muted/30 p-3 sm:grid-cols-4">
            <SnapshotCell label="已完成" value={fold.batchSnapshot.doneCount} />
            <SnapshotCell label="待重试" value={fold.batchSnapshot.retryingCount} />
            <SnapshotCell label="已失败" value={fold.batchSnapshot.failedCount} />
            <SnapshotCell label="本次待处理" value={fold.batchSnapshot.pendingCount} highlight />
          </div>
        ) : null}

        {fold.batchItems && fold.batchItems.length > 0 ? (
          <div className="space-y-2">
            <p className="text-sm font-medium text-foreground">批量处理结果</p>
            <ScrollArea className="max-h-48 rounded-md border border-border">
              <ul className="divide-y divide-border">
                {fold.batchItems.map((item) => {
                  const { variant, label } = itemResultBadge(item.result);
                  return (
                    <li key={`${item.productId}-${item.current}`} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                      <span className="font-mono text-xs text-muted-foreground tabular-nums">
                        {item.current}/{item.total}
                      </span>
                      <span className="min-w-0 truncate font-mono text-foreground">{item.productId}</span>
                      <Badge variant={variant} className="tabular-nums">
                        {label}
                      </Badge>
                      {item.result === "retry" && item.retryCount != null ? (
                        <span className="text-xs text-muted-foreground">
                          失败 {item.retryCount} 次，将重试
                        </span>
                      ) : null}
                      {item.result === "failed" && item.retryCount != null ? (
                        <span className="text-xs text-destructive">
                          已达上限 ({item.retryCount} 次)
                        </span>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </ScrollArea>
          </div>
        ) : null}

        <ol className="relative space-y-0 border-l border-border pl-5">
          {EDIT_DRAFT_GOODS_STEPS.map((step, i) => {
            const ev = fold[step.id];
            const visual = phaseToVisual(ev?.phase);
            const isLast = i === EDIT_DRAFT_GOODS_STEPS.length - 1;

            return (
              <li key={step.id} className={isLast ? "pb-0" : "pb-6"}>
                <span
                  className={
                    "absolute -left-[5px] mt-1.5 size-2.5 rounded-full border border-background " +
                    (visual === "pending"
                      ? "bg-muted"
                      : visual === "active"
                        ? "animate-pulse bg-primary"
                        : visual === "done"
                          ? "bg-emerald-500"
                          : visual === "skipped"
                            ? "bg-slate-400"
                            : visual === "warn"
                              ? "bg-amber-500"
                              : "bg-destructive")
                  }
                  aria-hidden
                />
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-foreground">{step.title}</span>
                      <Badge variant={badgeVariant(visual)} className="tabular-nums">
                        {badgeLabel(visual)}
                      </Badge>
                      {ev?.phase ? (
                        <span className="font-mono text-[0.65rem] text-muted-foreground">{ev.phase}</span>
                      ) : null}
                    </div>
                    <p className="text-sm text-muted-foreground">{step.description}</p>
                    {ev?.detail ? (
                      <p className="text-sm text-foreground/90">{ev.detail}</p>
                    ) : null}
                    {ev?.meta && Object.keys(ev.meta).length > 0 ? (
                      <pre className="mt-1 max-h-36 overflow-auto rounded-md bg-muted/50 p-2 font-mono text-[0.65rem] leading-snug text-muted-foreground">
                        {JSON.stringify(ev.meta, null, 2)}
                      </pre>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}

function SnapshotCell({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className="text-center">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`text-lg font-semibold tabular-nums ${highlight ? "text-primary" : "text-foreground"}`}>
        {value}
      </p>
    </div>
  );
}
