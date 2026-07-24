import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type {
  AuditEvent,
  OperationRun,
  OperationStep,
  ReportPointers,
  WorkflowIndexEntry,
} from "../types.js";
import { OPERATION_WORKFLOW_SCHEMA_VERSION } from "../types.js";

const DEFAULT_LOCK_TTL_MS = 30 * 60 * 1000;

export type WorkflowStorePaths = {
  rootDir: string;
  runsDir: string;
  indexPath: string;
  pointersPath: string;
  auditDir: string;
  isolatedEvidenceDir: string;
  alertsDir: string;
};

export type RunLock = {
  owner: string;
  acquiredAt: string;
  expiresAt: string;
};

export interface WorkflowStore {
  paths: WorkflowStorePaths;
  ensureLayout(): Promise<void>;
  createRun(run: OperationRun): Promise<void>;
  getRun(runId: string): Promise<OperationRun | null>;
  updateRun(runId: string, patch: Partial<OperationRun>): Promise<OperationRun>;
  listRuns(): Promise<WorkflowIndexEntry[]>;
  findIdempotentRun(key: {
    workflowId: string;
    shopId: string;
    reportDate: string;
  }): Promise<OperationRun | null>;
  saveStep(runId: string, step: OperationStep): Promise<void>;
  getStep(runId: string, stepId: string): Promise<OperationStep | null>;
  listSteps(runId: string): Promise<OperationStep[]>;
  findStepByIdempotencyKey(
    runId: string,
    idempotencyKey: string,
  ): Promise<OperationStep | null>;
  acquireLock(runId: string, owner: string, ttlMs?: number): Promise<boolean>;
  releaseLock(runId: string, owner: string): Promise<void>;
  getLock(runId: string): Promise<RunLock | null>;
  appendAudit(event: Omit<AuditEvent, "eventId"> & { eventId?: string }): Promise<AuditEvent>;
  listAudit(filter?: { runId?: string; type?: string }): Promise<AuditEvent[]>;
  getPointers(): Promise<ReportPointers>;
  setPointers(pointers: ReportPointers): Promise<void>;
  writeJsonArtifact(runId: string, relativePath: string, data: unknown): Promise<string>;
  readJsonArtifact<T>(runId: string, relativePath: string): Promise<T | null>;
  runDir(runId: string): string;
}

function nowIso(): string {
  return new Date().toISOString();
}

