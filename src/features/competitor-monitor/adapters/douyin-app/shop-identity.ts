/**
 * Shop identity补采状态机（provisional / confirmed / exhausted）.
 * Per formal reportDate: at most one attempt; max 3 consecutive formal days;
 * same-day resume/force/auxiliary does not re-count.
 */
import type { Shop, ShopIdentityStatus } from "../../domain/index.js";
import {
  canReactivateExhausted,
  type ExhaustedReactivationTrigger,
} from "../../rules/signals.js";

export const MAX_IDENTITY_ATTEMPT_DAYS = 3;

export type ShopIdentityAttemptOutcome =
  | { kind: "skip"; reason: string; shop: Shop }
  | { kind: "attempt"; shop: Shop; attemptDay: string }
  | { kind: "confirmed"; shop: Shop }
  | { kind: "exhausted"; shop: Shop };

function cloneShop(shop: Shop): Shop {
  return {
    ...shop,
    identityAttemptDays: [...shop.identityAttemptDays],
  };
}

/**
 * Decide whether a shop-identity补采 may run for this formal reportDate.
 * Does not mutate — returns the next shop state after recording the attempt day
 * when an attempt is allowed.
 */
export function planShopIdentityAttempt(
  shop: Shop,
  reportDate: string,
): ShopIdentityAttemptOutcome {
  const current = cloneShop(shop);

  if (current.identityStatus === "confirmed") {
    return { kind: "skip", reason: "already_confirmed", shop: current };
  }

  if (current.identityStatus === "exhausted") {
    return { kind: "skip", reason: "exhausted", shop: current };
  }

  // provisional
  if (current.identityAttemptDays.includes(reportDate)) {
    return { kind: "skip", reason: "same_day_already_attempted", shop: current };
  }

  if (current.identityAttemptDays.length >= MAX_IDENTITY_ATTEMPT_DAYS) {
    current.identityStatus = "exhausted";
    current.exhaustedReason = "identity_attempts_exhausted";
    return { kind: "exhausted", shop: current };
  }

  current.identityAttemptDays.push(reportDate);
  return { kind: "attempt", shop: current, attemptDay: reportDate };
}

/** Apply a successful shopId confirmation (audited upgrade). */
export function confirmShopIdentity(shop: Shop, shopId: string): Shop {
  return {
    ...cloneShop(shop),
    shopId,
    identityStatus: "confirmed",
    exhaustedReason: undefined,
  };
}

/**
 * After a failed attempt day was recorded via planShopIdentityAttempt,
 * flip to exhausted when consecutive attempt days hit the cap.
 */
export function finalizeFailedIdentityAttempt(shop: Shop): Shop {
  const next = cloneShop(shop);
  if (next.identityStatus === "confirmed") return next;
  if (next.identityAttemptDays.length >= MAX_IDENTITY_ATTEMPT_DAYS) {
    next.identityStatus = "exhausted";
    next.exhaustedReason = "identity_attempts_exhausted";
  } else {
    next.identityStatus = "provisional";
  }
  return next;
}

/**
 * Reactivate exhausted only with a valid trigger fingerprint.
 * New short links alone must NOT reset the counter (see shortLinkAppearedResetsExhausted).
 */
export function reactivateExhaustedShop(
  shop: Shop,
  trigger: ExhaustedReactivationTrigger,
): { ok: true; shop: Shop } | { ok: false; reason: string } {
  if (!canReactivateExhausted(shop.identityStatus, trigger)) {
    return { ok: false, reason: "reactivation_denied" };
  }
  return {
    ok: true,
    shop: {
      schemaVersion: 1,
      shopId: shop.shopId,
      shopName: shop.shopName,
      identityStatus: "provisional" as ShopIdentityStatus,
      identityAttemptDays: [],
    },
  };
}

export function createProvisionalShop(partial?: Partial<Shop>): Shop {
  return {
    schemaVersion: 1,
    shopId: partial?.shopId,
    shopName: partial?.shopName,
    identityStatus: "provisional",
    identityAttemptDays: partial?.identityAttemptDays ?? [],
    exhaustedReason: partial?.exhaustedReason,
  };
}
