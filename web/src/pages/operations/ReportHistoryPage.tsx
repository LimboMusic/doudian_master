import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { fetchOperationRuns, fetchPointers, fetchRunReport } from "@/api/operations-client";
import type { ReportPointers, WorkflowIndexEntry } from "@/api/operations-types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatAsiaShanghai } from "@/lib/format-time";

const STATUS_FILTERS = ["", "completed", "partial", "failed", "cancelled"] as const;

export function ReportHistoryPage() {
  const [runs, setRuns] = useState<WorkflowIndexEntry[]>([]);
  const [pointers, setPointers] = useState<ReportPointers | null>(null);
  const [status, setStatus] = useState<string>("");
  const [htmlByRun, setHtmlByRun] = useState<Record<string, string | null>>({});
  const [err, setErr] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setErr(null);
    try {
      const [r, p] = await Promise.all([
        fetchOperationRuns(status ? { status } : {}),
        fetchPointers(),
      ]);
      setRuns(r.runs.slice(0, 50));
      setPointers(p);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }, [status]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const next: Record<string, string | null> = {};
      await Promise.all(
        runs.slice(0, 20).map(async (r) => {
          try {
            const rep = await fetchRunReport(r.runId);
            next[r.runId] = rep.htmlUrl;
          } catch {
            next[r.runId] = null;
          }
        }),
      );
      if (!cancelled) setHtmlByRun((prev) => ({ ...prev, ...next }));
    })();
    return () => {
      cancelled = true;
    };
  }, [runs]);

  const formalIds = useMemo(
    () => new Set(Object.values(pointers?.formalByDate ?? {})),
    [pointers],
  );

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">报告历史</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            历史项只读。可区分 complete / partial / failed / cancelled。
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void reload()}>
          刷新
        </Button>
      </div>

      {err && <p className="text-sm text-destructive">{err}</p>}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">指针</CardTitle>
          <CardDescription>
            latest={pointers?.latestRunId?.slice(0, 8) ?? "—"} · complete=
            {pointers?.latestCompleteRunId?.slice(0, 8) ?? "—"}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map((s) => (
            <Button
              key={s || "all"}
              size="sm"
              variant={status === s ? "default" : "outline"}
              onClick={() => setStatus(s)}
            >
              {s || "全部"}
            </Button>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>日期</TableHead>
                <TableHead>状态</TableHead>
                <TableHead>正式</TableHead>
                <TableHead>runId</TableHead>
                <TableHead>报告</TableHead>
                <TableHead>更新</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {runs.map((r) => (
                <TableRow key={r.runId}>
                  <TableCell className="font-mono text-xs">{r.reportDate}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{r.status}</Badge>
                  </TableCell>
                  <TableCell>
                    {r.formalReportSelected || formalIds.has(r.runId) ? "是" : "否"}
                  </TableCell>
                  <TableCell>
                    <Link
                      className="font-mono text-xs text-primary hover:underline"
                      to={`/operations/runs/${r.runId}`}
                    >
                      {r.runId.slice(0, 10)}…
                    </Link>
                  </TableCell>
                  <TableCell>
                    {htmlByRun[r.runId] ? (
                      <a
                        className="text-xs text-primary hover:underline"
                        href={htmlByRun[r.runId]!}
                        target="_blank"
                        rel="noreferrer"
                      >
                        HTML
                      </a>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatAsiaShanghai(r.updatedAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {runs.length === 0 && (
            <p className="py-4 text-sm text-muted-foreground">无历史 Run</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
