/**
 * 通过「抖店 → 服务市场 → 点晓风」链路进入晓风（复用 xf-ali-find-low-goods 的导出函数），
 * 拿到正确授权后打开「上货记录 / move_list」，导出当前【草稿箱】商品的抖店 product_id。
 *
 * 背景：直连 move_list URL 会报 code 20004「找不到授权信息」（店铺授权丢失），
 *       从抖店服务市场点入晓风可重建授权。
 *
 * 跑法（须先完全退出 Edge）：
 *   XF_USE_EDGE=1 EDGE_USER_DATA_DIR=system PLAYWRIGHT_HEADED=1 npx tsx scripts/xf-enter-and-list-drafts.ts
 *
 * 产物：.data/move-list-probe/enter-<时间戳>/
 *   - move-log-list.json   拦截到的 move_log/list 原始响应
 *   - draft-ids.json       解析出的【草稿箱】抖店商品ID（含标题）
 *   - *.png / *.html       各阶段截图与页面
 */
import fs from "node:fs";
import path from "node:path";
import type { Page, Request, Response } from "playwright";
import { appConfig, launchEdgePersistentContext, log } from "../src/utils/index.js";
import {
  navigateViaDouyinServiceMarket,
  openDoudianWorkbenchHomeFirst,
} from "../src/features/xf-ali-find-low-goods/index.js";

const MOVE_LIST_URL =
  "https://xfdyorder.zzbtool.com/zzb_super_goods_xf/index.html#/move_list?activeKey=moveList";

function outDir(): string {
  const dir = path.join(appConfig.root, ".data", "move-list-probe", `enter-${Date.now()}`);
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

/** 从表格 DOM 提取【草稿箱】状态行的抖店商品 ID + 标题 */
async function extractDraftsFromDom(page: Page): Promise<Array<{ id: string; title: string; raw: string }>> {
  return page.evaluate(() => {
    const out: Array<{ id: string; title: string; raw: string }> = [];
    const rows = document.querySelectorAll("tr.n-data-table-tr, tr.el-table__row, tbody tr");
    rows.forEach((row) => {
      const text = (row as HTMLElement).innerText ?? "";
      if (!text.includes("草稿箱")) return;
      const m = text.match(/(\d{15,})/);
      if (!m) return;
      const tds = row.querySelectorAll("td");
      let title = "";
      tds.forEach((td) => {
        const t = (td.textContent ?? "").trim();
        if (t.length > title.length && !/^\d+$/.test(t) && t.length < 120) title = t;
      });
      out.push({ id: m[1], title, raw: text.replace(/\s+/g, " ").trim().slice(0, 160) });
    });
    // 去重
    const seen = new Set<string>();
    return out.filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)));
  }).catch(() => []);
}

async function main(): Promise<void> {
  const dir = outDir();
  log.info("[enter-drafts] 产物目录:", dir);

  const moveLogResponses: Array<{ url: string; status: number; body: string }> = [];
  const { page: entryPage, close } = await launchEdgePersistentContext();

  function attachCapture(p: Page): void {
    p.on("response", async (res: Response) => {
      const url = res.url();
      if (!url.includes("move_log/list")) return;
      const req: Request = res.request();
      try {
        const body = await res.text().catch(() => "");
        moveLogResponses.push({ url, status: res.status(), body: body.slice(0, 20000) });
        log.info(`[enter-drafts] ⭐ move_log/list ${req.method()} → ${res.status()}`);
        log.info("  节选:", body.slice(0, 300));
      } catch {
        /* ignore */
      }
    });
  }
  attachCapture(entryPage);

  try {
    // ① 先落抖店工作台首页（建立抖店登录态）
    await openDoudianWorkbenchHomeFirst(entryPage, appConfig.baseUrl);

    // ② 抖店 → 服务市场 → 点晓风（重建授权，可能开新标签）
    const { page: xfPage, clickedXiaofeng } = await navigateViaDouyinServiceMarket(entryPage);
    log.info("[enter-drafts] clickedXiaofeng =", clickedXiaofeng, " 当前URL:", xfPage.url().slice(0, 140));
    if (xfPage !== entryPage) attachCapture(xfPage);
    await settle(xfPage, 2500);
    await dismissPopups(xfPage);

    // ③ 进入上货记录 / move_list
    log.info("[enter-drafts] 打开上货记录:", MOVE_LIST_URL);
    await xfPage.goto(MOVE_LIST_URL, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await settle(xfPage, 3000);
    await dismissPopups(xfPage);
    await settle(xfPage, 2000);

    await xfPage.screenshot({ path: path.join(dir, "01-move-list.png"), fullPage: true }).catch(() => {});
    fs.writeFileSync(path.join(dir, "01-move-list.html"), await xfPage.content().catch(() => ""), "utf8");

    // ④ 提取草稿箱商品
    let drafts = await extractDraftsFromDom(xfPage);
    if (!drafts.length) {
      log.info("[enter-drafts] 首次未提取到草稿，等待 8s 让表格渲染...");
      await sleep(8000);
      drafts = await extractDraftsFromDom(xfPage);
    }

    fs.writeFileSync(path.join(dir, "move-log-list.json"), JSON.stringify(moveLogResponses, null, 2), "utf8");
    fs.writeFileSync(path.join(dir, "draft-ids.json"), JSON.stringify(drafts, null, 2), "utf8");

    if (drafts.length) {
      log.info(`[enter-drafts] ✅ 提取到 ${drafts.length} 个【草稿箱】商品：`);
      drafts.forEach((d, i) => log.info(`  ${i + 1}. ${d.id}  ${d.title}`));
    } else {
      log.warn("[enter-drafts] 仍未提取到草稿箱商品；查看 move-log-list.json / 截图排查授权是否已恢复。");
    }
  } catch (err) {
    log.error("[enter-drafts] 出错:", err);
    await entryPage.screenshot({ path: path.join(dir, "99-error.png") }).catch(() => {});
  } finally {
    await close();
    log.info("[enter-drafts] 完成。产物:", dir);
  }
}

main().catch((e) => {
  log.error(e);
  process.exitCode = 1;
});
