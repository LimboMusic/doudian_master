/**
 * Pure share-link identity helpers (no Appium).
 * First-hop 302 Location is scanned in memory only — never persist raw Location.
 */
import { normalizeShareUrl, SHARE_URL_SCHEMA_VERSION } from "../../domain/index.js";
import type { ShareCopyMethod } from "../../domain/index.js";

const ACCEPTED_ID_KEYS = new Set(["id", "product_id", "promotion_id"]);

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

export type ShareIdentityResult = {
  identityStatus: "confirmed" | "provisional" | "unresolved";
  shareUrl: string;
  shareCode: string;
  productId?: string;
  matchedIdFields?: string[];
  copyMethod: ShareCopyMethod;
  capturedAt: string;
  /** Always null until a verified shop identity path exists — never invent from kol_id. */
  shopId: null;
  shareUrlSchemaVersion: typeof SHARE_URL_SCHEMA_VERSION;
};

export function buildShareIdentityResult(input: {
  shareUrlRaw: string;
  location?: string | null;
  copyMethod: ShareCopyMethod;
  capturedAt?: string;
}): ShareIdentityResult {
  const norm = normalizeShareUrl(input.shareUrlRaw);
  if (!norm.ok) {
    return {
      identityStatus: "unresolved",
      shareUrl: input.shareUrlRaw,
      shareCode: "",
      copyMethod: input.copyMethod,
      capturedAt: input.capturedAt ?? new Date().toISOString(),
      shopId: null,
      shareUrlSchemaVersion: SHARE_URL_SCHEMA_VERSION,
    };
  }

  if (!input.location) {
    return {
      identityStatus: "provisional",
      shareUrl: norm.shareUrl,
      shareCode: norm.shareCode,
      copyMethod: input.copyMethod,
      capturedAt: input.capturedAt ?? new Date().toISOString(),
      shopId: null,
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
      capturedAt: input.capturedAt ?? new Date().toISOString(),
      shopId: null,
      shareUrlSchemaVersion: SHARE_URL_SCHEMA_VERSION,
    };
  } catch {
    return {
      identityStatus: "provisional",
      shareUrl: norm.shareUrl,
      shareCode: norm.shareCode,
      copyMethod: input.copyMethod,
      capturedAt: input.capturedAt ?? new Date().toISOString(),
      shopId: null,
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
