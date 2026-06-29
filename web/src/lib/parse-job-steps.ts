import {
  JOB_STEP_ANCHOR,
  XF_LOW_GOODS_UI_FEATURE_ID,
  type JobStepPayload,
  type XfLowGoodsStepId,
} from "@repo/src/features/xf-ali-find-low-goods/ui-pipeline";
import {
  SET_DIRECT_DISCOUNT_UI_FEATURE_ID,
  type SetDirectDiscountStepPayload,
  type SetDirectDiscountStepId,
} from "@repo/src/features/set-direct-discount/ui-pipeline";
import {
  SET_COUPON_GOODS_UI_FEATURE_ID,
  type SetCouponGoodsStepPayload,
  type SetCouponGoodsStepId,
} from "@repo/src/features/set-coupon-goods/ui-pipeline";
import {
  EDIT_DRAFT_GOODS_UI_FEATURE_ID,
  type EditDraftGoodsProcessItemMeta,
  type EditDraftGoodsStateSnapshotMeta,
  type EditDraftGoodsStepPayload,
  type EditDraftGoodsStepId,
} from "@repo/src/features/edit-draft-goods/ui-pipeline";

// ── xf-ali-find-low-goods ─────────────────────────────────────────────────

export type XfLowGoodsProgressFold = Partial<Record<XfLowGoodsStepId, JobStepPayload>>;

export function tryParseJobStepLine(line: string): JobStepPayload | null {
  const idx = line.indexOf(JOB_STEP_ANCHOR);
  if (idx === -1) return null;
  const jsonPart = line.slice(idx + JOB_STEP_ANCHOR.length).trim();
  if (!jsonPart) return null;
  try {
    const o = JSON.parse(jsonPart) as JobStepPayload;
    if (o.featureId !== XF_LOW_GOODS_UI_FEATURE_ID || typeof o.stepId !== "string" || typeof o.phase !== "string") {
      return null;
    }
    return o;
  } catch {
    return null;
  }
}

/** 解析完整日志（历史回放 / 全量重算） */
export function parseJobStepLines(fullText: string): JobStepPayload[] {
  const lines = fullText.split(/\r?\n/);
  const out: JobStepPayload[] = [];
  for (const raw of lines) {
    const p = tryParseJobStepLine(raw.replace(/\r$/, ""));
    if (p) out.push(p);
  }
  return out;
}

export function foldJobStepEvents(events: JobStepPayload[]): XfLowGoodsProgressFold {
  const fold: XfLowGoodsProgressFold = {};
  for (const e of events) {
    fold[e.stepId] = e;
  }
  return fold;
}

export function parseLogToFold(log: string): XfLowGoodsProgressFold {
  return foldJobStepEvents(parseJobStepLines(log));
}

export function mergeProgressFold(prev: XfLowGoodsProgressFold, events: JobStepPayload[]): XfLowGoodsProgressFold {
  if (events.length === 0) return prev;
  const next = { ...prev };
  for (const e of events) {
    next[e.stepId] = e;
  }
  return next;
}

/** SSE 按块追加时的行缓冲，避免半行 JSON */
export function createJobStepLineParser(): {
  reset: () => void;
  push: (chunk: string) => JobStepPayload[];
  flush: () => JobStepPayload[];
} {
  let buf = "";
  return {
    reset() {
      buf = "";
    },
    push(chunk: string): JobStepPayload[] {
      buf += chunk;
      const parts = buf.split("\n");
      buf = parts.pop() ?? "";
      const found: JobStepPayload[] = [];
      for (const line of parts) {
        const p = tryParseJobStepLine(line.replace(/\r$/, ""));
        if (p) found.push(p);
      }
      return found;
    },
    flush(): JobStepPayload[] {
      const line = buf.replace(/\r$/, "");
      buf = "";
      const p = tryParseJobStepLine(line);
      return p ? [p] : [];
    },
  };
}

// ── set-direct-discount ───────────────────────────────────────────────────

export type SetDirectDiscountProgressFold = Partial<Record<SetDirectDiscountStepId, SetDirectDiscountStepPayload>>;

