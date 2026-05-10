/**
 * 晓风 · 低价好物筛选（AGENT_TODOLIST 1.1）
 *
 * 环境变量：
 * - XF_SUPER_GOODS_URL — 低价好物页（默认 zzbtool hash 路由）
 * - XF_NAV_VIA_DOUYIN=1 — 先从抖店进服务市场再找「晓风上货」
 * - XF_SERVICE_MARKET_URL — 服务市场完整 URL（与 XF_NAV_VIA_DOUYIN 联用，须自行从后台复制稳定链接）
 * - XF_SERVICE_MARKET_PATH — 相对 DOUDIAN_BASE_URL 的路径（XF_SERVICE_MARKET_URL 未设时使用）
 * - STORAGE_STATE_PATH — 见 appConfig；晓风/zztool 与抖店不同域时需在同一 save-session 流程里登录或单独 JSON
 *
 * 开发时用 PLAYWRIGHT_HEADED=1 + npm run codegen -- <url> 校准选择器；亦可用 Cursor 浏览器 MCP 对照快照（见 .cursor/rules/local-mcp-validation.mdc）。
 */
import type { FeatureModule } from "../types.js";
import type { Locator, Page } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { appConfig, log } from "../../utils/index.js";

const DEFAULT_LOW_GOODS_URL =
  "https://xfdyorder.zzbtool.com/zzb_super_goods_xf/index.html#/home/aliFindLowGoods";

function candidatesDir(): string {
  return path.join(appConfig.root, ".data", "xf-candidates");
}

function xfSuperGoodsUrl(): string {
  return (process.env.XF_SUPER_GOODS_URL ?? DEFAULT_LOW_GOODS_URL).trim();
}

function truthyEnv(name: string): boolean {
  const v = process.env[name];
  if (!v) return false;
  return ["1", "true", "yes", "on"].includes(v.trim().toLowerCase());
}

async function settle(page: Page): Promise<void> {
  await new Promise((r) => setTimeout(r, 1200));
  await page.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => {});
}

/** 可选：抖店后台 → 服务市场 → 点击晓风入口（新标签页则切换到最新页） */
async function navigateViaDouyinServiceMarket(entryPage: Page): Promise<Page> {
  let page = entryPage;
  const smUrl =
    (process.env.XF_SERVICE_MARKET_URL || "").trim() ||
    (() => {
      const p = (process.env.XF_SERVICE_MARKET_PATH || "").trim();
      if (!p) return "";
      const origin = appConfig.baseUrl.replace(/\/$/, "");
      const pathPart = p.startsWith("/") ? p : `/${p}`;
      return `${origin}${pathPart}`;
    })();

  if (!smUrl) {
    log.warn(
      "[xf-1.1] XF_NAV_VIA_DOUYIN 已开启但未设置 XF_SERVICE_MARKET_URL 或 XF_SERVICE_MARKET_PATH，跳过服务市场导航",
    );
    return page;
  }

  log.info("[xf-1.1] 打开服务市场:", smUrl);
  await page.goto(smUrl, { waitUntil: "domcontentloaded", timeout: 120_000 });
  await settle(page);

  const ctx = page.context();
  const nBefore = ctx.pages().length;

  const candidates: Locator[] = [
    page.getByRole("link", { name: /晓风/ }),
    page.getByRole("button", { name: /晓风/ }),
    page.locator("a, button, span").filter({ hasText: /晓风上货|晓风/ }).first(),
  ];

  let clicked = false;
  for (const loc of candidates) {
    try {
      if (await loc.first().isVisible({ timeout: 4000 }).catch(() => false)) {
        await loc.first().click({ timeout: 15_000 });
        clicked = true;
        log.info("[xf-1.1] 已点击晓风相关入口");
        break;
      }
    } catch {
      /* next */
    }
  }

  if (!clicked) {
    log.warn("[xf-1.1] 未点到「晓风」入口，请设置准确文案或改用直达 XF_SUPER_GOODS_URL");
    return page;
  }

  await new Promise((r) => setTimeout(r, 2500));
  const pages = ctx.pages();
  if (pages.length > nBefore) {
    page = pages[pages.length - 1];
    await page.waitForLoadState("domcontentloaded", { timeout: 60_000 }).catch(() => {});
    log.info("[xf-1.1] 已切换到新标签页:", page.url().slice(0, 120));
  }

  return page;
}

