/**
 * 探路脚本：晓风「上货记录 → moveList」页面 API 侦察。
 *
 * 目的：找到「在草稿箱」商品对应的抖店 product_id 字段名与 API 路径，
 *       供后续 batch-edit-draft-goods 自动抓取使用。
 *
 * 跑法（须先完全退出 Edge）：
 *   XF_USE_EDGE=1 npx tsx scripts/xf-probe-move-list.ts
 *   XF_USE_EDGE=1 PLAYWRIGHT_HEADED=1 npx tsx scripts/xf-probe-move-list.ts
 *
 * 不带 XF_USE_EDGE 会用 vanilla Chromium + storageState（zzbtool API 会报 token 失败，
 * 但仍会尝试从 DOM 提取已渲染的表格数据）。
 *
 * 产物：.data/move-list-probe/<时间戳>/
 *   - api-calls.json        拦截到的所有 XHR/fetch 请求（含 body）
 *   - dom-product-ids.json  从表格 DOM 直接提取的抖店商品 ID 列表
 *   - *.png                 各阶段截图
 *   - *.html                页面 HTML
 */
import fs from "node:fs";
import path from "node:path";
import type { Page, Request, Response } from "playwright";
import { appConfig, launchContext, launchEdgePersistentContext, log } from "../src/utils/index.js";

const MOVE_LIST_URL =
  "https://xfdyorder.zzbtool.com/zzb_super_goods_xf/index.html#/move_list?activeKey=moveList";
const HOLD_MS = Number(process.env.XF_HOLD_MS || "15000") || 15_000;

interface ApiRecord {
  url: string;
  method: string;
  requestBody: string | null;
  status: number;
  responseText: string;
  timestamp: number;
}

function outDir(): string {
  const dir = path.join(appConfig.root, ".data", "move-list-probe", String(Date.now()));
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function settle(page: Page, ms = 1500): Promise<void> {
  await sleep(ms);
  await page.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => {});
}

async function dismissPopups(page: Page): Promise<void> {
  const labels = ["取消", "关闭窗口", "不再显示", "我知道了", "稍后再说", "关闭"];
  for (const f of page.frames()) {
    for (const label of labels) {
      const loc = f.getByText(label, { exact: true }).first();
      if (await loc.isVisible({ timeout: 400 }).catch(() => false)) {
        await loc.click({ timeout: 2000 }).catch(() => {});
        await sleep(300);
      }
    }
    for (const css of [".el-dialog__close", ".ant-modal-close", "[aria-label='Close']", ".close-btn"]) {
      const x = f.locator(css).first();
      if (await x.isVisible({ timeout: 300 }).catch(() => false)) {
        await x.click({ timeout: 1500 }).catch(() => {});
        await sleep(300);
      }
    }
  }
}

/** 从表格 DOM 提取「抖店商品ID」列的值 */
async function extractProductIdsFromDom(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const ids: string[] = [];

    // 策略1：找表头含「抖店商品ID」的列索引，再取该列所有单元格
    const headers = Array.from(document.querySelectorAll("th, .el-table__header-wrapper th, [class*='header'] th"));
    let colIdx = -1;
    headers.forEach((th, i) => {
      if ((th.textContent ?? "").includes("抖店商品ID")) colIdx = i;
    });
    if (colIdx >= 0) {
      const rows = document.querySelectorAll("tr.el-table__row, tbody tr");
      rows.forEach((row) => {
        const cell = row.querySelectorAll("td")[colIdx];
        const text = (cell?.textContent ?? "").trim();
        if (/^\d{10,}$/.test(text)) ids.push(text);
      });
    }

    // 策略2：直接找所有看起来像抖店商品ID的纯数字长串（≥10位）
    if (!ids.length) {
      const cells = document.querySelectorAll("td");
      cells.forEach((td) => {
        const text = (td.textContent ?? "").trim();
        if (/^\d{10,}$/.test(text)) ids.push(text);
      });
    }

    // 策略3：href 里的 product_id 参数
    if (!ids.length) {
      document.querySelectorAll("a[href*='product_id']").forEach((el) => {
        const m = el.getAttribute("href")?.match(/product_id=(\d+)/);
        if (m) ids.push(m[1]);
      });
    }

    return [...new Set(ids)];
  }).catch(() => [] as string[]);
}

