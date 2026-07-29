import type { RunOperationWorkflowInput, OperationRunResult, WorkflowDefinition } from "./types.js";
import { runOperationWorkflow as runWithOpts } from "./runtime/runner.js";
import { createJsonWorkflowStore, type WorkflowStore } from "./runtime/store.js";
import { ensureDefaultCapabilities, checkObservePolicy, registerCapability } from "./runtime/policy.js";
import { shanghaiReportDate, isAfterStepCutoff } from "./runtime/time.js";

export type {
  OperationRun,
  OperationStep,
  OperationRunResult,
  RunOperationWorkflowInput,
  WorkflowDefinition,
  CapabilityId,
  CapabilityDeclaration,
  ErrorClass,
  OperationError,
  AuditEvent,
} from "./types.js";

export {
  createJsonWorkflowStore,
  resolveStorePaths,
  type WorkflowStore,
} from "./runtime/store.js";
export {
  ensureDefaultCapabilities,
  checkObservePolicy,
  registerCapability,
  listCapabilities,
  getCapability,
} from "./runtime/policy.js";
export { shanghaiReportDate, isAfterStepCutoff, formatShanghaiDateTime, formatShanghaiCompact } from "./runtime/time.js";
export { makeError, OperationWorkflowError } from "./runtime/errors.js";
export {
  isTerminalStepStatus,
  convergeRunStatus,
  predictRunStatusAssumingStepSuccess,
  resolveOperationIntent,
  intentMayWriteFormalSnapshot,
} from "./runtime/runner.js";

export type {
  OperationIntent,
  TriAxisStatus,
  ExecutionStatus,
  QualityStatus,
  RecommendationStatus,
} from "./types.js";

const workflowRegistry = new Map<string, WorkflowDefinition>();
let defaultStore: WorkflowStore | null = null;

export function registerWorkflow(def: WorkflowDefinition): void {
  workflowRegistry.set(def.workflowId, def);
}

export function getWorkflow(workflowId: string): WorkflowDefinition | undefined {
  return workflowRegistry.get(workflowId);
}

export function listWorkflowIds(): string[] {
  return [...workflowRegistry.keys()];
}

export function getDefaultStore(): WorkflowStore {
  if (!defaultStore) {
    defaultStore = createJsonWorkflowStore();
  }
  return defaultStore;
}

export function setDefaultStore(store: WorkflowStore): void {
  defaultStore = store;
}

/**
 * Unified entry for Web / Skill / CLI / schedule.
 */
export async function runOperationWorkflow(
  input: RunOperationWorkflowInput,
  store?: WorkflowStore,
): Promise<OperationRunResult> {
  ensureDefaultCapabilities();
  return runWithOpts(input, {
    store: store ?? getDefaultStore(),
    workflows: workflowRegistry,
    ignoreCutoff: Boolean(input.fixtureId) || process.env.COMPETITOR_MONITOR_IGNORE_CUTOFF === "1",
  });
}
