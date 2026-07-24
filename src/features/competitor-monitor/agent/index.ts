import { createHash } from "node:crypto";
import type { AgentTaskKind, AgentTaskRecord } from "../domain/index.js";

export const AGENT_PROMPT_VERSION = "agent-prompt-v1";

export type AgentTaskSchema = {
  kind: AgentTaskKind;
  requiredEvidenceIds: boolean;
  allowedEnums?: Record<string, string[]>;
  numericBounds?: Record<string, { min?: number; max?: number }>;
};

export const AGENT_TASK_SCHEMAS: Record<AgentTaskKind, AgentTaskSchema> = {
  search_terms: {
    kind: "search_terms",
    requiredEvidenceIds: true,
    allowedEnums: { tone: ["neutral", "cautious", "positive"] },
  },
  image_sku: {
    kind: "image_sku",
    requiredEvidenceIds: true,
    allowedEnums: { match: ["strict_same", "similar", "needs_review", "excluded"] },
  },
  screenshot_explain: {
    kind: "screenshot_explain",
    requiredEvidenceIds: true,
  },
  recommendation_narrative: {
    kind: "recommendation_narrative",
    requiredEvidenceIds: true,
    allowedEnums: { stance: ["recommend", "watch", "avoid"] },
  },
};

export function hashAgentInput(input: unknown): string {
  return createHash("sha256").update(JSON.stringify(input)).digest("hex").slice(0, 16);
}

export type AgentOutput = {
  evidenceIds?: string[];
  enums?: Record<string, string>;
  numbers?: Record<string, number>;
  links?: string[];
  text?: string;
};

export function validateAgentOutput(
  kind: AgentTaskKind,
  output: unknown,
  allowedEvidenceIds: Set<string>,
): { ok: boolean; errors: string[]; value?: AgentOutput } {
  const schema = AGENT_TASK_SCHEMAS[kind];
  const errors: string[] = [];
  if (!output || typeof output !== "object") {
    return { ok: false, errors: ["output_not_object"] };
  }
  const o = output as AgentOutput;
  if (schema.requiredEvidenceIds) {
    if (!Array.isArray(o.evidenceIds) || !o.evidenceIds.length) {
      errors.push("missing_evidenceIds");
    } else {
      for (const id of o.evidenceIds) {
        if (!allowedEvidenceIds.has(id)) errors.push(`invalid_evidenceId:${id}`);
      }
    }
  }
  if (o.enums && schema.allowedEnums) {
    for (const [k, v] of Object.entries(o.enums)) {
      const allowed = schema.allowedEnums[k];
      if (allowed && !allowed.includes(v)) errors.push(`invalid_enum:${k}=${v}`);
    }
  }
  if (o.numbers && schema.numericBounds) {
    for (const [k, v] of Object.entries(o.numbers)) {
      const b = schema.numericBounds[k];
      if (!b) continue;
      if (b.min != null && v < b.min) errors.push(`number_below_min:${k}`);
      if (b.max != null && v > b.max) errors.push(`number_above_max:${k}`);
    }
  }
  if (o.links) {
    for (const link of o.links) {
      if (typeof link !== "string" || !/^https?:\/\//.test(link)) {
        errors.push(`invalid_link:${link}`);
      }
    }
  }
  return { ok: errors.length === 0, errors, value: o };
}

export type AgentExecutor = (input: {
  kind: AgentTaskKind;
  payload: unknown;
  signal: AbortSignal;
}) => Promise<unknown>;

/**
 * Run agent task with one retry on timeout/invalid; then degrade to unknown.
 */
export async function runBoundedAgentTask(opts: {
  kind: AgentTaskKind;
  payload: unknown;
  allowedEvidenceIds: Set<string>;
  executor: AgentExecutor;
  timeoutMs?: number;
}): Promise<AgentTaskRecord> {
  const inputHash = hashAgentInput(opts.payload);
  const timeoutMs = opts.timeoutMs ?? 15_000;
  let attempts = 0;
  let lastErrors: string[] = [];
  let lastOutput: unknown;

  for (let tryIndex = 0; tryIndex < 2; tryIndex++) {
    attempts++;
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), timeoutMs);
    try {
      const output = await opts.executor({
        kind: opts.kind,
        payload: opts.payload,
        signal: ac.signal,
      });
      clearTimeout(timer);
      lastOutput = output;
      const validation = validateAgentOutput(opts.kind, output, opts.allowedEvidenceIds);
      if (validation.ok) {
        return {
          schemaVersion: 1,
          taskId: `${opts.kind}-${inputHash}`,
          kind: opts.kind,
          promptVersion: AGENT_PROMPT_VERSION,
          inputHash,
          status: "ok",
          output: validation.value,
          validation: { ok: true, errors: [] },
          attempts,
        };
      }
      lastErrors = validation.errors;
    } catch (err) {
      clearTimeout(timer);
      lastErrors = [
        ac.signal.aborted
          ? "timeout"
          : err instanceof Error
            ? err.message
            : String(err),
      ];
    }
  }

  return {
    schemaVersion: 1,
    taskId: `${opts.kind}-${inputHash}`,
    kind: opts.kind,
    promptVersion: AGENT_PROMPT_VERSION,
    inputHash,
    status: "unknown",
    output: lastOutput ?? null,
    validation: { ok: false, errors: lastErrors },
    attempts,
  };
}
