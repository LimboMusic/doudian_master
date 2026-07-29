import type { Express, Request, Response } from "express";
import path from "node:path";
import fsp from "node:fs/promises";
import {
  getDefaultStore,
  runOperationWorkflow,
  shanghaiReportDate,
  type WorkflowStore,
} from "../operations/index.js";
import {
  acknowledgeAlert,
  archiveExpiredAlerts,
  exportAlertsCsv,
  listAlerts,
  queryAlerts,
} from "../features/competitor-monitor/maintenance.js";
import {
  cancelRefreshShareLink,
  requestRefreshShareLink,
} from "../features/competitor-monitor/refresh-share-link.js";
import {
  isFeedbackAction,
  listHumanReviewEvents,
  submitCandidateFeedback,
} from "../features/competitor-monitor/feedback.js";
import { COMPETITOR_MONITOR_DAILY } from "../features/competitor-monitor/workflow.js";
import type { ReportManifest } from "../features/competitor-monitor/domain/index.js";

function storeFromReq(_req: Request): WorkflowStore {
  return getDefaultStore();
}

export function registerOperationsRoutes(app: Express): void {
  app.get("/api/operations/runs", async (req, res) => {
    try {
      const store = storeFromReq(req);
      let runs = await store.listRuns();
      const reportDate = req.query.reportDate as string | undefined;
      const status = req.query.status as string | undefined;
      const workflowId = (req.query.workflowId as string | undefined) ?? COMPETITOR_MONITOR_DAILY;
      const today = req.query.today === "1" || req.query.today === "true";
      if (workflowId) runs = runs.filter((r) => r.workflowId === workflowId);
      if (today) {
        const d = shanghaiReportDate();
        runs = runs.filter((r) => r.reportDate === d);
      } else if (reportDate) {
        runs = runs.filter((r) => r.reportDate === reportDate);
      }
      if (status) runs = runs.filter((r) => r.status === status);
      runs = [...runs].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      res.json({ runs, reportDate: today ? shanghaiReportDate() : reportDate ?? null });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get("/api/operations/pointers", async (req, res) => {
    try {
      const store = storeFromReq(req);
      const pointers = await store.getPointers();
      res.json(pointers);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/api/operations/runs", async (req, res) => {
    try {
      const body = req.body ?? {};
      const result = await runOperationWorkflow({
        workflowId: body.workflowId ?? COMPETITOR_MONITOR_DAILY,
        trigger: body.trigger ?? "web",
        mode: "observe",
        shopId: body.shopId,
        date: body.date,
        force: Boolean(body.force),
        fixtureId: body.fixtureId,
        runId: body.runId,
        operationIntent: body.operationIntent,
        formalSnapshotAuditReason: body.formalSnapshotAuditReason,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get("/api/operations/runs/:runId", async (req, res) => {
    const store = storeFromReq(req);
    const run = await store.getRun(req.params.runId!);
    if (!run) {
      res.status(404).json({ error: "run_not_found" });
      return;
    }
    const steps = await store.listSteps(run.runId);
    res.json({ run, steps });
  });

  app.get("/api/operations/runs/:runId/steps/:stepId", async (req, res) => {
    const store = storeFromReq(req);
    const step = await store.getStep(req.params.runId!, req.params.stepId!);
    if (!step) {
      res.status(404).json({ error: "step_not_found" });
      return;
    }
    res.json(step);
  });

  app.get("/api/operations/runs/:runId/report", async (req, res) => {
    try {
      const store = storeFromReq(req);
      const runId = req.params.runId!;
      const run = await store.getRun(runId);
      if (!run) {
        res.status(404).json({ error: "run_not_found" });
        return;
      }
      const manifest = await store.readJsonArtifact<ReportManifest>(
        runId,
        "report/report-manifest.json",
      );
      const runDir = store.runDir(runId);
      let htmlExists = false;
      let htmlUrl: string | null = null;
      if (manifest?.htmlRelativePath) {
        const htmlPath = path.join(
          process.cwd(),
          "reports",
          "competitor-monitor",
          ...manifest.htmlRelativePath.split("/"),
        );
        try {
          await fsp.access(htmlPath);
          htmlExists = true;
          htmlUrl = `/reports/competitor-monitor/${manifest.htmlRelativePath}`;
        } catch {
          const fallback = path.join(runDir, "report", "index.html");
          try {
            await fsp.access(fallback);
            htmlExists = true;
          } catch {
            htmlExists = false;
          }
        }
      }
      res.json({
        runId,
        reportDate: run.reportDate,
        status: run.status,
        manifest,
        htmlExists,
        htmlUrl,
        reportDir: path.join(runDir, "report"),
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get("/api/operations/audit", async (req, res) => {
    try {
      const store = storeFromReq(req);
      const runId = req.query.runId as string | undefined;
      const type = req.query.type as string | undefined;
      const candidateId = req.query.candidateId as string | undefined;
      let events = await store.listAudit({ runId, type });
      if (candidateId) {
        events = events.filter(
          (e) => e.candidateId === candidateId || e.payload?.candidateId === candidateId,
        );
      }
      events = [...events].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
      const limit = Math.min(Number(req.query.limit) || 100, 500);
      res.json({ events: events.slice(0, limit), total: events.length });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/api/operations/candidates/:candidateId/feedback", async (req, res) => {
    try {
      const store = storeFromReq(req);
      const body = req.body ?? {};
      const browserSessionId =
        body.browserSessionId ?? req.header("x-browser-session-id") ?? null;
      if (!browserSessionId) {
        res.status(400).json({ error: "browserSessionId_required" });
        return;
      }
      if (!isFeedbackAction(body.action)) {
        res.status(400).json({
          error: "invalid_feedback_action",
          allowed: ["follow", "keep_watching", "exclude", "insufficient_evidence"],
        });
        return;
      }
      const result = await submitCandidateFeedback(store, {
        candidateId: req.params.candidateId!,
        action: body.action,
        browserSessionId,
        displayName: body.displayName,
        note: body.note,
        runId: body.runId,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get("/api/operations/candidates/:candidateId/feedback", async (req, res) => {
    try {
      const store = storeFromReq(req);
      const events = await listHumanReviewEvents(store, {
        candidateId: req.params.candidateId!,
        runId: req.query.runId as string | undefined,
      });
      res.json({ events });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/api/operations/refresh_share_link", async (req, res) => {
    try {
      const { runId, candidateId, expectedTitle, mode } = req.body ?? {};
      if (!runId || !candidateId) {
        res.status(400).json({ error: "runId_and_candidateId_required" });
        return;
      }
      const result = await requestRefreshShareLink({
        store: storeFromReq(req),
        parentRunId: runId,
        candidateId,
        expectedTitle,
        mode: mode === "live" || mode === "fixture" ? mode : undefined,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/api/operations/cancel_refresh_share_link", async (req, res) => {
    try {
      const { runId, stepId } = req.body ?? {};
      if (!runId || !stepId) {
        res.status(400).json({ error: "runId_and_stepId_required" });
        return;
      }
      const result = await cancelRefreshShareLink({
        store: storeFromReq(req),
        parentRunId: runId,
        stepId,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/api/operations/alerts/:alertId/ack", async (req, res) => {
    try {
      const store = storeFromReq(req);
      const body = req.body ?? {};
      if (!body.browserSessionId) {
        res.status(400).json({ error: "browserSessionId_required" });
        return;
      }
      const result = await acknowledgeAlert(store, {
        alertId: req.params.alertId!,
        browserSessionId: body.browserSessionId,
        displayName: body.displayName,
        note: body.note,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get("/api/operations/alerts", async (req, res) => {
    try {
      const store = storeFromReq(req);
      await archiveExpiredAlerts(store);
      const alerts = await listAlerts(store);
      const archived =
        req.query.archived === "1" || req.query.archived === "true"
          ? true
          : req.query.archived === "0" || req.query.archived === "false"
            ? false
            : true;
      const result = queryAlerts(alerts, {
        from: req.query.from as string | undefined,
        to: req.query.to as string | undefined,
        type: req.query.type as string | undefined,
        candidateId: req.query.candidateId as string | undefined,
        archived,
        cursor: req.query.cursor as string | undefined,
        limit: 50,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get("/api/operations/alerts/export.csv", async (req, res) => {
    try {
      const store = storeFromReq(req);
      const alerts = await listAlerts(store);
      const q = {
        from: req.query.from as string | undefined,
        to: req.query.to as string | undefined,
        type: req.query.type as string | undefined,
        candidateId: req.query.candidateId as string | undefined,
        archived: true as const,
      };
      const exported = exportAlertsCsv(alerts, q);
      if (!exported.ok) {
        res.status(400).json({
          error: exported.code,
          total: exported.total,
        });
        return;
      }
      await store.appendAudit({
        type: "alerts_exported",
        occurredAt: new Date().toISOString(),
        payload: {
          filename: exported.filename,
          resultHash: exported.resultHash,
          total: exported.total,
          filter: q,
          browserSessionId: req.header("x-browser-session-id") ?? null,
        },
      });
      res.setHeader("content-type", "text/csv; charset=utf-8");
      res.setHeader("content-disposition", `attachment; filename="${exported.filename}"`);
      res.send(exported.csv);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // Reject mutating archived alerts
  app.delete("/api/operations/alerts/:alertId", (_req, res) => {
    res.status(403).json({ error: "archived_alerts_readonly" });
  });
  app.post("/api/operations/alerts/:alertId/retrigger", (_req, res) => {
    res.status(403).json({ error: "archived_alerts_readonly" });
  });
}