function tryParseDirectDiscountLine(line: string): SetDirectDiscountStepPayload | null {
  const idx = line.indexOf(JOB_STEP_ANCHOR);
  if (idx === -1) return null;
  const jsonPart = line.slice(idx + JOB_STEP_ANCHOR.length).trim();
  if (!jsonPart) return null;
  try {
    const o = JSON.parse(jsonPart) as SetDirectDiscountStepPayload;
    if (o.featureId !== SET_DIRECT_DISCOUNT_UI_FEATURE_ID || typeof o.stepId !== "string" || typeof o.phase !== "string") {
      return null;
    }
    return o;
  } catch {
    return null;
  }
}

export function parseLogToDirectDiscountFold(log: string): SetDirectDiscountProgressFold {
  const fold: SetDirectDiscountProgressFold = {};
  for (const raw of log.split(/\r?\n/)) {
    const p = tryParseDirectDiscountLine(raw.replace(/\r$/, ""));
    if (p) fold[p.stepId] = p;
  }
  return fold;
}

export function mergeDirectDiscountFold(
  prev: SetDirectDiscountProgressFold,
  events: SetDirectDiscountStepPayload[],
): SetDirectDiscountProgressFold {
  if (events.length === 0) return prev;
  const next = { ...prev };
  for (const e of events) next[e.stepId] = e;
  return next;
}

export function createDirectDiscountLineParser(): {
  reset: () => void;
  push: (chunk: string) => SetDirectDiscountStepPayload[];
  flush: () => SetDirectDiscountStepPayload[];
} {
  let buf = "";
  return {
    reset() { buf = ""; },
    push(chunk: string): SetDirectDiscountStepPayload[] {
      buf += chunk;
      const parts = buf.split("\n");
      buf = parts.pop() ?? "";
      const found: SetDirectDiscountStepPayload[] = [];
      for (const line of parts) {
        const p = tryParseDirectDiscountLine(line.replace(/\r$/, ""));
        if (p) found.push(p);
      }
      return found;
    },
    flush(): SetDirectDiscountStepPayload[] {
      const line = buf.replace(/\r$/, "");
      buf = "";
      const p = tryParseDirectDiscountLine(line);
      return p ? [p] : [];
    },
  };
}

// ── set-coupon-goods ──────────────────────────────────────────────────────

export type SetCouponGoodsProgressFold = Partial<Record<SetCouponGoodsStepId, SetCouponGoodsStepPayload>>;

function tryParseCouponGoodsLine(line: string): SetCouponGoodsStepPayload | null {
  const idx = line.indexOf(JOB_STEP_ANCHOR);
  if (idx === -1) return null;
  const jsonPart = line.slice(idx + JOB_STEP_ANCHOR.length).trim();
  if (!jsonPart) return null;
  try {
    const o = JSON.parse(jsonPart) as SetCouponGoodsStepPayload;
    if (o.featureId !== SET_COUPON_GOODS_UI_FEATURE_ID || typeof o.stepId !== "string" || typeof o.phase !== "string") {
      return null;
    }
    return o;
  } catch {
    return null;
  }
}

export function parseLogToCouponGoodsFold(log: string): SetCouponGoodsProgressFold {
  const fold: SetCouponGoodsProgressFold = {};
  for (const raw of log.split(/\r?\n/)) {
    const p = tryParseCouponGoodsLine(raw.replace(/\r$/, ""));
    if (p) fold[p.stepId] = p;
  }
  return fold;
}

export function mergeCouponGoodsFold(
  prev: SetCouponGoodsProgressFold,
  events: SetCouponGoodsStepPayload[],
): SetCouponGoodsProgressFold {
  if (events.length === 0) return prev;
  const next = { ...prev };
  for (const e of events) next[e.stepId] = e;
  return next;
}