async function atomicWriteJson(filePath: string, data: unknown): Promise<void> {
  await fsp.mkdir(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
  const payload = `${JSON.stringify(data, null, 2)}\n`;
  const fh = await fsp.open(tmp, "w");
  try {
    await fh.writeFile(payload, "utf8");
    await fh.sync();
  } finally {
    await fh.close();
  }
  await fsp.rename(tmp, filePath);
}

async function readJsonFile<T>(filePath: string): Promise<T | null> {
  try {
    const raw = await fsp.readFile(filePath, "utf8");
    return JSON.parse(raw) as T;
  } catch (err) {
    const e = err as NodeJS.ErrnoException;
    if (e.code === "ENOENT") return null;
    throw err;
  }
}

export function resolveStorePaths(rootDir?: string): WorkflowStorePaths {
  const root = rootDir ?? path.join(process.cwd(), ".data", "competitor-monitor");
  return {
    rootDir: root,
    runsDir: path.join(root, "runs"),
    indexPath: path.join(root, "index.json"),
    pointersPath: path.join(root, "pointers.json"),
    auditDir: path.join(root, "audit"),
    isolatedEvidenceDir: path.join(root, "isolated-evidence"),
    alertsDir: path.join(root, "alerts"),
  };
}

export function createJsonWorkflowStore(rootDir?: string): WorkflowStore {
  const paths = resolveStorePaths(rootDir);

  async function loadIndex(): Promise<WorkflowIndexEntry[]> {
    const data = await readJsonFile<{ entries: WorkflowIndexEntry[] }>(paths.indexPath);
    return data?.entries ?? [];
  }

  async function saveIndex(entries: WorkflowIndexEntry[]): Promise<void> {
    await atomicWriteJson(paths.indexPath, { schemaVersion: 1, entries });
  }

  function toIndexEntry(run: OperationRun): WorkflowIndexEntry {
    return {
      runId: run.runId,
      workflowId: run.workflowId,
      shopId: run.shopId,
      reportDate: run.reportDate,
      status: run.status,
      createdAt: run.createdAt,
      updatedAt: run.updatedAt,
      reportPath: run.reportPath,
      formalReportSelected: run.formalReportSelected,
      force: run.force,
    };
  }

  const store: WorkflowStore = {
    paths,

    async ensureLayout() {
      for (const d of [
        paths.rootDir,
        paths.runsDir,
        paths.auditDir,
        paths.isolatedEvidenceDir,
        paths.alertsDir,
      ]) {
        await fsp.mkdir(d, { recursive: true });
      }
      if (!(await readJsonFile(paths.indexPath))) {
        await saveIndex([]);
      }
      if (!(await readJsonFile(paths.pointersPath))) {
        await atomicWriteJson(paths.pointersPath, {
          formalByDate: {},
        } satisfies ReportPointers);
      }
    },

    runDir(runId: string) {
      return path.join(paths.runsDir, runId);
    },

    async createRun(run: OperationRun) {
      await store.ensureLayout();
      const dir = store.runDir(run.runId);
      await fsp.mkdir(path.join(dir, "steps"), { recursive: true });
      await fsp.mkdir(path.join(dir, "snapshots"), { recursive: true });
      await fsp.mkdir(path.join(dir, "agent-tasks"), { recursive: true });
      await fsp.mkdir(path.join(dir, "evidence"), { recursive: true });
      await fsp.mkdir(path.join(dir, "report"), { recursive: true });
      await fsp.mkdir(path.join(dir, "logs"), { recursive: true });
      await atomicWriteJson(path.join(dir, "run.json"), run);
      const entries = await loadIndex();
      entries.push(toIndexEntry(run));
      await saveIndex(entries);
    },

    async getRun(runId: string) {
      const raw = await readJsonFile<OperationRun & { schemaVersion?: number }>(
        path.join(store.runDir(runId), "run.json"),
      );
      if (!raw) return null;
      // Old manifests: read-only compatible — fill defaults
      if (raw.schemaVersion == null) {
        raw.schemaVersion = OPERATION_WORKFLOW_SCHEMA_VERSION;
      }
      if (!raw.warnings) raw.warnings = [];
      if (!raw.dataSources) raw.dataSources = {};
      if (raw.formalReportSelected == null) raw.formalReportSelected = false;
      return raw as OperationRun;
    },

    async updateRun(runId, patch) {
      const current = await store.getRun(runId);
      if (!current) throw new Error(`run_not_found:${runId}`);
      const next: OperationRun = {
        ...current,
        ...patch,
        runId: current.runId,
        updatedAt: nowIso(),
      };
      await atomicWriteJson(path.join(store.runDir(runId), "run.json"), next);
      const entries = await loadIndex();
      const idx = entries.findIndex((e) => e.runId === runId);
      if (idx >= 0) entries[idx] = toIndexEntry(next);
      else entries.push(toIndexEntry(next));
      await saveIndex(entries);
      return next;
    },

    async listRuns() {
      await store.ensureLayout();
      return loadIndex();
    },

    async findIdempotentRun({ workflowId, shopId, reportDate }) {
      const entries = await loadIndex();
      // Prefer non-force primary run for the day (oldest created)
      const matches = entries
        .filter(
          (e) =>
            e.workflowId === workflowId &&
            e.shopId === shopId &&
            e.reportDate === reportDate &&
            !e.force,
        )
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      if (!matches.length) return null;
      return store.getRun(matches[0]!.runId);
    },

    async saveStep(runId, step) {
      const file = path.join(store.runDir(runId), "steps", `${step.id}.json`);
      await atomicWriteJson(file, step);
    },

    async getStep(runId, stepId) {
      return readJsonFile<OperationStep>(
        path.join(store.runDir(runId), "steps", `${stepId}.json`),
      );
    },

    async listSteps(runId) {
      const dir = path.join(store.runDir(runId), "steps");
      try {
        const files = await fsp.readdir(dir);
        const steps: OperationStep[] = [];
        for (const f of files.filter((x) => x.endsWith(".json"))) {
          const s = await readJsonFile<OperationStep>(path.join(dir, f));
          if (s) steps.push(s);
        }
        return steps.sort((a, b) => a.id.localeCompare(b.id));
      } catch (err) {
        const e = err as NodeJS.ErrnoException;
        if (e.code === "ENOENT") return [];
        throw err;
      }
    },

    async findStepByIdempotencyKey(runId, idempotencyKey) {
      const steps = await store.listSteps(runId);
      return steps.find((s) => s.idempotencyKey === idempotencyKey) ?? null;
    },

    async acquireLock(runId, owner, ttlMs = DEFAULT_LOCK_TTL_MS) {
      const lockPath = path.join(store.runDir(runId), "lock.json");
      const existing = await readJsonFile<RunLock>(lockPath);
      const now = Date.now();
      if (existing) {
        const exp = Date.parse(existing.expiresAt);
        if (Number.isFinite(exp) && exp > now && existing.owner !== owner) {
          return false;
        }
      }
      const lock: RunLock = {
        owner,
        acquiredAt: nowIso(),
        expiresAt: new Date(now + ttlMs).toISOString(),
      };
      await atomicWriteJson(lockPath, lock);
      return true;
    },

    async releaseLock(runId, owner) {
      const lockPath = path.join(store.runDir(runId), "lock.json");
      const existing = await readJsonFile<RunLock>(lockPath);
      if (!existing) return;
      if (existing.owner !== owner) return;
      try {
        await fsp.unlink(lockPath);
      } catch {
        /* ignore */
      }
    },

    async getLock(runId) {
      return readJsonFile<RunLock>(path.join(store.runDir(runId), "lock.json"));
    },

    async appendAudit(event) {
      await store.ensureLayout();
      const full: AuditEvent = {
        ...event,
        eventId: event.eventId ?? randomUUID(),
        occurredAt: event.occurredAt ?? nowIso(),
      };
      const day = full.occurredAt.slice(0, 10);
      const file = path.join(paths.auditDir, `${day}.jsonl`);
      await fsp.mkdir(paths.auditDir, { recursive: true });
      await fsp.appendFile(file, `${JSON.stringify(full)}\n`, "utf8");
      return full;
    },

    async listAudit(filter) {
      await store.ensureLayout();
      const files = (await fsp.readdir(paths.auditDir)).filter((f) => f.endsWith(".jsonl"));
      const events: AuditEvent[] = [];
      for (const f of files.sort()) {
        const raw = await fsp.readFile(path.join(paths.auditDir, f), "utf8");
        for (const line of raw.split("\n")) {
          if (!line.trim()) continue;
          try {
            events.push(JSON.parse(line) as AuditEvent);
          } catch {
            /* skip bad line */
          }
        }
      }
      return events.filter((e) => {
        if (filter?.runId && e.runId !== filter.runId) return false;
        if (filter?.type && e.type !== filter.type) return false;
        return true;
      });
    },

    async getPointers() {
      await store.ensureLayout();
      return (
        (await readJsonFile<ReportPointers>(paths.pointersPath)) ?? { formalByDate: {} }
      );
    },

    async setPointers(pointers) {
      await store.ensureLayout();
      await atomicWriteJson(paths.pointersPath, pointers);
    },

    async writeJsonArtifact(runId, relativePath, data) {
      const abs = path.join(store.runDir(runId), relativePath);
      await atomicWriteJson(abs, data);
      return abs;
    },

    async readJsonArtifact<T>(runId: string, relativePath: string): Promise<T | null> {
      return readJsonFile<T>(path.join(store.runDir(runId), relativePath));
    },
  };

  return store;
}

/** Sync helper for tests */
export function storeExistsSync(rootDir: string): boolean {
  return fs.existsSync(rootDir);
}