async function tryClickText(page: Page, labels: string[], timeoutEachMs: number): Promise<boolean> {
  for (const label of labels) {
    const loc = page.getByText(label, { exact: false }).first();
    try {
      await loc.waitFor({ state: "visible", timeout: timeoutEachMs });
      await loc.click();
      log.info("[xf-1.1] 已点击:", label);
      await settle(page);
      return true;
    } catch {
      /* try next */
    }
  }
  return false;
}

async function tryFillPriceRange(page: Page, minYuan: number, maxYuan: number): Promise<boolean> {
  const pairs: [Locator, string][] = [
    [page.locator('input[placeholder*="进货"]').first(), String(minYuan)],
    [page.locator('input[placeholder*="最低"]').first(), String(minYuan)],
    [page.locator('input[placeholder*="最小"]').first(), String(minYuan)],
  ];
  const maxPairs: [Locator, string][] = [
    [page.locator('input[placeholder*="最高"]').first(), String(maxYuan)],
    [page.locator('input[placeholder*="最大"]').first(), String(maxYuan)],
    [page.locator('input[placeholder*="进货"]').nth(1), String(maxYuan)],
  ];

  let filled = false;
  for (const [loc, val] of [...pairs, ...maxPairs]) {
    try {
      if (await loc.isVisible({ timeout: 800 }).catch(() => false)) {
        await loc.fill(val);
        filled = true;
      }
    } catch {
      /* continue */
    }
  }
  if (filled) log.info("[xf-1.1] 已尝试填写进货价:", minYuan, "-", maxYuan);
  return filled;
}

async function trySortBySales(page: Page): Promise<void> {
  for (const label of ["销量", "最近销量", "月销量", "热销"]) {
    const btn = page.locator(`button:has-text("${label}")`).first();
    const tab = page.locator(`[role="tab"]:has-text("${label}")`).first();
    const span = page.locator(`span:has-text("${label}")`).first();
    for (const loc of [btn, tab, span]) {
      try {
        if (await loc.isVisible({ timeout: 600 }).catch(() => false)) {
          await loc.click();
          log.info("[xf-1.1] 已尝试排序:", label);
          await settle(page);
          return;
        }
      } catch {
        /* next */
      }
    }
  }
}

async function addVisibleRowsToPool(
  page: Page,
  maxItems: number,
): Promise<{ items: { title: string; snippet: string }[]; poolClicks: number }> {
  const picked: { title: string; snippet: string }[] = [];
  let poolClicks = 0;

  const candidateButtons = page
    .locator("button, a[role='button'], .el-button")
    .filter({ hasText: /加入候选|候选池|加入.*候选/ });

  const count = await candidateButtons.count();
  const limit = Math.min(count, maxItems);
  for (let i = 0; i < limit; i++) {
    try {
      const btn = candidateButtons.nth(i);
      const snippet = await btn.evaluate((el) => {
        let n: unknown = el;
        for (let d = 0; d < 8; d++) {
          if (!n || typeof n !== "object") break;
          const rec = n as { innerText?: string; textContent?: string | null; parentElement?: unknown };
          const t = String(rec.innerText ?? "").trim();
          if (t.length > 30) return t.slice(0, 600);
          n = rec.parentElement;
        }
        const leaf = el as { textContent?: string | null };
        return String(leaf.textContent ?? "").trim().slice(0, 200);
      });
      await btn.click();
      poolClicks += 1;
      const title =
        snippet.split(/\r?\n/).find((l: string) => l.trim().length > 2)?.trim().slice(0, 120) ||
        `item_${i}`;
      picked.push({
        title,
        snippet: snippet.replace(/\s+/g, " ").slice(0, 500),
      });
      log.info("[xf-1.1] 候选池点击:", title);
      await settle(page);
    } catch (e) {
      log.warn("[xf-1.1] 第", i + 1, "条入池失败:", String(e));
    }
  }

  if (picked.length === 0) {
    const rows = page.locator("tbody tr, .goods-list .goods-item, .el-table__body tr");
    const rowCount = await rows.count();
    for (let i = 0; i < Math.min(rowCount, maxItems); i++) {
      const row = rows.nth(i);
      const text = (await row.innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 500);
      if (text.length > 10) picked.push({ title: text.slice(0, 80), snippet: text });
    }
  }

  return { items: picked, poolClicks };
}

