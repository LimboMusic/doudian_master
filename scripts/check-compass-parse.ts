import fs from "node:fs";
import {
  parseIntervalLabel,
  parseOwnShopMetrics,
  parseRankRows,
  parseSearchTerms,
} from "../src/features/competitor-monitor/adapters/compass/parse.ts";

const b = JSON.parse(
  fs.readFileSync(
    "./.data/competitor-monitor/evidence/compass-probe/body-samples-redacted.json",
    "utf8",
  ),
) as Record<string, unknown>;

const rank = parseRankRows(b["/compass_api/shop/product/product_rank/market_hot_sale"]);
console.log("rank", rank.length, JSON.stringify(rank[0], null, 2));
const search = parseSearchTerms(
  b["/compass_api/shop/mall/search_analysis/industry_words/compass_rank_v3"],
  "7d",
);
console.log("search", search.length, JSON.stringify(search[0], null, 2));
const own = parseOwnShopMetrics(b["/compass_api/shop/product/product/product_list"], "1d");
console.log("own", own.length, JSON.stringify(own[0], null, 2));
console.log(
  "interval",
  parseIntervalLabel({ value_range: [{ value: 750 }, { value: 1000 }] }),
);