async function main(): Promise<void> {
  const useEdge = ["1", "true", "yes", "on"].includes(
    (process.env.XF_USE_EDGE ?? "").trim().toLowerCase(),
  );
  const dir = outDir();
  log.info("[probe-move-list] 产物目录:", dir);
  log.info("[probe-move-list] 启动方式:", useEdge ? "系统 Edge persistent" : "vanilla Chromium + storageState（zzbtool API 可能 token 失败）");

  const apiCalls: ApiRecord[] = [];
  const { page, close } = useEdge ? await launchEdgePersistentContext() : await launchContext();

  page.on("response", async (res: Response) => {
    const url = res.url();
    const req: Request = res.request();
    if (url.match(/\.(js|css|png|jpg|gif|svg|woff|ico|ttf|woff2)(\?|$)/)) return;
    if (!url.includes("zzbtool.com") && !url.includes("jinritemai.com")) return;
    try {
      const text = await res.text().catch(() => "");
      if (!text.startsWith("{") && !text.startsWith("[")) return;
      let requestBody: string | null = null;
      try { requestBody = req.postData(); } catch { /* ignore */ }
      apiCalls.push({
        url,
        method: req.method(),
        requestBody,
        status: res.status(),
        responseText: text.slice(0, 8000),
        timestamp: Date.now(),
      });
      log.info(`[probe-move-list] API: ${req.method()} ${url.slice(0, 100)} → ${res.status()}`);
      if (
        text.includes("product_id") ||
        text.includes("productId") ||
        text.includes("draft_id") ||
        text.includes("draftId")
      ) {
        log.info("[probe-move-list] ⭐ 发现疑似 product_id 字段！URL:", url);
        log.info("  节选:", text.slice(0, 400));
      }
    } catch { /* ignore */ }
  });

  try {
    log.info("[probe-move-list] 打开上货记录页:", MOVE_LIST_URL);
    await page.goto(MOVE_LIST_URL, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await settle(page, 3000);
    await dismissPopups(page);
    await settle(page, 1500);

    await page.screenshot({ path: path.join(dir, "01-landed.png"), fullPage: true }).catch(() => {});
    fs.writeFileSync(path.join(dir, "01-landed.html"), await page.content().catch(() => ""), "utf8");

    // 表格行可见文本（前10行，帮助确认页面是否正常渲染）
    const rows = await page.evaluate(() => {
      const els = document.querySelectorAll("tr.el-table__row, tbody tr");
      return Array.from(els)
        .map((r) => (r as HTMLElement).innerText?.replace(/\s+/g, " ").trim())
        .filter(Boolean)
        .slice(0, 10);
    }).catch(() => [] as string[]);
    log.info("[probe-move-list] 表格行样本:", rows);

    // DOM 直接提取抖店商品ID
    const domIds = await extractProductIdsFromDom(page);
    if (domIds.length) {
      log.info(`[probe-move-list] ✅ DOM 提取到 ${domIds.length} 个抖店商品ID:`, domIds);
    } else {
      log.info("[probe-move-list] DOM 未提取到 ID，等待 API 响应...");
    }

    log.info(`[probe-move-list] 等待 ${HOLD_MS / 1000}s 让 API 完成...`);
    await sleep(HOLD_MS);

    await page.screenshot({ path: path.join(dir, "02-after-wait.png"), fullPage: true }).catch(() => {});

    // 再次从 DOM 提取（等 API 数据渲染完）
    const domIdsAfter = await extractProductIdsFromDom(page);
    if (domIdsAfter.length) {
      log.info(`[probe-move-list] ✅ 等待后 DOM 提取 ${domIdsAfter.length} 个ID:`, domIdsAfter);
      fs.writeFileSync(path.join(dir, "dom-product-ids.json"), JSON.stringify(domIdsAfter, null, 2), "utf8");
    }

    fs.writeFileSync(path.join(dir, "api-calls.json"), JSON.stringify(apiCalls, null, 2), "utf8");
    log.info(`[probe-move-list] 共拦截 ${apiCalls.length} 条 API，写入 api-calls.json`);

    const hits = apiCalls.filter(
      (c) =>
        c.responseText.includes("product_id") ||
        c.responseText.includes("productId") ||
        c.responseText.includes("draft_id"),
    );
    if (hits.length) {
      log.info("[probe-move-list] ⭐ 含 product_id 字段的 API:");
      hits.forEach((h) => log.info(`  ${h.method} ${h.url}\n  ${h.responseText.slice(0, 500)}`));
    } else {
      log.info("[probe-move-list] API 响应中未找到 product_id 字段，查看 api-calls.json 手动排查");
    }

    if (!domIdsAfter.length && !hits.length) {
      log.warn("[probe-move-list] 未找到任何 ID。若未用 XF_USE_EDGE=1，请加上后重试（须先退出 Edge）");
    }
  } catch (err) {
    log.error("[probe-move-list] 出错:", err);
    await page.screenshot({ path: path.join(dir, "99-error.png") }).catch(() => {});
  } finally {
    await close();
    log.info("[probe-move-list] 完成。产物:", dir);
  }
}

main().catch((e) => {
  log.error(e);
  process.exitCode = 1;
});
