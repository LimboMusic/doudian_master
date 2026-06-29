import { execSync } from "node:child_process";
import type { Page } from "playwright";
import { launchEdgePersistentContext, log } from "../../utils/index.js";

const MOVE_LIST_URL =
  "https://xfdyorder.zzbtool.com/zzb_super_goods_xf/index.html#/move_list?activeKey=moveList";

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/** 启动 Edge persistent 前检查 msedge 是否已在运行 */
export function assertEdgeNotRunning(): void {
  try {
    if (process.platform === "win32") {
      const out = execSync('tasklist /FI "IMAGENAME eq msedge.exe" /NH', { encoding: "utf8" });
      if (out.toLowerCase().includes("msedge.exe")) {
        throw new Error("请先退出 Edge 后重试");
      }
      return;
    }
    if (process.platform === "darwin") {
      try {
        execSync("pgrep -x 'Microsoft Edge'", { stdio: "ignore" });
        throw new Error("请先退出 Edge 后重试");
      } catch (e) {
        if (e instanceof Error && e.message === "请先退出 Edge 后重试") throw e;
      }
      return;
    }
    try {
      execSync("pgrep -x msedge", { stdio: "ignore" });
      throw new Error("请先退出 Edge 后重试");
    } catch (e) {
      if (e instanceof Error && e.message === "请先退出 Edge 后重试") throw e;
    }
  } catch (e) {
    if (e instanceof Error && e.message === "请先退出 Edge 后重试") throw e;
    log.warn("[edit-draft-goods] 无法检测 Edge 进程，继续尝试启动");
  }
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

/** 从当前页表格 DOM 提取「草稿箱」状态的抖店商品 ID */
async function extractDraftIdsFromPage(page: Page): Promise<string[]> {
  return page.evaluate(`
    (() => {
      const ids = [];
      const rows = document.querySelectorAll("tr.n-data-table-tr");
      rows.forEach((row) => {
        const text = row.innerText ?? "";
        if (!text.includes("草稿箱")) return;
        const cell = row.querySelectorAll("td")[7];
        const cellText = cell?.textContent ?? "";
        const m = cellText.match(/(\\d{15,})/);
        if (m) ids.push(m[1]);
      });
      return ids;
    })()
  `) as Promise<string[]>;
}

async function clickNextPageIfAvailable(page: Page): Promise<boolean> {
  const nextBtn = page.getByRole("button", { name: "下一页" }).first();
  if (!(await nextBtn.isVisible({ timeout: 1000 }).catch(() => false))) {
    const textBtn = page.getByText("下一页", { exact: true }).first();
    if (!(await textBtn.isVisible({ timeout: 500 }).catch(() => false))) return false;
    const disabled = await textBtn.isDisabled().catch(() => true);
    if (disabled) return false;
    await textBtn.click();
    await settle(page, 2000);
    return true;
  }
  const disabled = await nextBtn.isDisabled().catch(() => true);
  if (disabled) return false;
  await nextBtn.click();
  await settle(page, 2000);
  return true;
}

/**
 * 使用 Edge persistent profile 打开晓风 move list，翻页读取所有「草稿箱」抖店商品 ID。
 * 须先完全退出 Edge；默认使用本机系统 Edge profile（含 zzbtool 登录态）。
 */
export async function fetchDraftProductIds(): Promise<string[]> {
  assertEdgeNotRunning();

  if (!(process.env.EDGE_USER_DATA_DIR ?? "").trim()) {
    process.env.EDGE_USER_DATA_DIR = "system";
    log.warn(
      "[edit-draft-goods] 未设置 EDGE_USER_DATA_DIR，已默认使用 system（本机 Edge profile）；请先完全退出 Edge。",
    );
  }

  const { page, close } = await launchEdgePersistentContext();
  const allIds: string[] = [];

  try {
    log.info("[edit-draft-goods] 打开晓风 move list:", MOVE_LIST_URL);
    await page.goto(MOVE_LIST_URL, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await settle(page, 3000);
    await dismissPopups(page);
    await settle(page, 1500);

    for (let pageNum = 1; pageNum <= 100; pageNum++) {
      const pageIds = await extractDraftIdsFromPage(page);
      for (const id of pageIds) {
        if (!allIds.includes(id)) allIds.push(id);
      }
      log.info(`[edit-draft-goods] move list 第 ${pageNum} 页提取 ${pageIds.length} 个草稿 ID`);

      const hasNext = await clickNextPageIfAvailable(page);
      if (!hasNext) break;
    }

    if (!allIds.length) {
      log.info("[edit-draft-goods] move list 未找到草稿商品");
    } else {
      log.info(`[edit-draft-goods] move list 共 ${allIds.length} 个草稿 ID`);
    }

    return allIds;
  } finally {
    await close();
  }
}