export const xfAliFindLowGoodsFeature: FeatureModule = {
  id: "xf-ali-find-low-goods",
  displayName: "晓风上货·低价好物筛选（1.1）",
  async run({ page }) {
    const lowUrl = xfSuperGoodsUrl();

    if (truthyEnv("XF_NAV_VIA_DOUYIN")) {
      page = await navigateViaDouyinServiceMarket(page);
    }

    log.info("[xf-1.1] 打开低价好物页:", lowUrl);
    await page.goto(lowUrl, { waitUntil: "domcontentloaded", timeout: 180_000 });
    await settle(page);

    if (
      await page
        .locator("text=登录")
        .first()
        .isVisible({ timeout: 2500 })
        .catch(() => false)
    ) {
      log.warn(
        "[xf-1.1] 页面可能出现登录墙；请 PLAYWRIGHT_HEADED=1 执行 save-session，并在同一浏览器完成抖店→服务市场→晓风登录。",
      );
    }

    await tryClickText(page, ["低价好物", "低价", "阿里找货"], 8000);
    await tryClickText(page, ["毛绒玩具类", "毛绒玩具", "玩具/毛绒"], 8000);

    await tryFillPriceRange(page, 0, 15);
    await trySortBySales(page);

    try {
      const queryBtn = page.getByRole("button", { name: /查询|搜索|筛选/ }).first();
      if (await queryBtn.isVisible({ timeout: 2500 }).catch(() => false)) {
        await queryBtn.click();
        await settle(page);
      }
    } catch {
      /* optional */
    }

    const maxPick = Number(process.env.XF_PICK_COUNT || "10") || 10;
    const { items: picked, poolClicks } = await addVisibleRowsToPool(page, maxPick);

    const dir = candidatesDir();
    fs.mkdirSync(dir, { recursive: true });
    const out = path.join(dir, `candidates-${Date.now()}.json`);
    fs.writeFileSync(
      out,
      JSON.stringify(
        {
          source: lowUrl,
          navViaDouyin: truthyEnv("XF_NAV_VIA_DOUYIN"),
          filters: {
            category: "毛绒玩具类",
            costYuan: [0, 15],
            note: "排序依赖页面控件；候选池为站内按钮 + 本地 JSON 快照",
          },
          pickedAt: new Date().toISOString(),
          poolClicks,
          items: picked,
        },
        null,
        2,
      ),
      "utf8",
    );
    log.info("[xf-1.1] 快照:", out, "条数:", picked.length, "poolClicks:", poolClicks);

    if (poolClicks === 0 && picked.length > 0) {
      log.warn("[xf-1.1] 未命中「加入候选」按钮，仅列表文案快照；请 codegen 校准或使用浏览器 MCP 对照 DOM。");
    }

    if (picked.length === 0) {
      throw new Error(
        "[xf-1.1] 无列表数据或未入池。请 headed 登录后重试，或配置 XF_SERVICE_MARKET_URL / 选择器。",
      );
    }
  },
};
