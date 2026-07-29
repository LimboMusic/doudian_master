/**
 * Pure share-link identity helpers (no Appium).
 * First-hop 302 Location is scanned in memory only — never persist raw Location.
 */
import { normalizeShareUrl, SHARE_URL_SCHEMA_VERSION } from "../../domain/index.js";
import type { ShareCopyMethod } from "../../domain/index.js";

const ACCEPTED_ID_KEYS = new Set(["id", "product_id", "promotion_id"]);
const SHOP_ID_KEYS = [
  "shop_id",
  "shopId",
  "seller_id",
  "sellerId",
  "store_id",
  "storeId",
  "mall_id",
  "mallId",
  "sec_author_id",
  "sec_uid",
  "secuid",
];

export type ConfirmedProductIdentity = {
  productId: string;
  matchedIdFields: string[];
};

export function decodeClipboardPayload(raw: string | undefined | null): string {
  if (!raw) return "";
  try {
    const decoded = Buffer.from(raw, "base64").toString("utf8");
    return /v\.douyin\.com/i.test(decoded) ? decoded : raw;
  } catch {
    return raw;
  }
}

export function extractShortUrlFromClipboard(text: string): string {
  const match = text.match(/https:\/\/v\.douyin\.com\/[A-Za-z0-9_-]+\/?/i);
  if (!match) throw new Error("clipboard_missing_share_short_url");
  return match[0]!.endsWith("/") ? match[0]! : `${match[0]!}/`;
}

/**
 * Cross-check whitelist ID fields in a redirect Location (in-memory only).
 * Requires exactly one productId confirmed by ≥2 distinct keys.
 */
export function extractConfirmedProductId(
  location: string,
  shortUrl: string,
): ConfirmedProductIdentity {
  const byValue = new Map<string, Set<string>>();
  const visited = new Set<string>();

  function record(key: string, value: unknown): void {
    const normalized = String(value ?? "").trim();
    if (!ACCEPTED_ID_KEYS.has(key) || !/^\d{12,}$/.test(normalized)) return;
    if (!byValue.has(normalized)) byValue.set(normalized, new Set());
    byValue.get(normalized)!.add(key);
  }

  function scanObject(value: unknown, depth: number): void {
    if (depth > 6 || value == null || typeof value !== "object") return;
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      record(key, nested);
      if (typeof nested === "string") scanString(nested, depth + 1);
      else scanObject(nested, depth + 1);
    }
  }

  function scanUrl(value: string, depth: number): void {
    try {
      const url = new URL(value, shortUrl);
      for (const [key, nested] of url.searchParams) {
        record(key, nested);
        scanString(nested, depth + 1);
      }
    } catch {
      /* ignore */
    }
  }

  function scanString(value: string, depth = 0): void {
    if (depth > 6 || !value || visited.has(value)) return;
    visited.add(value);
    const candidates = [value];
    try {
      const decoded = decodeURIComponent(value);
      if (decoded !== value) candidates.push(decoded);
    } catch {
      /* ignore */
    }
    for (const candidate of candidates) {
      scanUrl(candidate, depth);
      try {
        scanObject(JSON.parse(candidate), depth);
      } catch {
        /* ignore */
      }
    }
  }

  scanUrl(location, 0);
  const confirmed = [...byValue.entries()].filter(([, keys]) => keys.size >= 2);
  if (confirmed.length !== 1) {
    throw new Error(`product_id_cross_check_failed:candidateCount=${confirmed.length}`);
  }
  const [productId, keys] = confirmed[0]!;
  return { productId, matchedIdFields: [...keys].sort() };
}

export type ConfirmedShopIdentity = {
  shopId: string;
  matchedFields: string[];
  shopIdSource: "numeric_shop_id" | "sec_author_id" | "ecom_track_secuid";
};

/**
 * Extract shop identity from a share-link first-hop Location (in-memory only).
 * Prefer numeric shop/seller/mall ids; fall back to Douyin sec_author_id / secuid.
 * Never invent ids from unrelated kol fields.
 *
 * Note: Douyin *store-page* share sheets currently omit「复制链接」; this path is fed by
 * *product* share redirects, which embed shop author ids (live-verified 2026-07-28).
 */
