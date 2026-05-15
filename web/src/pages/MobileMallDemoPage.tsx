import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Copy, History, Smartphone, Trash2 } from "lucide-react";

import { postMobileMallDemoJob, postMobileMallDemoStop } from "@/api/client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  appendMobileMallDemoHistory,
  clearMobileMallDemoHistory,
  loadMobileMallDemoHistory,
  MOBILE_MALL_DEMO_HISTORY_MAX,
  removeMobileMallDemoHistoryItem,
  updateMobileMallDemoHistoryEnd,
  type MobileMallDemoHistoryItem,
} from "@/lib/mobile-mall-demo-history";
import {
  subscribeMobileJobStream,
  type MobileProductRow,
  type MobileSsePayload,
  type MobileStepRow,
} from "@/lib/mobile-job-stream";
import { cn } from "@/lib/utils";

/** 与后端 `MOBILE_MALL_DEMO_STEP_DEFS` 顺序一致 */
const STEP_ORDER: { id: string; label: string }[] = [
  { id: "connect", label: "连接 Appium / 创建会话" },
  { id: "activate_app", label: "启动或切到抖音 App" },
  { id: "mall_tab", label: "点击底部「商城」" },
  { id: "open_search", label: "打开搜索入口" },
  { id: "input_query", label: "输入搜索词" },
  { id: "submit_search", label: "提交搜索" },
  { id: "wait_results", label: "等待结果列表" },
  { id: "search_product_tab", label: "搜索结果页点击「商品」Tab" },
  { id: "parse_products", label: "解析当前屏商品信息" },
  { id: "random_click", label: "点击第一个商品卡并滑动列表" },
  { id: "parse_after_click", label: "点击后再次抓取页面信息" },
];

/** 按行首标签拆分 SSE 文本；无前缀的续行归入最近一次出现的频道 */
function splitMobileLogChannels(raw: string): {
  mobile: string;
  appium: string;
  logcat: string;
} {
  const mobile: string[] = [];
  const appium: string[] = [];
  const logcat: string[] = [];
  let last: "mobile" | "appium" | "logcat" = "mobile";
  const lines = raw.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const isLast = i === lines.length - 1;
    const segment = isLast ? line : `${line}\n`;
    if (line.startsWith("[appium]")) {
      last = "appium";
      appium.push(segment);
    } else if (line.startsWith("[logcat]")) {
      last = "logcat";
      logcat.push(segment);
    } else if (line.startsWith("[mobile]")) {
      last = "mobile";
      mobile.push(segment);
    } else if (last === "appium") {
      appium.push(segment);
    } else if (last === "logcat") {
      logcat.push(segment);
    } else {
      mobile.push(segment);
    }
  }
  return {
    mobile: mobile.join(""),
    appium: appium.join(""),
    logcat: logcat.join(""),
  };
}

function formatHistoryTime(ts: number): string {
  try {
    return new Date(ts).toLocaleString();
  } catch {
    return String(ts);
  }
}

function historyOutcomeLabel(row: MobileMallDemoHistoryItem): string {
  if (row.endedAt == null && row.endOk == null) return "进行中或未结束";
  if (row.endOk === true) return "已完成";
  return "失败或取消";
}

function stepClass(status: MobileStepRow["status"]): string {
  return cn(
    "rounded-md border px-2 py-1.5 text-xs",
    status === "pending" && "border-muted bg-muted/40 text-muted-foreground",
    status === "running" && "border-primary bg-primary/10 text-foreground",
    status === "done" && "border-green-600/40 bg-green-600/10 text-foreground",
    status === "error" &&
      "border-destructive bg-destructive/10 text-destructive",
  );
}

