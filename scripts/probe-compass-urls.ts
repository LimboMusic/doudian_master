import fs from "node:fs";
import { chromium } from "playwright";
import { appConfig } from "../src/utils/config.ts";

const OUT = ".data/competitor-monitor/evidence/compass-probe";
fs.mkdirSync(OUT, { recursive: true });

const bases = ["https://compass.jinritemai.com", "https://fxg.jinritemai.com"];
const paths = [
  "/",
  "/shop",
  "/shop/chance/product-rank",
  "/shop/search/drainage-terms",
  "/shop/commodity/product-list",
  "/ffa/mshop/product/list",
  "/chance/product-rank",
  "/market/product-rank",
  "/login",
];

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    storageState: appConfig.storageStatePath,
    locale: "zh-CN",
  });
  const page = await context.newPage();
  const results = [];
  for (const base of bases) {
    for (const p of paths) {
      const url = base + p;
      try {
        const res = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30_000 });
        await page.waitForTimeout(2500);
        const body = await page.locator("body").innerText().catch(() => "");
        const title = await page.title();
        const row = {
          url,
          status: res?.status(),
          finalUrl: page.url(),
          title: title.slice(0, 100),
          bodyHead: body.replace(/\s+/g, " ").slice(0, 160),
          is404: /404/.test(body),
        };
        results.push(row);
        console.log(JSON.stringify(row));
      } catch (e) {
        const row = { url, error: e instanceof Error ? e.message : String(e) };
        results.push(row);
        console.log("ERR", JSON.stringify(row));
      }
    }
  }
  await browser.close();
  fs.writeFileSync(`${OUT}/url-discovery.json`, JSON.stringify(results, null, 2));
  console.log("wrote", results.length);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