export function extractShopIdFromShareLocation(location: string): ConfirmedShopIdentity | null {
  const numericHits = new Map<string, Set<string>>();
  const secHits = new Map<string, Set<string>>();

  const consider = (key: string, value: unknown): void => {
    const k = key.trim();
    const v = String(value ?? "").trim();
    if (!v) return;
    const keyLower = k.toLowerCase();
    const isShopKey = SHOP_ID_KEYS.some((s) => keyLower === s.toLowerCase() || keyLower.endsWith(`.${s.toLowerCase()}`));
    if (!isShopKey) return;
    if (/^\d{6,}$/.test(v) && /shop|seller|store|mall/i.test(k)) {
      if (!numericHits.has(v)) numericHits.set(v, new Set());
      numericHits.get(v)!.add(k);
      return;
    }
    if (/^MS4wLjABAAAA[A-Za-z0-9_-]{10,}$/i.test(v) && /sec_author_id|sec_uid|secuid/i.test(k)) {
      if (!secHits.has(v)) secHits.set(v, new Set());
      secHits.get(v)!.add(k);
    }
  };

  const walk = (value: unknown, prefix: string, depth: number): void => {
    if (depth > 7 || value == null) return;
    if (typeof value === "string" || typeof value === "number") {
      consider(prefix, value);
      if (typeof value === "string") scanString(value, depth + 1);
      return;
    }
    if (typeof value !== "object") return;
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      const path = prefix ? `${prefix}.${key}` : key;
      consider(path, nested);
      walk(nested, path, depth + 1);
    }
  };

  const scanUrl = (value: string, depth: number): void => {
    try {
      const url = new URL(value);
      for (const [key, nested] of url.searchParams) {
        consider(key, nested);
        // Preserve parent param name so nested JSON keys become
        // ecom_share_track_params.secuid (not bare secuid).
        try {
          const parsed = JSON.parse(nested);
          if (parsed && typeof parsed === "object") {
            walk(parsed, key, depth + 1);
            continue;
          }
        } catch {
          /* not JSON */
        }
        scanString(nested, depth + 1);
      }
    } catch {
      /* ignore */
    }
  };

  const visited = new Set<string>();
  function scanString(value: string, depth = 0): void {
    if (depth > 7 || !value || visited.has(value)) return;
    visited.add(value);
    const candidates = [value];
    try {
      const decoded = decodeURIComponent(value);
      if (decoded !== value) candidates.push(decoded);
    } catch {
      /* ignore */
    }
    for (const candidate of candidates) {
      scanUrl(candidate, depth);
      try {
        walk(JSON.parse(candidate), "", depth);
      } catch {
        /* ignore */
      }
    }
  }

  scanUrl(location, 0);

  if (numericHits.size === 1) {
    const [shopId, keys] = [...numericHits.entries()][0]!;
    return {
      shopId,
      matchedFields: [...keys].sort(),
      shopIdSource: "numeric_shop_id",
    };
  }
  // Live probe 2026-07-28: top-level sec_author_id often tracks the share/author
  // side and collides across unrelated shops; ecom_share_track_params.secuid
  // differs per shop. Prefer the ecom track secuid when they disagree.
  const ecomTrack = [...secHits.entries()].filter(([, keys]) =>
    [...keys].some((k) => /ecom_share_track/i.test(k) && /secuid/i.test(k)),
  );
  if (ecomTrack.length === 1) {
    const [sec, keys] = ecomTrack[0]!;
    return {
      shopId: `secuid:${sec}`,
      matchedFields: [...keys].sort(),
      shopIdSource: "ecom_track_secuid",
    };
  }
  const authorOnly = [...secHits.entries()].filter(([, keys]) =>
    [...keys].some((k) => /(^|\.)sec_author_id$/i.test(k)),
  );
  if (authorOnly.length === 1 && ecomTrack.length === 0) {
    const [sec, keys] = authorOnly[0]!;
    return {
      shopId: `secuid:${sec}`,
      matchedFields: [...keys].sort(),
      shopIdSource: "sec_author_id",
    };
  }
  if (secHits.size === 1) {
    const [sec, keys] = [...secHits.entries()][0]!;
    const fromAuthor = [...keys].some((k) => /sec_author_id/i.test(k));
    return {
      shopId: `secuid:${sec}`,
      matchedFields: [...keys].sort(),
      shopIdSource: fromAuthor ? "sec_author_id" : "ecom_track_secuid",
    };
  }
  return null;
}

