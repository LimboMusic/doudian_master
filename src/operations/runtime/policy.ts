import type { CapabilityDeclaration, CapabilityId, CapabilityKind } from "../types.js";
import { makeError } from "./errors.js";
import type { AuditEvent } from "../types.js";

const registry = new Map<CapabilityId, CapabilityDeclaration>();

export function registerCapability(decl: CapabilityDeclaration): void {
  registry.set(decl.id, decl);
}

export function getCapability(id: CapabilityId): CapabilityDeclaration | undefined {
  return registry.get(id);
}

export function listCapabilities(): CapabilityDeclaration[] {
  return [...registry.values()];
}

/** Built-in capabilities for Gate A */
export function ensureDefaultCapabilities(): void {
  const defs: CapabilityDeclaration[] = [
    { id: "compass.read", kind: "read", description: "电商罗盘只读采集" },
    { id: "douyin-app.read", kind: "read", description: "抖音 Appium 只读采集" },
    { id: "xiaofeng-source.read", kind: "read", description: "晓风/1688 只读货源" },
    { id: "agent.annotate", kind: "read", description: "受约束 Agent 注释" },
    { id: "report.render", kind: "read", description: "渲染本地 HTML 报告" },
    { id: "store.write", kind: "read", description: "本地 Store 持久化（非平台写）" },
    { id: "edit-draft-goods", kind: "write", description: "编辑草稿商品" },
    { id: "set-direct-discount", kind: "write", description: "设置单品直降" },
    { id: "set-coupon-goods", kind: "write", description: "设置优惠券商品" },
    { id: "publish-goods", kind: "write", description: "发布商品" },
    { id: "adjust-price", kind: "write", description: "调价" },
    { id: "execute-rollback", kind: "write", description: "执行回退" },
  ];
  for (const d of defs) {
    if (!registry.has(d.id)) registerCapability(d);
  }
}

export type PolicyDecision =
  | { allowed: true }
  | {
      allowed: false;
      reason: string;
      audit: Omit<AuditEvent, "eventId" | "occurredAt">;
    };

/**
 * observe mode: reject any write capability (known or future undeclared write-shaped ids).
 * Undeclared capabilities that look like write Feature features are denied.
 */
export function checkObservePolicy(
  capabilityIds: CapabilityId[],
  ctx: { runId: string; stepId: string; mode: string },
): PolicyDecision {
  ensureDefaultCapabilities();
  if (ctx.mode !== "observe") {
    return {
      allowed: false,
      reason: `unsupported_mode:${ctx.mode}`,
      audit: {
        type: "policy_denied",
        runId: ctx.runId,
        stepId: ctx.stepId,
        payload: { mode: ctx.mode, reason: "only_observe_supported" },
      },
    };
  }

  for (const id of capabilityIds) {
    const decl = registry.get(id);
    const kind: CapabilityKind | "unknown" = decl?.kind ?? inferKind(id);
    if (kind === "write") {
      return {
        allowed: false,
        reason: `write_capability_denied:${id}`,
        audit: {
          type: "policy_denied",
          runId: ctx.runId,
          stepId: ctx.stepId,
          payload: {
            capabilityId: id,
            kind,
            reason: "observe_forbids_write_capability",
          },
        },
      };
    }
  }
  return { allowed: true };
}

function inferKind(id: CapabilityId): CapabilityKind {
  const writeHints = [
    "edit-",
    "set-",
    "publish",
    "adjust-",
    "execute-",
    "write",
    "create-",
    "delete-",
    "update-",
  ];
  const lower = String(id).toLowerCase();
  if (writeHints.some((h) => lower.includes(h))) return "write";
  return "read";
}

export function policyDenialError(reason: string) {
  return makeError("policy_denied", "observe_write_denied", reason, { retryable: false });
}
