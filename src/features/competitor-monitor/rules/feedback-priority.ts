import { localDateDiffDays } from "../../../operations/runtime/time.js";
import type { Candidate, HumanReviewEvent } from "../domain/index.js";

export const FEEDBACK_PRIORITY_VERSION = "feedback-priority-v1";

/** Follow boosts deep-dive priority for 7 calendar days; max 2 of 5 slots. */
export const FOLLOW_VALID_DAYS = 7;
export const MAX_FOLLOW_DEEP_SLOTS = 2;

/** Insufficient evidence: prefer re-collect up to 3 consecutive days; never promote. */
export const INSUFFICIENT_RECOLLECT_DAYS = 3;

/** Exclude cools out of deep pool for 30 days. */
export const EXCLUDE_COOLDOWN_DAYS = 30;

export type FeedbackPriorityEffect = {
  candidateId: string;
  action: HumanReviewEvent["action"] | null;
  /** Higher = prefer earlier in deep-dive order (before hard-gate filtering). */
  sortBoost: number;
  /** Force out of deep-dive pool (still may appear in report watching/excluded). */
  blockDeepDive: boolean;
  /** Prefer evidence re-collection; never upgrades status to actionable. */
  preferRecollect: boolean;
  /** Count toward the max 2/5 follow slots when selecting deep dive. */
  countsAsFollowSlot: boolean;
  reasonCodes: string[];
  event?: HumanReviewEvent;
};

function latestEventPerCandidate(
  events: HumanReviewEvent[],
): Map<string, HumanReviewEvent> {
  const map = new Map<string, HumanReviewEvent>();
  const sorted = [...events].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  for (const e of sorted) {
    if (e.action === "ack_alert") continue;
    if (!map.has(e.candidateId)) map.set(e.candidateId, e);
  }
  return map;
}

function eventReportDate(occurredAt: string): string {
  // occurredAt is ISO; use UTC date as approximation — callers should prefer
  // Shanghai reportDate when available. For day diffs, YYYY-MM-DD of ISO date works
  // when events are written near Asia/Shanghai daytime.
  return occurredAt.slice(0, 10);
}

/**
 * Pure: map latest feedback → priority effects for a given reportDate.
 * Does NOT change hard-gate outcomes; only ordering / slot allocation.
 */
export function resolveFeedbackEffects(input: {
  events: HumanReviewEvent[];
  reportDate: string;
}): Map<string, FeedbackPriorityEffect> {
  const latest = latestEventPerCandidate(input.events);
  const out = new Map<string, FeedbackPriorityEffect>();

  for (const [candidateId, event] of latest) {
    const start = eventReportDate(event.occurredAt);
    const age = localDateDiffDays(start, input.reportDate);
    // If event is in the future relative to reportDate, treat as age 0.
    const days = start > input.reportDate ? 0 : age;

    const base: FeedbackPriorityEffect = {
      candidateId,
      action: event.action,
      sortBoost: 0,
      blockDeepDive: false,
      preferRecollect: false,
      countsAsFollowSlot: false,
      reasonCodes: [],
      event,
    };

    switch (event.action) {
      case "follow":
        if (days <= FOLLOW_VALID_DAYS) {
          base.sortBoost = 100;
          base.countsAsFollowSlot = true;
          base.reasonCodes.push("follow_active");
        } else {
          base.reasonCodes.push("follow_expired");
        }
        break;
      case "insufficient_evidence":
        if (days <= INSUFFICIENT_RECOLLECT_DAYS) {
          base.sortBoost = 80;
          base.preferRecollect = true;
          base.reasonCodes.push("insufficient_recollect");
        } else {
          base.reasonCodes.push("insufficient_recollect_expired");
        }
        break;
      case "exclude":
        if (days <= EXCLUDE_COOLDOWN_DAYS) {
          base.blockDeepDive = true;
          base.sortBoost = -100;
          base.reasonCodes.push("exclude_cooldown");
        } else {
          base.reasonCodes.push("exclude_cooldown_expired");
        }
        break;
      case "keep_watching":
        base.sortBoost = 10;
        base.reasonCodes.push("keep_watching");
        break;
      default:
        break;
    }
    out.set(candidateId, base);
  }
  return out;
}

/**
 * Order candidates for deep dive: follow slots first (cap 2), then recollect,
 * then remaining by original order. Excluded candidates are dropped from deep dive.
 * Hard-gate failures must still be filtered by caller before actionable Top5.
 */
export function orderCandidatesForDeepDive<T extends { candidateId: string }>(
  candidates: T[],
  effects: Map<string, FeedbackPriorityEffect>,
  maxDeep: number,
  maxFollowSlots = MAX_FOLLOW_DEEP_SLOTS,
): { ordered: T[]; followUsed: number; blocked: string[] } {
  const blocked: string[] = [];
  const follow: T[] = [];
  const recollect: T[] = [];
  const rest: T[] = [];

  for (const c of candidates) {
    const fx = effects.get(c.candidateId);
    if (fx?.blockDeepDive) {
      blocked.push(c.candidateId);
      continue;
    }
    if (fx?.countsAsFollowSlot) follow.push(c);
    else if (fx?.preferRecollect) recollect.push(c);
    else rest.push(c);
  }

  const followPick = follow.slice(0, maxFollowSlots);
  const followOverflow = follow.slice(maxFollowSlots);
  const ordered = [...followPick, ...recollect, ...followOverflow, ...rest].slice(
    0,
    maxDeep,
  );

  return { ordered, followUsed: followPick.length, blocked };
}

/**
 * Safety: feedback must never flip a hard-gate failure into actionable.
 * Call after decideCandidateStatus / evaluateHardGates.
 */
export function applyFeedbackWithoutBypassingGates(
  candidate: Candidate,
  effect: FeedbackPriorityEffect | undefined,
): Candidate {
  if (!effect) return candidate;
  if (candidate.hardGateFailures.length > 0) {
    return {
      ...candidate,
      reasonCodes: [
        ...candidate.reasonCodes,
        "feedback_cannot_bypass_hard_gates",
        ...effect.reasonCodes,
      ],
    };
  }
  if (effect.preferRecollect && candidate.status === "actionable_recommendation") {
    return {
      ...candidate,
      status: "watching",
      reasonCodes: [
        ...candidate.reasonCodes,
        "insufficient_evidence_blocks_promotion",
        ...effect.reasonCodes,
      ],
    };
  }
  if (effect.blockDeepDive && candidate.status === "actionable_recommendation") {
    return {
      ...candidate,
      status: "excluded",
      reasonCodes: [...candidate.reasonCodes, ...effect.reasonCodes],
    };
  }
  return {
    ...candidate,
    reasonCodes: [...candidate.reasonCodes, ...effect.reasonCodes],
  };
}