export type ShareIdentityResult = {
  identityStatus: "confirmed" | "provisional" | "unresolved";
  shareUrl: string;
  shareCode: string;
  productId?: string;
  matchedIdFields?: string[];
  copyMethod: ShareCopyMethod;
  capturedAt: string;
  /**
   * Shop id from share redirect when extractable (numeric shop/seller id or sec_author_id).
   * Null when Location lacks verified shop fields — never invent.
   */
  shopId: string | null;
  shopIdMatchedFields?: string[];
  shopIdSource?: "numeric_shop_id" | "sec_author_id" | "ecom_track_secuid";
  shareUrlSchemaVersion: typeof SHARE_URL_SCHEMA_VERSION;
};

export function buildShareIdentityResult(input: {
  shareUrlRaw: string;
  location?: string | null;
  copyMethod: ShareCopyMethod;
  capturedAt?: string;
}): ShareIdentityResult {
  const capturedAt = input.capturedAt ?? new Date().toISOString();
  const norm = normalizeShareUrl(input.shareUrlRaw);
  if (!norm.ok) {
    return {
      identityStatus: "unresolved",
      shareUrl: input.shareUrlRaw,
      shareCode: "",
      copyMethod: input.copyMethod,
      capturedAt,
      shopId: null,
      shareUrlSchemaVersion: SHARE_URL_SCHEMA_VERSION,
    };
  }

  const shopFromLocation = input.location ? extractShopIdFromShareLocation(input.location) : null;
  const shopFields = shopFromLocation
    ? {
        shopId: shopFromLocation.shopId,
        shopIdMatchedFields: shopFromLocation.matchedFields,
        shopIdSource: shopFromLocation.shopIdSource,
      }
    : { shopId: null as string | null };

  if (!input.location) {
    return {
      identityStatus: "provisional",
      shareUrl: norm.shareUrl,
      shareCode: norm.shareCode,
      copyMethod: input.copyMethod,
      capturedAt,
      ...shopFields,
      shareUrlSchemaVersion: SHARE_URL_SCHEMA_VERSION,
    };
  }

  try {
    const { productId, matchedIdFields } = extractConfirmedProductId(
      input.location,
      norm.shareUrl,
    );
    return {
      identityStatus: "confirmed",
      shareUrl: norm.shareUrl,
      shareCode: norm.shareCode,
      productId,
      matchedIdFields,
      copyMethod: input.copyMethod,
      capturedAt,
      ...shopFields,
      shareUrlSchemaVersion: SHARE_URL_SCHEMA_VERSION,
    };
  } catch {
    return {
      identityStatus: "provisional",
      shareUrl: norm.shareUrl,
      shareCode: norm.shareCode,
      copyMethod: input.copyMethod,
      capturedAt,
      ...shopFields,
      shareUrlSchemaVersion: SHARE_URL_SCHEMA_VERSION,
    };
  }
}

/** Fetch first-hop 302 Location without following redirects. Location stays in memory. */
export async function fetchFirstHopLocation(
  shareUrl: string,
  signal?: AbortSignal,
): Promise<string | null> {
  const response = await fetch(shareUrl, {
    redirect: "manual",
    signal: signal ?? AbortSignal.timeout(15_000),
    headers: { "user-agent": "Mozilla/5.0" },
  });
  if (response.status < 300 || response.status >= 400) return null;
  return response.headers.get("location");
}
