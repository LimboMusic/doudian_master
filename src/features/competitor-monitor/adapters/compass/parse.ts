/**
 * Parse Compass API / captured JSON into domain-friendly structures.
 * Never invent midpoints from sales intervals.
 */
import type { ProductSnapshot, SalesRange } from "../../domain/index.js";
import { DOMAIN_SCHEMA_VERSION, SHARE_URL_SCHEMA_VERSION } from "../../domain/index.js";
import {
  type CompassWindowKey,
  schemaWindowKey,
  DEFAULT_COMPASS_ENDPOINT_CONTRACT,
} from "./contract.js";

export type CompassSourceStatus = "available" | "degraded" | "unavailable" | "credential_expired";

export type ParsedRankRow = {
  productId: string;
  title: string;
  rank: number | null;
  salesRange: SalesRange;
  payRange?: SalesRange;
  shopName?: string;
  priceBand?: string;
  rawKeys: string[];
};

export type ParsedSearchTerm = {
  term: string;
  window: CompassWindowKey;
  searchLift: boolean;
  exposureLower: number | null;
  evidenceNote: string;
};

export type ParsedOwnShopMetric = {
  productId: string;
  title?: string;
  orderCount: number | null;
  payAmountFen: number | null;
  window: CompassWindowKey;
};

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function dig(obj: unknown, path: string): unknown {
  const parts = path.split(".");
  let cur: unknown = obj;
  for (const p of parts) {
    const r = asRecord(cur);
    if (!r) return undefined;
    cur = r[p];
  }
  return cur;
}

/** Parse labels like `100-250`, `100–250`, `100+`, `1000+` into bounds (never midpoint). */
export function parseIntervalLabel(raw: unknown): SalesRange {
  if (raw == null) return { lower: null, upper: null };
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return { lower: raw, upper: raw, unit: "count", raw: String(raw) };
  }
  // Compass value_range objects: { value_range: [{ value }, { value }] }
  if (typeof raw === "object") {
    const o = raw as Record<string, unknown>;
    if (Array.isArray(o.value_range) && o.value_range.length) {
      const nums = o.value_range
        .map((x) => {
          const r = asRecord(x);
          return r && typeof r.value === "number" ? r.value : null;
        })
        .filter((n): n is number => n != null);
      if (nums.length >= 2) {
        return {
          lower: Math.min(nums[0]!, nums[1]!),
          upper: Math.max(nums[0]!, nums[1]!),
          unit: "interval_label",
          raw: `${Math.min(nums[0]!, nums[1]!)}-${Math.max(nums[0]!, nums[1]!)}`,
        };
      }
      if (nums.length === 1) {
        return { lower: nums[0]!, upper: nums[0]!, unit: "count", raw: String(nums[0]) };
      }
    }
    if (typeof o.value === "number") {
      return { lower: o.value, upper: o.value, unit: "count", raw: String(o.value) };
    }
  }
  const s = String(raw).replace(/,/g, "").trim();
  if (!s) return { lower: null, upper: null, raw: s };
  const range = s.match(/^(\d+(?:\.\d+)?)\s*[-–~～]\s*(\d+(?:\.\d+)?)/);
  if (range) {
    return {
      lower: Number(range[1]),
      upper: Number(range[2]),
      raw: s,
      unit: "interval_label",
    };
  }
  const plus = s.match(/^(\d+(?:\.\d+)?)\s*\+/);
  if (plus) {
    return { lower: Number(plus[1]), upper: null, raw: s, unit: "interval_label" };
  }
  const single = s.match(/^(\d+(?:\.\d+)?)/);
  if (single) {
    return { lower: Number(single[1]), upper: Number(single[1]), raw: s, unit: "count" };
  }
  return { lower: null, upper: null, raw: s, unit: "interval_label" };
}

function firstString(row: Record<string, unknown>, keys: string[]): string | undefined {
  for (const k of keys) {
    const v = row[k] ?? dig(row, k);
    if (v != null && String(v).trim()) return String(v).trim();
  }
  return undefined;
}

function firstNumber(row: Record<string, unknown>, keys: string[]): number | null {
  for (const k of keys) {
    const v = row[k] ?? dig(row, k);
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (typeof v === "string" && v.trim() && !Number.isNaN(Number(v))) return Number(v);
  }
  return null;
}

function normalizeProductId(raw: string): string {
  // data-row-key often "123456_0" → take stable prefix
  const m = raw.match(/^(\d{5,})/);
  return m ? m[1]! : raw;
}

export function extractProductId(row: Record<string, unknown>): string | null {
  const nested = asRecord(row.product_info);
  if (nested) {
    for (const k of ["id", "product_id", "productId"]) {
      if (nested[k] != null && String(nested[k]).trim()) {
        return normalizeProductId(String(nested[k]).trim());
      }
    }
  }
  // Own-shop cell_info.product_info style
  const cell = asRecord(row.cell_info);
  const cellProduct = cell ? asRecord(cell.product_info) ?? asRecord(cell.product) : null;
  if (cellProduct) {
    const idVal =
      dig(cellProduct, "product_info_index_values.index_values.value.value_str") ??
      dig(cellProduct, "product_id") ??
      cellProduct.id;
    if (idVal != null && String(idVal).trim()) return normalizeProductId(String(idVal).trim());
  }
  for (const k of DEFAULT_COMPASS_ENDPOINT_CONTRACT.productIdFieldCandidates) {
    const v = row[k] ?? dig(row, k);
    if (v != null && String(v).trim()) return normalizeProductId(String(v).trim());
  }
  return null;
}

