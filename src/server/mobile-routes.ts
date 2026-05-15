import type { Express, Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { runDouyinMallDemoFlow } from "../mobile/mall-demo-flow.js";
import type { MobileProductItem, MobileStepStateMap, MobileStreamPayload } from "../mobile/types.js";
import { MOBILE_MALL_DEMO_STEP_DEFS } from "../mobile/types.js";
import { createMobileAppiumLogTailer } from "./mobile-appium-log-tail.js";

type MobileJobRecord = {
  jobId: string;
  startedAt: string;
  artifactDir: string;
  sse: Set<Response>;
  chunks: string[];
  lastFrame: string | null;
  lastSteps: MobileStepStateMap | null;
  lastProducts: MobileProductItem[] | null;
  lastError: Extract<MobileStreamPayload, { type: "error" }> | null;
  ended: boolean;
  endOk: boolean | null;
  stopRequested: boolean;
};

const mobileJobs = new Map<string, MobileJobRecord>();
let mobileRunLock: string | null = null;
let appiumLogTailer: ReturnType<typeof createMobileAppiumLogTailer> | null = null;

function mobileJobArtifactDir(repoRoot: string, jobId: string): string {
  return path.resolve(repoRoot, ".data", "mobile-job-artifacts", jobId);
}

function broadcastMobile(job: MobileJobRecord, payload: MobileStreamPayload): void {
  if (payload.type === "log") {
    job.chunks.push(payload.text);
  } else if (payload.type === "frame") {
    job.lastFrame = payload.pngBase64;
  } else if (payload.type === "step") {
    job.lastSteps = payload.steps;
  } else if (payload.type === "products") {
    job.lastProducts = payload.items;
  } else if (payload.type === "error") {
    job.lastError = payload;
  } else if (payload.type === "end") {
    job.ended = true;
    job.endOk = payload.ok;
  }

  const line = `data: ${JSON.stringify(payload)}\n\n`;
  for (const res of job.sse) {
    try {
      res.write(line);
    } catch {
      job.sse.delete(res);
    }
  }

  if (payload.type === "end") {
    for (const res of job.sse) {
      try {
        res.end();
      } catch {
        /* ignore */
      }
    }
    job.sse.clear();
    if (mobileRunLock === job.jobId) mobileRunLock = null;
    setTimeout(() => mobileJobs.delete(job.jobId), 300_000);
  }
}

function initStepSnapshot(): MobileStepStateMap {
  const m: MobileStepStateMap = {};
  for (const s of MOBILE_MALL_DEMO_STEP_DEFS) {
    m[s.id] = { id: s.id, label: s.label, status: "pending" };
  }
  return m;
}

function replayMobileSse(res: Response, job: MobileJobRecord): void {
  for (const text of job.chunks) {
    res.write(`data: ${JSON.stringify({ type: "log", text } satisfies MobileStreamPayload)}\n\n`);
  }
  if (job.lastFrame) {
    res.write(`data: ${JSON.stringify({ type: "frame", pngBase64: job.lastFrame } satisfies MobileStreamPayload)}\n\n`);
  }
  if (job.lastSteps) {
    res.write(`data: ${JSON.stringify({ type: "step", steps: job.lastSteps } satisfies MobileStreamPayload)}\n\n`);
  }
  if (job.lastProducts?.length) {
    res.write(`data: ${JSON.stringify({ type: "products", items: job.lastProducts } satisfies MobileStreamPayload)}\n\n`);
  }
  if (job.lastError) {
    res.write(`data: ${JSON.stringify(job.lastError)}\n\n`);
  }
  if (job.ended) {
    res.write(`data: ${JSON.stringify({ type: "end", ok: job.endOk ?? false } satisfies MobileStreamPayload)}\n\n`);
    res.end();
  }
}

export function registerMobileRoutes(app: Express, repoRoot: string): void {
  app.post("/api/mobile/jobs/mall-demo", (req, res) => {
    if (mobileRunLock) {
      res.status(409).json({
        error: "已有手机任务运行中",
        runningJobId: mobileRunLock,
      });
      return;
    }
    const searchQuery = String(req.body?.searchQuery ?? "玩偶").trim() || "玩偶";
    const jobId = randomUUID();
    const artifactDir = mobileJobArtifactDir(repoRoot, jobId);
    fs.mkdirSync(artifactDir, { recursive: true });

    const job: MobileJobRecord = {
      jobId,
      startedAt: new Date().toISOString(),
      artifactDir,
      sse: new Set(),
      chunks: [],
      lastFrame: null,
      lastSteps: initStepSnapshot(),
      lastProducts: null,
      lastError: null,
      ended: false,
      endOk: null,
      stopRequested: false,
    };
    mobileJobs.set(jobId, job);
    mobileRunLock = jobId;

    const onPayload = (p: MobileStreamPayload) => broadcastMobile(job, p);

    if (!appiumLogTailer) appiumLogTailer = createMobileAppiumLogTailer(repoRoot);
    appiumLogTailer.start((text) => {
      if (!job.ended) onPayload({ type: "log", text });
    });
    onPayload({
      type: "log",
      text: "[mobile] 已订阅 Appium 重要日志（HTTP/错误/会话/队列等；完整输出仍在 mobile:dev 终端）\n",
    });

    void runDouyinMallDemoFlow({
      repoRoot,
      jobId,
      artifactDir,
      searchQuery,
      shouldStop: () => job.stopRequested,
      onPayload,
    })
      .catch((e) => {
        console.error("[mobile]", e);
      })
      .finally(() => {
        appiumLogTailer?.stop();
      });

    res.json({
      jobId,
      searchQuery,
      artifactDir: path.relative(repoRoot, artifactDir).split(path.sep).join("/"),
    });
  });

  app.post("/api/mobile/jobs/:jobId/stop", (req, res) => {
    const job = mobileJobs.get(req.params.jobId);
    if (!job) {
      res.status(404).json({ error: "job not found" });
      return;
    }
    if (job.ended) {
      res.json({ ok: true as const, alreadyEnded: true });
      return;
    }
    job.stopRequested = true;
    broadcastMobile(job, {
      type: "log",
      text: "[mobile] 已收到停止请求，正在结束当前操作…\n",
    });
    res.json({ ok: true as const });
  });

  app.get("/api/mobile/jobs/:jobId/stream", (req, res) => {
    const job = mobileJobs.get(req.params.jobId);
    if (!job) {
      res.status(404).json({ error: "job not found" });
      return;
    }
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    replayMobileSse(res, job);
    if (job.ended) {
      return;
    }
    job.sse.add(res);
    req.on("close", () => {
      job.sse.delete(res);
    });
  });
}

export function shutdownMobileJobs(): void {
  for (const job of mobileJobs.values()) {
    if (!job.ended) job.stopRequested = true;
  }
}