export function MobileMallDemoPage() {
  const [searchQuery, setSearchQuery] = useState("玩偶");
  const [jobId, setJobId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [logText, setLogText] = useState("");
  const [frameSrc, setFrameSrc] = useState<string | null>(null);
  const [steps, setSteps] = useState<Record<string, MobileStepRow>>({});
  const [products, setProducts] = useState<MobileProductRow[]>([]);
  const [lastError, setLastError] = useState<Extract<
    MobileSsePayload,
    { type: "error" }
  > | null>(null);
  const [ended, setEnded] = useState(false);
  const [endOk, setEndOk] = useState<boolean | null>(null);
  const [startErr, setStartErr] = useState<string | null>(null);
  const [historyList, setHistoryList] = useState<MobileMallDemoHistoryItem[]>(
    [],
  );
  const [mainTab, setMainTab] = useState("console");
  const unsubRef = useRef<(() => void) | null>(null);

  const orderedSteps = useMemo(() => {
    return STEP_ORDER.map((s) => {
      const row = steps[s.id];
      return row ?? { id: s.id, label: s.label, status: "pending" as const };
    });
  }, [steps]);

  /** 与文档「失败诊断与产物」一致；优先用 SSE 返回路径，否则按 jobId + stepId 推导 */
  const failureArtifacts = useMemo((): {
    dir: string | null;
    png: string | null;
    xml: string | null;
    listXml: string | null;
  } | null => {
    if (!lastError) return null;
    const sid = lastError.stepId;
    const baseFromJob = jobId ? `.data/mobile-job-artifacts/${jobId}` : null;
    const dir = baseFromJob ? `${baseFromJob}/` : null;
    if (baseFromJob && sid) {
      return {
        dir,
        png: lastError.screenshotRelPath ?? `${baseFromJob}/error-${sid}.png`,
        xml: lastError.pageSourceRelPath ?? `${baseFromJob}/error-${sid}.xml`,
        listXml:
          lastError.listRegionRelPath ??
          `${baseFromJob}/error-${sid}-list-region.xml`,
      };
    }
    return {
      dir,
      png: lastError.screenshotRelPath ?? null,
      xml: lastError.pageSourceRelPath ?? null,
      listXml: lastError.listRegionRelPath ?? null,
    };
  }, [lastError, jobId]);

  const { mobile: mobileLog, appium: appiumLog, logcat: logcatLog } =
    useMemo(() => splitMobileLogChannels(logText), [logText]);

  useEffect(() => () => unsubRef.current?.(), []);

  useEffect(() => {
    setHistoryList(loadMobileMallDemoHistory());
  }, []);

  const attachStream = useCallback((id: string) => {
    unsubRef.current?.();
    setLogText("");
    setFrameSrc(null);
    setLastError(null);
    setEnded(false);
    setEndOk(null);
    setProducts([]);
    setSteps({});

    unsubRef.current = subscribeMobileJobStream(id, {
      onPayload: (p: MobileSsePayload) => {
        if (p.type === "log") setLogText((x) => x + p.text);
        if (p.type === "frame")
          setFrameSrc(`data:image/png;base64,${p.pngBase64}`);
        if (p.type === "step") setSteps(p.steps);
        if (p.type === "products") setProducts(p.items);
        if (p.type === "error") setLastError(p);
        if (p.type === "end") {
          setEnded(true);
          setEndOk(p.ok);
          setHistoryList(
            updateMobileMallDemoHistoryEnd(id, {
              endedAt: Date.now(),
              endOk: p.ok,
            }),
          );
        }
      },
    });
  }, []);

  async function handleStart() {
    setStartErr(null);
    setBusy(true);
    try {
      const r = await postMobileMallDemoJob(searchQuery.trim() || "玩偶");
      if ("error" in r) {
        setStartErr(
          r.runningJobId ? `${r.error}（${r.runningJobId}）` : r.error,
        );
        return;
      }
      const q = searchQuery.trim() || "玩偶";
      setJobId(r.jobId);
      setHistoryList(
        appendMobileMallDemoHistory({
          jobId: r.jobId,
          searchQuery: q,
          startedAt: Date.now(),
        }),
      );
      attachStream(r.jobId);
    } finally {
      setBusy(false);
    }
  }

  async function handleStop() {
    if (!jobId || ended) return;
    const r = await postMobileMallDemoStop(jobId);
    if (!r.ok && r.error) {
      setLogText((x) => `${x}[mobile] 停止请求失败：${r.error}\n`);
      return;
    }
    setLogText(
      (x) => `${x}[mobile] 已发送停止请求；当前步骤会在 1～2 次检查内结束…\n`,
    );
  }

  function handleRestoreHistory(row: MobileMallDemoHistoryItem) {
    setStartErr(null);
    setMainTab("console");
    setSearchQuery(row.searchQuery);
    setJobId(row.jobId);
    attachStream(row.jobId);
  }

  function handleRemoveHistoryRow(jobIdToRemove: string) {
    setHistoryList(removeMobileMallDemoHistoryItem(jobIdToRemove));
  }

  function handleClearHistory() {
    if (
      !window.confirm(
        "清空全部任务历史？此操作不可撤销（不影响服务端产物文件）。",
      )
    ) {
      return;
    }
    setHistoryList(clearMobileMallDemoHistory());
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-foreground">
            <Smartphone className="size-6 shrink-0" aria-hidden />
            手机 · 抖音商城演示
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            需本机已启动 Appium 2（UiAutomator2）并连接 Android
            真机。页面通过轮询截屏展示「准实时」画面，并显示流程步骤、日志、商品解析与报错截图。
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            搜索词
            <input
              className="h-9 w-40 rounded-md border border-input bg-background px-2 text-sm text-foreground"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              disabled={busy}
            />
          </label>
          <Button
            type="button"
            onClick={() => void handleStart()}
            disabled={busy}
          >
            开始任务
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => void handleStop()}
            disabled={!jobId || ended}
          >
            请求停止
          </Button>
        </div>
      </div>

      {startErr ? (
        <p className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {startErr}
        </p>
      ) : null}

      <Tabs
        value={mainTab}
        onValueChange={setMainTab}
        className="w-full"
      >
        <TabsList className="flex w-full flex-wrap justify-start gap-1">
          <TabsTrigger value="console">控制台</TabsTrigger>
          <TabsTrigger value="history">历史记录</TabsTrigger>
        </TabsList>

        <TabsContent value="console" className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">流程提示</CardTitle>
            <CardDescription>
              步骤状态由服务端推送（pending / running / done / error）
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {orderedSteps.map((s) => (
              <div key={s.id} className={stepClass(s.status)}>
                <span className="font-mono text-[0.65rem] text-muted-foreground">
                  {s.id}
                </span>
                <div className="font-medium">{s.label}</div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">手机屏幕（截屏流）</CardTitle>
            <CardDescription>
              间隔由环境变量 MOBILE_SCREEN_MS 控制（默认约 3s）
            </CardDescription>
          </CardHeader>
          <CardContent className="flex min-h-[280px] items-center justify-center rounded-md border border-dashed border-muted-foreground/30 bg-muted/30 p-2">
            {frameSrc ? (
              <img
                src={frameSrc}
                className="max-h-[480px] w-full max-w-md rounded-md object-contain shadow-md"
                alt="手机截屏实时流"
              />
            ) : (
              <p className="text-center text-sm text-muted-foreground">
                等待首帧截屏…
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">操作记录</CardTitle>
          <CardDescription>
            下方分三栏展示{" "}
            <span className="font-mono">[mobile]</span> 流程日志、
            <span className="font-mono">[appium]</span> 服务端要点、
            <span className="font-mono">[logcat]</span> 设备相关行。
            <Separator className="my-2" />
            jobId:{" "}
            {jobId ? (
              <span className="font-mono text-foreground">{jobId}</span>
            ) : (
              "—"
            )}
            <Separator className="my-2" />
            {ended ? (
              <span className={endOk ? "text-green-600" : "text-destructive"}>
                {endOk ? "已完成" : "已结束（失败或取消）"}
              </span>
            ) : (
              <span className="text-muted-foreground">运行中或未开始</span>
            )}
            {jobId ? (
              <>
                <Separator className="my-2" />
                <p className="text-xs leading-relaxed text-muted-foreground">
                  每步成功后会把当前整页{" "}
                  <span className="font-mono text-foreground">pageSource</span>{" "}
                  存成（相对仓库根），文件名模式：
                </p>
                <p className="mt-1 font-mono text-[0.65rem] leading-relaxed break-all text-foreground">
                  {`.data/mobile-job-artifacts/${jobId}/step-<id>.xml`}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  <span className="font-mono">id</span> 与左侧流程卡片一致，例如{" "}
                  <span className="font-mono">step-mall_tab.xml</span>、
                  <span className="font-mono">step-random_click.xml</span>。
                  失败时仍可能额外有{" "}
                  <span className="font-mono">error-*.xml</span> 诊断文件。
                </p>
              </>
            ) : null}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="flex min-h-0 flex-col gap-1.5">
              <p className="text-xs font-medium text-muted-foreground">
                <span className="font-mono text-foreground">[mobile]</span>{" "}
                流程日志
              </p>
              <ScrollArea className="h-[140px] w-full rounded-md border bg-muted/30 p-3 font-mono text-xs">
                <pre className="whitespace-pre-wrap break-all">
                  {mobileLog || "（无）"}
                </pre>
              </ScrollArea>
            </div>
            <div className="flex min-h-0 flex-col gap-1.5">
              <p className="text-xs font-medium text-muted-foreground">
                <span className="font-mono text-foreground">[appium]</span>{" "}
                服务端要点
              </p>
              <ScrollArea className="h-[140px] w-full rounded-md border bg-muted/30 p-3 font-mono text-xs">
                <pre className="whitespace-pre-wrap break-all">
                  {appiumLog || "（无）"}
                </pre>
              </ScrollArea>
            </div>
            <div className="flex min-h-0 flex-col gap-1.5">
              <p className="text-xs font-medium text-muted-foreground">
                <span className="font-mono text-foreground">[logcat]</span>{" "}
                设备相关行
              </p>
              <ScrollArea className="h-[140px] w-full rounded-md border bg-muted/30 p-3 font-mono text-xs">
                <pre className="whitespace-pre-wrap break-all">
                  {logcatLog || "（无）"}
                </pre>
              </ScrollArea>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">商品信息（启发式解析）</CardTitle>
          <CardDescription>
            来自当前屏 pageSource；版本升级后可能为空，需校准 XPath
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>价格</TableHead>
                <TableHead>标题 / 描述</TableHead>
                <TableHead>resource-id</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="text-muted-foreground">
                    暂无数据
                  </TableCell>
                </TableRow>
              ) : (
                products.map((p, i) => (
                  <TableRow key={`${p.price}-${i}`}>
                    <TableCell className="font-mono text-sm">
                      {p.price ?? "—"}
                    </TableCell>
                    <TableCell className="max-w-md truncate text-sm">
                      {p.title ?? "—"}
                    </TableCell>
                    <TableCell className="max-w-xs truncate font-mono text-xs text-muted-foreground">
                      {p.detail ?? "—"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {lastError ? (
        <Card className="border-destructive/50">
          <CardHeader>
            <CardTitle className="text-base text-destructive">
              报错信息
            </CardTitle>
            <CardDescription>
              步骤: <span className="font-mono">{lastError.stepId ?? "—"}</span>
              {lastError.locationHint ? (
                <>
                  {" "}
                  · 定位:{" "}
                  <span className="font-mono">{lastError.locationHint}</span>
                </>
              ) : null}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm font-medium">{lastError.message}</p>

            {failureArtifacts ? (
              <div className="rounded-md border border-border bg-muted/40 p-3">
                <p className="mb-2 text-xs font-medium text-foreground">
                  失败产物路径（相对仓库根；可直接在资源管理器中打开）
                </p>
                {jobId ? (
                  <p className="mb-2 font-mono text-[0.65rem] text-muted-foreground">
                    本任务 jobId：
                    <span className="text-foreground">{jobId}</span>
                  </p>
                ) : null}
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[8.5rem]">产物</TableHead>
                      <TableHead>路径</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {failureArtifacts.dir ? (
                      <TableRow>
                        <TableCell className="text-xs">任务目录</TableCell>
                        <TableCell className="break-all font-mono text-[0.65rem]">
                          {failureArtifacts.dir}
                        </TableCell>
                      </TableRow>
                    ) : null}
                    {failureArtifacts.png ? (
                      <TableRow>
                        <TableCell className="text-xs">报错截屏 PNG</TableCell>
                        <TableCell className="break-all font-mono text-[0.65rem]">
                          {failureArtifacts.png}
                        </TableCell>
                      </TableRow>
                    ) : null}
                    {failureArtifacts.xml ? (
                      <TableRow>
                        <TableCell className="text-xs">
                          整页 hierarchy XML
                        </TableCell>
                        <TableCell className="break-all font-mono text-[0.65rem]">
                          {failureArtifacts.xml}
                        </TableCell>
                      </TableRow>
                    ) : null}
                    {failureArtifacts.listXml ? (
                      <TableRow>
                        <TableCell className="text-xs">
                          列表区域片段 XML
                        </TableCell>
                        <TableCell className="break-all font-mono text-[0.65rem]">
                          {failureArtifacts.listXml}
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </TableBody>
                </Table>
                <p className="mt-2 text-[0.65rem] text-muted-foreground">
                  Appium 全量日志：
                  <span className="font-mono">
                    .data/mobile-appium-process.log
                  </span>
                </p>
              </div>
            ) : null}

            {lastError.screenshotPngBase64 ? (
              <img
                src={`data:image/png;base64,${lastError.screenshotPngBase64}`}
                className="max-h-48 rounded-md border object-contain"
                alt="报错截屏"
              />
            ) : null}
            {lastError.elementPreview ? (
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">
                  控件 / XPath 诊断
                </p>
                <ScrollArea className="h-[220px] w-full rounded-md border bg-muted/30 p-2">
                  <pre className="whitespace-pre-wrap break-all font-mono text-[0.65rem]">
                    {lastError.elementPreview}
                  </pre>
                </ScrollArea>
              </div>
            ) : null}
            {lastError.stack ? (
              <ScrollArea className="h-[160px] w-full rounded-md border bg-muted/30 p-2">
                <pre className="whitespace-pre-wrap break-all font-mono text-[0.65rem]">
                  {lastError.stack}
                </pre>
              </ScrollArea>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-2 pb-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <CardTitle className="flex items-center gap-2 text-base">
                  <History className="size-4 shrink-0" aria-hidden />
                  任务历史
                </CardTitle>
                <CardDescription>
                  本地保留最近 {MOBILE_MALL_DEMO_HISTORY_MAX}{" "}
                  条（刷新不丢）。服务端约在任务结束后{" "}
                  <span className="font-mono">5</span>{" "}
                  分钟内仍可重放 SSE；过期后「恢复查看」可能无流式数据。
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0 self-start sm:self-center"
                onClick={() => void handleClearHistory()}
                disabled={historyList.length === 0}
              >
                清空历史
              </Button>
            </CardHeader>
            <CardContent className="pt-0">
              <ScrollArea className="h-[min(220px,40vh)] w-full rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-44">开始时间</TableHead>
                      <TableHead>搜索词</TableHead>
                      <TableHead className="max-w-36">jobId</TableHead>
                      <TableHead className="w-36">结果</TableHead>
                      <TableHead className="w-52 text-right">操作</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {historyList.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={5}
                          className="text-center text-muted-foreground"
                        >
                          暂无记录；开始任务后会出现在此。
                        </TableCell>
                      </TableRow>
                    ) : (
                      historyList.map((row) => {
                        const active = jobId === row.jobId;
                        return (
                          <TableRow
                            key={row.jobId}
                            className={cn(active && "bg-primary/5")}
                          >
                            <TableCell className="whitespace-nowrap text-xs align-top">
                              {formatHistoryTime(row.startedAt)}
                            </TableCell>
                            <TableCell className="max-w-40 truncate text-sm">
                              {row.searchQuery}
                            </TableCell>
                            <TableCell
                              className="max-w-40 font-mono text-[0.65rem] align-top"
                              title={row.jobId}
                            >
                              {row.jobId.length > 18
                                ? `${row.jobId.slice(0, 8)}…${row.jobId.slice(-6)}`
                                : row.jobId}
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-xs align-top">
                              {historyOutcomeLabel(row)}
                            </TableCell>
                            <TableCell className="text-right align-top">
                              <div className="flex flex-wrap justify-end gap-1">
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  className="h-8"
                                  onClick={() => handleRestoreHistory(row)}
                                >
                                  恢复查看
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="h-8 px-2"
                                  onClick={() =>
                                    void navigator.clipboard.writeText(row.jobId)
                                  }
                                  title="复制完整 jobId"
                                >
                                  <Copy className="size-3.5" aria-hidden />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 px-2 text-destructive hover:text-destructive"
                                  onClick={() =>
                                    handleRemoveHistoryRow(row.jobId)
                                  }
                                  title="从列表移除"
                                >
                                  <Trash2 className="size-3.5" aria-hidden />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