export function createCouponGoodsLineParser(): {
  reset: () => void;
  push: (chunk: string) => SetCouponGoodsStepPayload[];
  flush: () => SetCouponGoodsStepPayload[];
} {
  let buf = "";
  return {
    reset() { buf = ""; },
    push(chunk: string): SetCouponGoodsStepPayload[] {
      buf += chunk;
      const parts = buf.split("\n");
      buf = parts.pop() ?? "";
      const found: SetCouponGoodsStepPayload[] = [];
      for (const line of parts) {
        const p = tryParseCouponGoodsLine(line.replace(/\r$/, ""));
        if (p) found.push(p);
      }
      return found;
    },
    flush(): SetCouponGoodsStepPayload[] {
      const line = buf.replace(/\r$/, "");
      buf = "";
      const p = tryParseCouponGoodsLine(line);
      return p ? [p] : [];
    },
  };
}

// ── edit-draft-goods ──────────────────────────────────────────────────────

export type EditDraftGoodsProgressFold = Partial<Record<EditDraftGoodsStepId, EditDraftGoodsStepPayload>> & {
  batchSnapshot?: EditDraftGoodsStateSnapshotMeta;
  batchItems?: EditDraftGoodsProcessItemMeta[];
};

function applyEditDraftGoodsEvent(fold: EditDraftGoodsProgressFold, p: EditDraftGoodsStepPayload): EditDraftGoodsProgressFold {
  if (p.stepId === "state_snapshot" && p.meta) {
    return {
      ...fold,
      batchSnapshot: p.meta as unknown as EditDraftGoodsStateSnapshotMeta,
    };
  }
  if (p.stepId === "process_item" && p.meta) {
    const item = p.meta as unknown as EditDraftGoodsProcessItemMeta;
    const prev = fold.batchItems ?? [];
    const key = `${item.productId}:${item.current}`;
    const filtered = prev.filter((x) => `${x.productId}:${x.current}` !== key);
    return {
      ...fold,
      batchItems: [...filtered, item],
    };
  }
  return { ...fold, [p.stepId]: p };
}

function tryParseEditDraftGoodsLine(line: string): EditDraftGoodsStepPayload | null {
  const idx = line.indexOf(JOB_STEP_ANCHOR);
  if (idx === -1) return null;
  const jsonPart = line.slice(idx + JOB_STEP_ANCHOR.length).trim();
  if (!jsonPart) return null;
  try {
    const o = JSON.parse(jsonPart) as EditDraftGoodsStepPayload;
    if (o.featureId !== EDIT_DRAFT_GOODS_UI_FEATURE_ID || typeof o.stepId !== "string" || typeof o.phase !== "string") {
      return null;
    }
    return o;
  } catch {
    return null;
  }
}

export function parseLogToEditDraftGoodsFold(log: string): EditDraftGoodsProgressFold {
  let fold: EditDraftGoodsProgressFold = {};
  for (const raw of log.split(/\r?\n/)) {
    const p = tryParseEditDraftGoodsLine(raw.replace(/\r$/, ""));
    if (p) fold = applyEditDraftGoodsEvent(fold, p);
  }
  return fold;
}

export function mergeEditDraftGoodsFold(
  prev: EditDraftGoodsProgressFold,
  events: EditDraftGoodsStepPayload[],
): EditDraftGoodsProgressFold {
  if (events.length === 0) return prev;
  let next = prev;
  for (const e of events) next = applyEditDraftGoodsEvent(next, e);
  return next;
}

export function createEditDraftGoodsLineParser(): {
  reset: () => void;
  push: (chunk: string) => EditDraftGoodsStepPayload[];
  flush: () => EditDraftGoodsStepPayload[];
} {
  let buf = "";
  return {
    reset() { buf = ""; },
    push(chunk: string): EditDraftGoodsStepPayload[] {
      buf += chunk;
      const parts = buf.split("\n");
      buf = parts.pop() ?? "";
      const found: EditDraftGoodsStepPayload[] = [];
      for (const line of parts) {
        const p = tryParseEditDraftGoodsLine(line.replace(/\r$/, ""));
        if (p) found.push(p);
      }
      return found;
    },
    flush(): EditDraftGoodsStepPayload[] {
      const line = buf.replace(/\r$/, "");
      buf = "";
      const p = tryParseEditDraftGoodsLine(line);
      return p ? [p] : [];
    },
  };
}
