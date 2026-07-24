/**
 * Compile-time contract locks for OperationRun / runOperationWorkflow (task 1.1).
 */
import assert from "node:assert/strict";
import test from "node:test";
import type {
  OperationRun,
  OperationRunResult,
  OperationStep,
  RunOperationWorkflowInput,
  CapabilityDeclaration,
  ErrorClass,
} from "../../src/operations/types.ts";

type Expect<T extends true> = T;
type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

type _Mode = RunOperationWorkflowInput["mode"];
type _asserts = [Expect<Eq<_Mode, "observe">>];

test("operations contracts export expected shapes", () => {
  const run = {
    schemaVersion: 1,
    runId: "x",
    workflowId: "competitor-monitor-daily",
    shopId: "s",
    reportDate: "2026-07-17",
    trigger: "manual",
    mode: "observe",
    status: "created",
    force: false,
    createdAt: "",
    updatedAt: "",
    policyVersion: "observe-v1",
    configVersion: "1",
    warnings: [] as string[],
    dataSources: {},
    formalReportSelected: false,
  } satisfies OperationRun;

  const step = {
    id: "s1",
    dependsOn: [],
    idempotencyKey: "s1",
    capabilities: ["compass.read"],
    timeoutMs: 1,
    maxAttempts: 1,
    safeAfterCutoff: true,
    status: "pending",
    attempt: 0,
    artifacts: [],
  } satisfies OperationStep;

  const result = {
    runId: "x",
    status: "completed",
    warnings: [],
    steps: [],
    reusedExisting: false,
  } satisfies OperationRunResult;

  const cap = {
    id: "compass.read",
    kind: "read",
    description: "x",
  } satisfies CapabilityDeclaration;

  const errClass: ErrorClass = "policy_denied";
  assert.equal(run.mode, "observe");
  assert.equal(step.capabilities[0], "compass.read");
  assert.equal(result.status, "completed");
  assert.equal(cap.kind, "read");
  assert.equal(errClass, "policy_denied");
  void 0 as unknown as _asserts;
});
