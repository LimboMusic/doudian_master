/**
 * Structured Douyin / Appium adapter for competitor-monitor (Tracer 3 / 4.1).
 * Read-only: share identity, shop provisional补采 state machine, product snapshot shaping.
 */
import { DOMAIN_SCHEMA_VERSION, SHARE_URL_SCHEMA_VERSION } from "../../domain/index.js";
import type { ProductSnapshot, Shop } from "../../domain/index.js";
import { shanghaiReportDate } from "../../../../operations/runtime/time.js";
import {
  collectShareLink,
  type CollectShareLinkInput,
} from "./share-collect.js";
import type { ShareIdentityResult } from "./identity.js";
import {
  confirmShopIdentity,
  createProvisionalShop,
  finalizeFailedIdentityAttempt,
  planShopIdentityAttempt,
} from "./shop-identity.js";

export type DouyinAdapterResult = {
  sourceStatus: "available" | "degraded" | "unavailable";
  identity: ShareIdentityResult;
  shop: Shop;
  snapshot?: ProductSnapshot;
  warnings: string[];
  /** True when identity attempt day was newly recorded */
  identityAttemptRecorded: boolean;
};

export type RefreshShareExecuteCtx = {
  signal: AbortSignal;
  onPartial?: (frag: {
    type: "clipboard_fragment" | "redirect" | "page_fragment";
    raw: string;
  }) => void | Promise<void>;
};

/**
 * Default executor for `requestRefreshShareLink` — uses fixture unless live mode env set.
 * Does not rewrite historical reports; caller persists new evidence version only.
 */
export async function executeRefreshShareLinkCollect(opts: {
  candidateId: string;
  expectedTitle?: string;
  mode?: "fixture" | "live";
  signal: AbortSignal;
  onPartial?: RefreshShareExecuteCtx["onPartial"];
}): Promise<{ shareUrl: string; productId?: string }> {
  const identity = await collectShareLink({
    candidateId: opts.candidateId,
    expectedTitle: opts.expectedTitle,
    mode: opts.mode,
    signal: opts.signal,
    onPartial: opts.onPartial,
  });
  if (!identity.shareUrl || identity.identityStatus === "unresolved") {
    throw new Error("share_link_refresh_failed:unresolved_identity");
  }
  return {
    shareUrl: identity.shareUrl,
    productId: identity.productId ?? opts.candidateId,
  };
}

export async function collectDouyinProductIdentity(opts: {
  candidateId: string;
  title?: string;
  reportDate?: string;
  shop?: Shop;
  mode?: "fixture" | "live";
  signal?: AbortSignal;
  onPartial?: CollectShareLinkInput["onPartial"];
  existingIdentity?: ShareIdentityResult;
}): Promise<DouyinAdapterResult> {
  const reportDate = opts.reportDate ?? shanghaiReportDate();
  const warnings: string[] = [];
  let shop = opts.shop ?? createProvisionalShop();
  let identityAttemptRecorded = false;

  const plan = planShopIdentityAttempt(shop, reportDate);
  if (plan.kind === "skip") {
    warnings.push(`shop_identity_skip:${plan.reason}`);
    shop = plan.shop;
  } else if (plan.kind === "exhausted") {
    warnings.push("shop_identity_exhausted");
    shop = plan.shop;
  } else {
    shop = plan.shop;
    identityAttemptRecorded = true;
  }

  let identity: ShareIdentityResult;
  try {
    identity = opts.existingIdentity ?? await collectShareLink({
      candidateId: opts.candidateId,
      expectedTitle: opts.title,
      mode: opts.mode,
      signal: opts.signal,
      onPartial: opts.onPartial,
    });
  } catch (err) {
    if (identityAttemptRecorded) {
      shop = finalizeFailedIdentityAttempt(shop);
    }
    return {
      sourceStatus: "unavailable",
      identity: {
        identityStatus: "unresolved",
        shareUrl: "",
        shareCode: "",
        copyMethod: "unknown",
        capturedAt: new Date().toISOString(),
        shopId: null,
        shareUrlSchemaVersion: SHARE_URL_SCHEMA_VERSION,
      },
      shop,
      warnings: [
        ...warnings,
        `douyin_collect_failed:${err instanceof Error ? err.message : String(err)}`,
      ],
      identityAttemptRecorded,
    };
  }

  // Prefer share-derived shop id when Location exposed verified shop fields.
  if (identityAttemptRecorded) {
    if (identity.shopId) {
      shop = confirmShopIdentity(shop, identity.shopId);
      warnings.push(`shop_id_from_share:${identity.shopIdSource ?? "share"}`);
    } else {
      shop = finalizeFailedIdentityAttempt(shop);
      warnings.push("shop_id_unresolved_keep_provisional");
    }
  }

  const productId = identity.productId ?? opts.candidateId;
  const snapshot: ProductSnapshot | undefined =
    identity.shareUrl && identity.identityStatus !== "unresolved"
      ? {
          schemaVersion: DOMAIN_SCHEMA_VERSION,
          snapshotId: `douyin-${productId}-${reportDate}`,
          productId,
          shop,
          reportDate,
          capturedAt: identity.capturedAt,
          role: "auxiliary",
          source: "douyin-app",
          title: opts.title ?? productId,
          salesRange: { lower: null, upper: null },
          shareUrlSchemaVersion: SHARE_URL_SCHEMA_VERSION,
          shareUrl: identity.shareUrl,
          shareCode: identity.shareCode,
          matchedIdFields: identity.matchedIdFields,
          copyMethod: identity.copyMethod,
          schemaWindowKey: "douyin-share-v1",
        }
      : undefined;

  return {
    sourceStatus: identity.identityStatus === "confirmed" ? "available" : "degraded",
    identity,
    shop,
    snapshot,
    warnings,
    identityAttemptRecorded,
  };
}

export {
  collectShareLink,
  collectShareLinkFixture,
  collectShareLinkLive,
  collectShareLinkLiveFromDriver,
} from "./share-collect.js";
export {
  buildShareIdentityResult,
  extractConfirmedProductId,
  extractShopIdFromShareLocation,
  extractShortUrlFromClipboard,
  decodeClipboardPayload,
  fetchFirstHopLocation,
  type ShareIdentityResult,
} from "./identity.js";
export { parsePackageFromPageSource } from "./foreground.js";
export {
  planShopIdentityAttempt,
  confirmShopIdentity,
  finalizeFailedIdentityAttempt,
  reactivateExhaustedShop,
  createProvisionalShop,
  MAX_IDENTITY_ATTEMPT_DAYS,
} from "./shop-identity.js";