/** Walk common list containers in Compass JSON payloads. */
export function extractListRows(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) {
    return payload.map(asRecord).filter(Boolean) as Record<string, unknown>[];
  }
  const root = asRecord(payload);
  if (!root) return [];
  const candidates = [
    root.data,
    dig(root, "data.list"),
    dig(root, "data.rows"),
    dig(root, "data.items"),
    dig(root, "data.data"),
    dig(root, "data.data_result"),
    dig(root, "data.module_data.info_list.compass_general_table_value.data"),
    dig(root, "data.card_list"),
    dig(root, "data.product_list"),
    root.list,
    root.rows,
    root.items,
  ];
  for (const c of candidates) {
    if (Array.isArray(c) && c.length) {
      return c.map(asRecord).filter(Boolean) as Record<string, unknown>[];
    }
  }
  // Own-shop: data is a numeric-key object that is array-like
  if (Array.isArray(root.data)) {
    return root.data.map(asRecord).filter(Boolean) as Record<string, unknown>[];
  }
  return [];
}

export function parseRankRows(payload: unknown): ParsedRankRow[] {
  const rows = extractListRows(payload);
  const out: ParsedRankRow[] = [];
  for (const row of rows) {
    const productId = extractProductId(row);
    if (!productId) continue;
    const info = asRecord(row.product_info) ?? {};
    const salesRaw =
      row.pay_combo_cnt ??
      row.pay_cnt ??
      firstString(row, [
        "payCnt",
        "sale_cnt",
        "saleCnt",
        "成交件数",
        "sales",
        "sales_range",
        "salesRange",
      ]);
    const rank =
      firstNumber(info, ["rank", "index", "ranking"]) ??
      firstNumber(row, ["rank", "index", "ranking", "排名"]);
    const shopList = Array.isArray(info.shop_list) ? info.shop_list : [];
    const shop0 = asRecord(shopList[0]);
    out.push({
      productId,
      title:
        firstString(info, ["name", "product_name", "productName", "title"]) ??
        firstString(row, ["product_name", "productName", "title", "name", "商品名称"]) ??
        `product-${productId}`,
      rank,
      salesRange: parseIntervalLabel(salesRaw),
      payRange: parseIntervalLabel(
        row.new_pay_amt ?? row.pay_amt ?? firstString(row, ["payAmt", "gmv"]),
      ),
      shopName:
        firstString(shop0 ?? {}, ["shop_name", "shopName", "name"]) ??
        firstString(asRecord(row.shop_info) ?? {}, ["shop_name", "shopName", "name"]) ??
        firstString(row, ["shop_name", "shopName", "店铺名称", "author_name"]),
      priceBand: firstString(info, ["price_bin", "priceBand", "price"]) ??
        firstString(row, ["price_bin", "priceBand", "价格带", "price"]),
      rawKeys: Object.keys(row),
    });
  }
  return out;
}

function cellIndexValue(cellInfo: Record<string, unknown>, indexName: string): unknown {
  const block = asRecord(cellInfo[indexName]);
  if (!block) return undefined;
  // Simple cell: { value: { value_str | value } }
  const direct = asRecord(block.value);
  if (direct) {
    if (direct.value_str != null) return direct.value_str;
    if (direct.value != null) return direct.value;
  }
  // Nested *index_values.index_values.value
  for (const v of Object.values(block)) {
    const inner = asRecord(v);
    if (!inner) continue;
    const iv = asRecord(inner.index_values);
    if (iv) {
      const value = asRecord(iv.value);
      if (value?.value != null) return value.value;
      if (value?.value_str != null) return value.value_str;
      if (typeof iv.value === "number" || typeof iv.value === "string") return iv.value;
    }
    const nestedVal = asRecord(inner.value);
    if (nestedVal?.value_str != null) return nestedVal.value_str;
    if (nestedVal?.value != null) return nestedVal.value;
  }
  return undefined;
}

