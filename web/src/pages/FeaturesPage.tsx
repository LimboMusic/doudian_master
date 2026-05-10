import { useCallback, useEffect, useRef, useState } from "react";

import { fetchFeatures, fetchSession, postRunJob, postSaveSessionConfirm, postSaveSessionJob } from "@/api/client";
import type { FeatureRow } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export function FeaturesPage() {
  const [features, setFeatures] = useState<FeatureRow[]>([]);
  const [headed, setHeaded] = useState(true);
  const [logText, setLogText] = useState("");
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [saveJobId, setSaveJobId] = useState<string | null>(null);
  const esRef = useRef<EventSource | null>(null);

  const refreshSession = useCallback(async () => {
    await fetchSession();
  }, []);

  useEffect(() => {
    void fetchFeatures().then(setFeatures);
  }, []);

  const attachLogStream = useCallback(
    (jobId: string) => {
      esRef.current?.close();
      setLogText("");
      const es = new EventSource(`/api/jobs/${jobId}/logs`);
      esRef.current = es;
      es.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as { type?: string; text?: string; exitCode?: number | null };
          if (msg.type === "log" && msg.text) setLogText((t) => t + msg.text);
          if (msg.type === "end") {
            setLogText((t) => t + `\n--- 结束 exitCode=${msg.exitCode ?? "?"} ---\n`);
            es.close();
            void refreshSession();
          }
        } catch {
          /* ignore */
        }
      };
      es.onerror = () => {
        es.close();
      };
    },
    [refreshSession],
  );

  async function runFeature(id: string) {
    setActiveJobId(null);
    const j = await postRunJob(id, headed);
    if ("error" in j) {
      setLogText(`错误: ${j.error}`);
      return;
    }
    setActiveJobId(j.jobId);
    attachLogStream(j.jobId);
  }

  async function startSaveSession() {
    setSaveJobId(null);
    const j = await postSaveSessionJob();
    if ("error" in j) {
      setLogText(`错误: ${j.error}`);
      return;
    }
    setSaveJobId(j.jobId);
    attachLogStream(j.jobId);
  }

  async function confirmSaveSession() {
    if (!saveJobId) return;
    const r = await postSaveSessionConfirm(saveJobId);
    if (!r.ok) setLogText((t) => t + `\n确认保存失败: ${r.error ?? "unknown"}\n`);
    void refreshSession();
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Features</h1>
        <p className="mt-1 text-sm text-muted-foreground">通过 API 子进程执行 CLI Playwright 功能；日志经 SSE 推送</p>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>已注册功能</CardTitle>
            <CardDescription>对应 <code className="text-xs">src/features/index.ts</code></CardDescription>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
            <input
              type="checkbox"
              checked={headed}
              onChange={(e) => setHeaded(e.target.checked)}
              className="size-4 rounded border-input accent-primary"
            />
            Playwright headed（显示浏览器）
          </label>
        </CardHeader>
        <CardContent className="space-y-4">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-[28%]">id</TableHead>
                <TableHead>名称</TableHead>
                <TableHead className="w-32 text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {features.map((f) => (
                <TableRow key={f.id}>
                  <TableCell className="font-mono text-xs">{f.id}</TableCell>
                  <TableCell className="text-sm">{f.displayName}</TableCell>
                  <TableCell className="text-right">
                    <Button type="button" size="sm" onClick={() => void runFeature(f.id)}>
                      运行
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <Separator />

          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={() => void startSaveSession()}>
              开始保存登录态（headed）
            </Button>
            <Button type="button" variant="outline" disabled={!saveJobId} onClick={() => void confirmSaveSession()}>
              确认写入 storage（Enter）
            </Button>
          </div>

          {(activeJobId || saveJobId) && (
            <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
              {activeJobId && (
                <span>
                  运行任务 <code className="rounded bg-muted px-1 py-0.5">{activeJobId}</code>
                </span>
              )}
              {saveJobId && (
                <span>
                  保存登录态 <code className="rounded bg-muted px-1 py-0.5">{saveJobId}</code>
                </span>
              )}
            </div>
          )}

          <div>
            <h3 className="mb-2 text-sm font-semibold text-foreground">日志（SSE）</h3>
            <ScrollArea className="h-[min(360px,50vh)] rounded-lg border bg-slate-950">
              <pre className="break-words p-3 font-mono text-[0.72rem] leading-relaxed whitespace-pre-wrap text-slate-100">
                {logText || "尚无输出"}
              </pre>
            </ScrollArea>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
