import { useCallback, useEffect, useState } from "react";
import type { FeedbackAction, HumanReviewEvent } from "@/api/operations-types";
import { fetchCandidateFeedback, submitFeedback } from "@/api/operations-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const ACTIONS: { action: FeedbackAction; label: string }[] = [
  { action: "follow", label: "跟进" },
  { action: "keep_watching", label: "继续观察" },
  { action: "exclude", label: "排除" },
  { action: "insufficient_evidence", label: "证据不足" },
];

export function CandidateFeedbackPanel(props: {
  candidateId: string;
  runId?: string;
}) {
  const { candidateId, runId } = props;
  const [note, setNote] = useState("");
  const [events, setEvents] = useState<HumanReviewEvent[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const r = await fetchCandidateFeedback(candidateId);
      setEvents(r.events);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }, [candidateId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function onAction(action: FeedbackAction) {
    setBusy(true);
    setErr(null);
    setOkMsg(null);
    try {
      await submitFeedback({ candidateId, action, note: note || undefined, runId });
      setOkMsg(`已记录「${ACTIONS.find((a) => a.action === action)?.label}」`);
      setNote("");
      await reload();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">人工反馈 · {candidateId}</CardTitle>
        <CardDescription>
          反馈只调整次日深挖优先级，不能绕过品牌/成本/利润等硬门槛。跟进最多占 2/5
          名额；证据不足优先补采最多 3 天。
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <textarea
          className="min-h-[64px] w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
          placeholder="备注（可选）"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          disabled={busy}
        />
        <div className="flex flex-wrap gap-2">
          {ACTIONS.map(({ action, label }) => (
            <Button
              key={action}
              size="sm"
              variant={action === "exclude" ? "destructive" : "secondary"}
              disabled={busy}
              onClick={() => void onAction(action)}
            >
              {label}
            </Button>
          ))}
        </div>
        {err && <p className="text-sm text-destructive">{err}</p>}
        {okMsg && <p className="text-sm text-emerald-600">{okMsg}</p>}
        <div className="space-y-1.5 border-t border-border pt-3">
          <div className="text-xs font-medium text-muted-foreground">历史（只读）</div>
          {events.length === 0 && (
            <p className="text-xs text-muted-foreground">暂无反馈记录</p>
          )}
          {events.map((e) => (
            <div key={e.eventId} className="flex flex-wrap items-center gap-2 text-xs">
              <Badge variant="outline">{e.action}</Badge>
              <span className="font-mono text-muted-foreground">{e.occurredAt}</span>
              {e.note && <span>{e.note}</span>}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