export function parseSearchTerms(
  payload: unknown,
  window: CompassWindowKey = "7d",
): ParsedSearchTerm[] {
  const rows = extractListRows(payload);
  return rows
    .map((row) => {
      const cell = asRecord(row.cell_info);
      const termFromCell = cell
        ? String(cellIndexValue(cell, "query") ?? cellIndexValue(cell, "search_word") ?? "")
        : "";
      const term =
        termFromCell ||
        firstString(row, [
          "query",
          "word",
          "search_word",
          "searchWord",
          "term",
          "keyword",
          "搜索词",
        ]);
      if (!term) return null;
      const growthRaw = cell
        ? cellIndexValue(cell, "search_ucnt")
        : firstNumber(row, ["search_uv_rate", "growth", "环比", "search_uv_ratio"]);
      const growthNum =
        typeof growthRaw === "number"
          ? growthRaw
          : firstNumber(row, ["search_uv_rate", "growth"]) ?? 0;
      // Treat presence of positive out_period_ratio on search_ucnt as lift when available
      let searchLift = growthNum > 0;
      if (cell) {
        const showBlock = asRecord(cell.search_ucnt);
        const nested = showBlock
          ? Object.values(showBlock)
              .map(asRecord)
              .find((x) => x && asRecord(x.index_values))
          : null;
        const ratio = nested
          ? asRecord(asRecord(nested.index_values)?.out_period_ratio)?.value
          : null;
        if (typeof ratio === "number") searchLift = ratio > 0;
      }
      return {
        term,
        window,
        searchLift,
        exposureLower: parseIntervalLabel(
          cell
            ? cellIndexValue(cell, "search_show_ucnt")
            : firstString(row, ["search_show_ucnt", "曝光人数", "show_uv"]),
        ).lower,
        evidenceNote: "compass_search_term",
      } satisfies ParsedSearchTerm;
    })
    .filter(Boolean) as ParsedSearchTerm[];
}

export function parseOwnShopMetrics(
  payload: unknown,
  window: CompassWindowKey = "1d",
): ParsedOwnShopMetric[] {
  const rows = extractListRows(payload);
  return rows
    .map((row) => {
      const cell = asRecord(row.cell_info);
      let productId = extractProductId(row);
      let title: string | undefined;
      let orderCount: number | null = null;
      let payAmountFen: number | null = null;

      if (cell) {
        const prodBlock = asRecord(cell.product_info);
        if (prodBlock) {
          const idVal =
            dig(prodBlock, "product_id_value.value.value_str") ??
            dig(prodBlock, "product_id_value.value.value") ??
            dig(prodBlock, "product_info_index_values.index_values.extra_value.product_id");
          if (idVal != null) productId = normalizeProductId(String(idVal));
          const maybeTitle =
            dig(prodBlock, "product_name_value.value.value_str") ??
            dig(prodBlock, "product_info_index_values.index_values.value.value_str");
          if (maybeTitle != null) title = String(maybeTitle);
        }
        const payCnt = cellIndexValue(cell, "pay_cnt") ?? cellIndexValue(cell, "pay_combo_cnt");
        if (typeof payCnt === "number") orderCount = payCnt;
        const payAmt = cellIndexValue(cell, "pay_amt");
        if (typeof payAmt === "number") {
          // Compass own-shop pay_amt appears to be in yuan (e.g. 7080)
          payAmountFen = Math.round(payAmt * 100);
        }
      }

      if (!productId) {
        productId = firstString(row, ["product_id", "productId"]) ?? null;
      }
      if (!productId) return null;

      return {
        productId,
        title:
          title ??
          firstString(row, ["product_name", "productName", "title"]),
        orderCount:
          orderCount ??
          firstNumber(row, ["pay_cnt", "payCnt", "order_cnt", "成交订单数"]),
        payAmountFen:
          payAmountFen ??
          (() => {
            const yuan = firstNumber(row, ["pay_amt", "payAmt", "用户支付金额"]);
            return yuan == null ? null : Math.round(yuan * 100);
          })(),
        window,
      } satisfies ParsedOwnShopMetric;
    })
    .filter(Boolean) as ParsedOwnShopMetric[];
}

export function rankRowToSnapshot(input: {
  row: ParsedRankRow;
  reportDate: string;
  capturedAt: string;
  window: CompassWindowKey;
  role: "formal" | "auxiliary";
  snapshotId: string;
}): ProductSnapshot {
  const { row, reportDate, capturedAt, window, role, snapshotId } = input;
  return {
    schemaVersion: DOMAIN_SCHEMA_VERSION,
    shareUrlSchemaVersion: SHARE_URL_SCHEMA_VERSION,
    snapshotId,
    productId: row.productId,
    reportDate,
    capturedAt,
    role,
    source: "compass",
    title: row.title,
    salesRange: row.salesRange,
    rank: row.rank,
    schemaWindowKey: schemaWindowKey(window),
    shop: row.shopName
      ? {
          schemaVersion: DOMAIN_SCHEMA_VERSION,
          shopName: row.shopName,
          identityStatus: "provisional",
          identityAttemptDays: [],
        }
      : undefined,
  };
}

/** Validate required logical fields on a parsed rank row set. */
export function validateRankSchema(rows: ParsedRankRow[]): {
  ok: boolean;
  missing: string[];
} {
  const missing: string[] = [];
  if (!rows.length) missing.push("rows");
  const sample = rows[0];
  if (sample) {
    if (!sample.productId) missing.push("productId");
    if (sample.salesRange.lower == null && sample.salesRange.upper == null) {
      missing.push("salesRange");
    }
  }
  return { ok: missing.length === 0, missing };
}
