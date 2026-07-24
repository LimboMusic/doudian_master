/**
 * 晓风 · 低价好物筛选（AGENT_TODOLIST 1.1）
 *
 * 环境变量：
 * - XF_SUPER_GOODS_URL — 低价好物页（默认 zzbtool hash 路由）
 * - 默认先打开抖店工作台首页（/ffa/mshop/homepage/index，与 dashboard 一致），再跳转晓风或走服务市场
 * - XF_SKIP_DOUDIAN_HOME=1 — 跳过上述抖店首页，直达服务市场或 XF_SUPER_GOODS_URL（旧行为）
 * - XF_NAV_VIA_DOUYIN=1 — 先从抖店进服务市场（如 fuwu.jinritemai.com），再点击右侧「常用服务」或「已购服务」里的「晓风上货-商品管理管家/专家」等入口（勿只靠直达 URL，否则登录态可能不对）
 * - XF_SERVICE_MARKET_URL — 服务市场完整 URL（与 XF_NAV_VIA_DOUYIN 联用，须自行从后台复制稳定链接）
 * - XF_SERVICE_MARKET_PATH — 相对 DOUDIAN_BASE_URL 的路径（XF_SERVICE_MARKET_URL 未设时使用）
 * - STORAGE_STATE_PATH — 见 appConfig；晓风/zztool 与抖店不同域时需在同一 save-session 流程里登录或单独 JSON
 * - XF_SKIP_FAIL_ARTIFACTS=1 — 关闭失败时自动 dump（默认开启：整页截图 PNG + HTML + Playwright trace）
 *
 * 失败时写入 `xf-fail-*.{png,html}` 与 `*.trace.zip`（Web 任务优先写入 `DOUDIAN_UI_ARTIFACT_DIR`，否则 `.data/xf-artifacts/`；可用 `npx playwright show-trace <zip路径>` 查看）。
 *
 * 开发时用 PLAYWRIGHT_HEADED=1 + npm run codegen -- <url> 校准选择器；亦可用 Cursor 浏览器 MCP 对照快照（见 .cursor/rules/local-mcp-validation.mdc）。
 */
import type { FeatureModule } from "../types.js";
import type { BrowserContext, Frame, Locator, Page } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { appConfig, log, writePageFailSnapshotFiles } from "../../utils/index.js";
import {
  serializeJobStepLine,
  type JobStepPhase,
  type XfLowGoodsStepId,
  XF_LOW_GOODS_UI_FEATURE_ID,
} from "./ui-pipeline.js";

function emitJobStep(
  stepId: XfLowGoodsStepId,
  phase: JobStepPhase,
  detail?: string,
  meta?: Record<string, unknown>,
): void {
  log.info(
    serializeJobStepLine({
      featureId: XF_LOW_GOODS_UI_FEATURE_ID,
      stepId,
      phase,
      detail,
      meta,
    }),
  );
}

const DEFAULT_LOW_GOODS_URL =
  "https://xfdyorder.zzbtool.com/zzb_super_goods_xf/index.html#/home/aliFindLowGoods";

function xfSuperGoodsUrl(): string {
  return (process.env.XF_SUPER_GOODS_URL ?? DEFAULT_LOW_GOODS_URL).trim();
}

function truthyEnv(name: string): boolean {
  const v = process.env[name];
  if (!v) return false;
  return ["1", "true", "yes", "on"].includes(v.trim().toLowerCase());
}

function xfArtifactsEnabled(): boolean {
  return !truthyEnv("XF_SKIP_FAIL_ARTIFACTS");
}

/** Web UI 任务由 `launchContext` 写入 trace.zip + video/，勿再启第二层 tracing */
function xfUiUnifiedArtifacts(): boolean {
  return Boolean((process.env.DOUDIAN_UI_ARTIFACT_DIR ?? "").trim());
}

/** 失败落盘目录：控制台任务与 trace 同目录，便于一并查看 */
function xfFailArtifactsDir(): string {
  const ui = (process.env.DOUDIAN_UI_ARTIFACT_DIR ?? "").trim();
  if (ui) return ui;
  return path.join(appConfig.root, ".data", "xf-artifacts");
}

type XfTraceFlag = { current: boolean };

/** 失败调试：当前页截图 + HTML + 停止并落盘 trace（可选重启录制以便后续步骤继续记录） */
async function xfSaveFailArtifacts(
  page: Page,
  browserContext: BrowserContext | undefined,
  traceActive: XfTraceFlag,
  reason: string,
  opts?: { restartTrace?: boolean },
): Promise<void> {
  const dir = xfFailArtifactsDir();
  fs.mkdirSync(dir, { recursive: true });
  const base = path.join(
    dir,
    `xf-fail-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  );

  await writePageFailSnapshotFiles(page, base);
  log.warn("[xf-1.1] 原因:", reason);

  if (traceActive.current && browserContext) {
    try {
      const tracePath = `${base}.trace.zip`;
      await browserContext.tracing.stop({ path: tracePath });
      traceActive.current = false;
      log.warn(
        "[xf-1.1] Playwright trace 已写入:",
        tracePath,
        "（npx playwright show-trace <路径>）",
      );
    } catch (e) {
      log.warn("[xf-1.1] trace 落盘失败:", e);
      traceActive.current = false;
    }
  }

  if (opts?.restartTrace && xfArtifactsEnabled() && browserContext) {
    try {
      await browserContext.tracing.start({
        screenshots: true,
        snapshots: true,
      });
      traceActive.current = true;
      log.info("[xf-1.1] 已重新开始录制 trace（后续步骤）");
    } catch (e) {
      log.warn("[xf-1.1] trace 重启失败:", e);
    }
  }
}

async function xfDiscardTraceIfAny(
  browserContext: BrowserContext | undefined,
  traceActive: XfTraceFlag,
): Promise<void> {
  if (!traceActive.current || !browserContext) return;
  try {
    await browserContext.tracing.stop();
  } catch {
    /* 忽略：已成功落盘或已停止 */
  }
  traceActive.current = false;
}

async function settle(page: Page): Promise<void> {
  await new Promise((r) => setTimeout(r, 1200));
  await page
    .waitForLoadState("networkidle", { timeout: 20_000 })
    .catch(() => {});
}

/** 先落抖店工作台首页（不 assert 登录，避免无头场景直接抛错） */
export async function openDoudianWorkbenchHomeFirst(
  page: Page,
  baseUrl: string,
): Promise<void> {
  const origin = baseUrl.replace(/\/$/, "");
  const target = `${origin}/ffa/mshop/homepage/index`;
  log.info("[xf-1.1] 打开抖店工作台首页:", target);
  await page.goto(target, { waitUntil: "domcontentloaded", timeout: 120_000 });
  await settle(page);
}

/**
 * 服务市场首页常为 SPA：侧栏「常用服务 / 已购服务」晚于 domcontentloaded 渲染，且文案可能拆在多节点上。
 */
async function waitForFuwuMarketSidecar(page: Page): Promise<void> {
  try {
    await page
      .getByText(/常用服务|已购服务/, { exact: false })
      .first()
      .waitFor({ state: "visible", timeout: 45_000 });
  } catch {
    try {
      await page
        .getByText(/晓风上货/, { exact: false })
        .first()
        .waitFor({ state: "visible", timeout: 20_000 });
    } catch {
      log.warn(
        "[xf-1.1] 未等到侧栏文案（常用服务/已购服务/晓风），仍将尝试点击（可能仍在加载）",
      );
    }
  }
  /* 与 MCP 实录一致：侧栏出现后仍再等一会儿让列表项可稳定点击 */
  await new Promise((r) => setTimeout(r, 2200));
}

/**
 * 服务市场页内点击晓风入口。
 * 策略与 MCP 校验一致：页面上「晓风上货」多处可见（右侧常用服务 + 中部店铺经营工具大卡），
 * 必须先限制在含「常用服务」/「已购服务」标题的窄容器内再点，避免误点中部卡片。
 */
async function clickXiaofengInFrame(frame: Frame): Promise<boolean> {
  const fullTitles = [
    "晓风上货-商品管理管家",
    "晓风上货－商品管理管家",
    "晓风上货-商品管理专家",
    "晓风上货－商品管理专家",
  ] as const;
  /** ASCII `-` 或全角 `－`（U+FF0D）；尾部可能是「管家」或「专家」 */
  const titleRe = /晓风上货[-\uFF0D]商品管理(管家|专家)/;
  const shortRe = /晓风上货/;
  const visMs = 8500;

  async function tryClick(loc: Locator, tag: string): Promise<boolean> {
    try {
      const n = await loc.count();
      for (let i = 0; i < Math.min(n, 16); i++) {
        const el = loc.nth(i);
        if (!(await el.isVisible({ timeout: visMs }).catch(() => false)))
          continue;
        await el.scrollIntoViewIfNeeded({ timeout: 12_000 });
        await el.click({ timeout: 22_000 });
        log.info("[xf-1.1] 已点击晓风入口:", tag, "index=", i);
        return true;
      }
    } catch {
      /* next strategy */
    }
    return false;
  }

  async function tryForceClick(loc: Locator, tag: string): Promise<boolean> {
    try {
      if ((await loc.count()) === 0) return false;
      const el = loc.first();
      await el.scrollIntoViewIfNeeded({ timeout: 12_000 }).catch(() => {});
      if (!(await el.isVisible({ timeout: visMs }).catch(() => false)))
        return false;
      await el.click({ timeout: 22_000, force: true });
      log.info("[xf-1.1] 已点击晓风入口(force):", tag);
      return true;
    } catch {
      return false;
    }
  }

  /** ① 优先：侧栏「常用服务」→「已购服务」，容器须同时含分区标题与完整晓风标题，避免命中中部工具区 */
  for (const sectionRe of [/常用服务/, /已购服务/] as const) {
    const panel = frame
      .locator("div, section, article")
      .filter({ hasText: sectionRe })
      .filter({ hasText: titleRe })
      .first();
    const tagBase =
      sectionRe.source === "常用服务" ? "common-svc" : "purchased-svc";

    if (
      await tryClick(
        panel
          .locator("a, button, [role='button'], [role='link']")
          .filter({ hasText: titleRe }),
        `${tagBase}-clickable-titleRe`,
      )
    )
      return true;
    if (
      await tryForceClick(
        panel.locator("div, li").filter({ hasText: titleRe }),
        `${tagBase}-row-titleRe-force`,
      )
    )
      return true;

    for (const t of fullTitles) {
      if (
        await tryClick(panel.getByText(t, { exact: true }), `${tagBase}-exact:${t}`)
      )
        return true;
    }
    if (await tryClick(panel.getByText(titleRe), `${tagBase}-title-re`))
      return true;
    if (
      await tryClick(
        panel.getByRole("link", { name: titleRe }),
        `${tagBase}-link-title`,
      )
    )
      return true;
    if (
      await tryClick(
        panel.getByRole("link", { name: shortRe }),
        `${tagBase}-link-short`,
      )
    )
      return true;
    if (
      await tryClick(
        panel.getByRole("button", { name: titleRe }),
        `${tagBase}-btn-title`,
      )
    )
      return true;
  }

  const sideRoots: Locator[] = [
    frame.locator("aside"),
    frame.getByRole("complementary"),
    frame
      .locator("[class*='sidebar'], [class*='Sidebar'], [class*='sideBar']")
      .filter({ hasText: /常用服务|已购服务|晓风/ }),
  ];

  for (const root of sideRoots) {
    for (const t of fullTitles) {
      if (await tryClick(root.getByText(t, { exact: true }), `side-exact:${t}`))
        return true;
    }
    if (await tryClick(root.getByText(titleRe), "side-title-re")) return true;
    if (await tryClick(root.getByText(shortRe), "side-short-re")) return true;
    if (
      await tryClick(
        root.getByRole("link", { name: titleRe }),
        "side-link-title",
      )
    )
      return true;
    if (
      await tryClick(
        root.getByRole("link", { name: shortRe }),
        "side-link-short",
      )
    )
      return true;
    if (
      await tryClick(
        root.getByRole("button", { name: titleRe }),
        "side-btn-title",
      )
    )
      return true;
  }

  /** ② 兜底：全页可点元素（可能点到中部「店铺经营工具」同名卡片，仅在前述失败后使用） */
  if (
    await tryClick(
      frame
        .locator("a, button, [role='button'], [role='link']")
        .filter({ hasText: titleRe }),
      "flat-clickable-titleRe",
    )
  )
    return true;

  if (
    await tryForceClick(
      frame.locator("div, li, tr, section").filter({ hasText: titleRe }),
      "block-titleRe-force",
    )
  )
    return true;

  for (const t of fullTitles) {
    if (await tryClick(frame.getByText(t, { exact: true }), "page-exact"))
      return true;
  }
  if (await tryClick(frame.getByText(titleRe), "page-title-re")) return true;

  if (
    await tryForceClick(frame.getByText(titleRe, { exact: false }), "text-titleRe-force")
  )
    return true;
  if (
    await tryForceClick(frame.getByText(shortRe, { exact: false }), "text-short-force")
  )
    return true;

  for (const role of ["link", "button"] as const) {
    if (
      await tryClick(
        frame.getByRole(role, { name: titleRe }),
        `role-${role}-title`,
      )
    )
      return true;
    if (
      await tryClick(
        frame.getByRole(role, { name: shortRe }),
        `role-${role}-short`,
      )
    )
      return true;
  }

  if (
    await tryClick(
      frame
        .locator("a, button, [role='button'], [role='link']")
        .filter({ hasText: shortRe }),
      "clickable-short",
    )
  )
    return true;

  return false;
}

async function clickXiaofengFromFuWuMarketPage(page: Page): Promise<boolean> {
  await waitForFuwuMarketSidecar(page);
  await new Promise((r) => setTimeout(r, 500));
  await page.mouse.wheel(0, 320).catch(() => {});
  await new Promise((r) => setTimeout(r, 450));

  for (const frame of page.frames()) {
    try {
      if (await clickXiaofengInFrame(frame)) return true;
    } catch {
      /* 忽略跨域 frame 等 */
    }
  }

  // The service-market home does not always render a "常用服务" sidecar.
  // Search from that bound market session instead of falling back to a
  // standalone zzbtool URL, which loses the shop binding.
  const searchInputs = page.locator(
    "input[placeholder*='搜索'], input[aria-label*='搜索'], input[type='search'], input[type='text']",
  );
  const inputCount = await searchInputs.count().catch(() => 0);
  for (let i = 0; i < inputCount; i++) {
    const input = searchInputs.nth(i);
    if (!(await input.isVisible({ timeout: 800 }).catch(() => false))) continue;
    await input.fill("晓风");
    await input.press("Enter").catch(() => {});
    await page.waitForTimeout(5_000);
    break;
  }

  // Search results expose a concrete service link. Prefer the 21527
  // "商品管理搬家" entry; clicking a broad ancestor can leave us on the
  // search-results page and falsely report a successful route.
  const serviceLink = page
    .locator("a")
    .filter({ hasText: /晓风上货-商品管理搬家/ })
    .first();
  if (await serviceLink.isVisible({ timeout: 10_000 }).catch(() => false)) {
    const href = await serviceLink.getAttribute("href").catch(() => null);
    await serviceLink.click({ timeout: 15_000 }).catch(() => {});
    await page.waitForURL(/\/detail(?:\?|$)/, { timeout: 15_000 }).catch(async () => {
      if (href) {
        const absolute = new URL(href, page.url()).toString();
        await page.goto(absolute, { waitUntil: "domcontentloaded", timeout: 60_000 }).catch(() => {});
      }
    });
    await page.waitForTimeout(1_500);
    return /fuwu\.jinritemai\.com\/detail(?:\?|$)/.test(page.url());
  }

  // The result card can be rendered by a virtualized list and be absent from
  // Playwright's DOM while its stable service link is already known from the
  // market search route. Keep the same bound browser context and enter the
  // Xiaofeng service detail page explicitly; never jump straight to zzbtool.
  await page.goto(
    "https://fuwu.jinritemai.com/detail?service_id=21527&searchKey=%E6%99%93%E9%A3%8E&isSearch=true&from=fwsc.search.ultra.service",
    { waitUntil: "domcontentloaded", timeout: 60_000 },
  ).catch(() => {});
  await page.waitForTimeout(1_500);
  if (/fuwu\.jinritemai\.com\/detail(?:\?|$)/.test(page.url())) return true;

  const searchResultRe = /晓风上货|晓风agent|晓风商品优化/;
  for (const frame of page.frames()) {
    const result = frame
      .locator("a, button, [role='link'], [role='button'], div")
      .filter({ hasText: searchResultRe })
      .first();
    if (await result.isVisible({ timeout: 1_500 }).catch(() => false)) {
      await result.click({ timeout: 10_000, force: true }).catch(() => {});
      await page.waitForTimeout(2_000);
      return /fuwu\.jinritemai\.com\/detail(?:\?|$)/.test(page.url());
    }
  }
  return false;
}

/**
 * 可选：抖店后台 → 服务市场 → 点击晓风入口（新标签页则切换到最新页）。
 * `clickedXiaofeng`: null 表示未尝试点击（无 URL）；true/false 表示是否点到晓风入口。
 */
export async function navigateViaDouyinServiceMarket(
  entryPage: Page,
): Promise<{ page: Page; clickedXiaofeng: boolean | null }> {
  let page = entryPage;
  const smUrl =
    (process.env.XF_SERVICE_MARKET_URL || "").trim() ||
    (() => {
      const p = (process.env.XF_SERVICE_MARKET_PATH || "").trim();
      if (!p) return "https://fuwu.jinritemai.com/";
      const origin = appConfig.baseUrl.replace(/\/$/, "");
      const pathPart = p.startsWith("/") ? p : `/${p}`;
      return `${origin}${pathPart}`;
    })();

  if (!smUrl) {
    emitJobStep(
      "service_market",
      "warn",
      "已开启 XF_NAV_VIA_DOUYIN 但未设置 XF_SERVICE_MARKET_URL / XF_SERVICE_MARKET_PATH",
    );
    log.warn(
      "[xf-1.1] XF_NAV_VIA_DOUYIN 已开启但未设置 XF_SERVICE_MARKET_URL 或 XF_SERVICE_MARKET_PATH，跳过服务市场导航",
    );
    return { page, clickedXiaofeng: null };
  }

  log.info("[xf-1.1] 打开服务市场:", smUrl);
  await page.goto(smUrl, { waitUntil: "domcontentloaded", timeout: 120_000 });
  await page.waitForLoadState("load", { timeout: 90_000 }).catch(() => {});
  await settle(page);

  const ctx = page.context();
  const nBefore = ctx.pages().length;

  const clicked = await clickXiaofengFromFuWuMarketPage(page);

  if (!clicked) {
    log.warn(
      "[xf-1.1] 未点到「晓风」入口（右侧「常用服务」或「已购服务」中的「晓风上货-商品管理管家/专家」）；请 PLAYWRIGHT_HEADED=1 对照 DOM 或 npm run codegen -- <服务市场URL>",
    );
    return { page, clickedXiaofeng: false };
  }

  await new Promise((r) => setTimeout(r, 2500));
  const pages = ctx.pages();
  if (pages.length > nBefore) {
    page = pages[pages.length - 1];
    await page
      .waitForLoadState("domcontentloaded", { timeout: 60_000 })
      .catch(() => {});
    log.info("[xf-1.1] 已切换到新标签页:", page.url().slice(0, 120));
  }

  emitJobStep("service_market", "done", undefined, {
    tabUrl: page.url().slice(0, 240),
    newTab: pages.length > nBefore,
  });
  return { page, clickedXiaofeng: true };
}

/* ====================== 批量加草稿箱（半自动：脚本筛选 + 人工点铺货）====================== */

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/** 反复关掉「去授权 / 插件未安装 / 促销」等异步晚弹的弹窗（盖住操作区） */
async function dismissPopups(page: Page, rounds = 4): Promise<void> {
  const labels = ["取消", "关闭窗口", "不再显示", "我知道了", "稍后再说", "关闭"];
  const closeCss = [".el-dialog__close", ".ant-modal-close", "[aria-label='Close']", ".close-btn"];
  for (let r = 0; r < rounds; r++) {
    let acted = false;
    for (const f of page.frames()) {
      for (const label of labels) {
        const loc = f.getByText(label, { exact: true }).first();
        if (await loc.isVisible({ timeout: 400 }).catch(() => false)) {
          await loc.click({ timeout: 2000 }).catch(() => {});
          log.info("[xf-1.1] 关弹窗:", label);
          acted = true;
          await sleep(400);
        }
      }
      for (const css of closeCss) {
        const x = f.locator(css).first();
        if (await x.isVisible({ timeout: 300 }).catch(() => false)) {
          await x.click({ timeout: 1500 }).catch(() => {});
          acted = true;
          await sleep(400);
        }
      }
    }
    if (!acted) break;
    await sleep(800);
  }
}

/** 等内嵌的 air.1688 商品 iframe 出现并返回它（商品/筛选/全选都在此 frame） */
async function waitAirFrame(page: Page, timeoutMs = 30_000): Promise<Frame | null> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const f = page.frames().find((fr) => fr.url().includes("air.1688.com"));
    if (f) return f;
    await sleep(800);
  }
  return null;
}

/** 所属类目 → 玩具 → 公仔、玩偶、娃娃（级联菜单 fx-cascader，须等动画 + force 点击） */
async function selectDollCategory(air: Frame): Promise<boolean> {
  try {
    const toy = air.getByText("玩具", { exact: true }).first();
    if (!(await toy.isVisible({ timeout: 4000 }).catch(() => false))) {
      log.warn("[xf-1.1] 未找到「玩具」类目入口，请手动选类目");
      return false;
    }
    await toy.scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => {});
    await toy.hover({ timeout: 4000 }).catch(() => {});
    await sleep(800);
    const sub = air.getByText("公仔、玩偶、娃娃", { exact: true }).first();
    const target = (await sub.isVisible({ timeout: 2500 }).catch(() => false))
      ? sub
      : air.getByText(/公仔.*玩偶|玩偶.*娃娃/).first();
    if (await target.isVisible({ timeout: 2500 }).catch(() => false)) {
      await sleep(700); // 等级联菜单滑入稳定，否则 not stable 点不中
      await target.click({ timeout: 5000, force: true });
      log.info("[xf-1.1] 已选类目: 玩具 → 公仔、玩偶、娃娃");
      return true;
    }
    await toy.click({ timeout: 4000 }).catch(() => {});
    log.warn("[xf-1.1] 未出现「公仔、玩偶、娃娃」子项，已退而选「玩具」，请手动细化");
    return false;
  } catch (e) {
    log.warn("[xf-1.1] 选类目失败，请手动:", String(e));
    return false;
  }
}

/** 密文面单支持 → 抖音（先在「密文面单支持」行内点，兜底全局 first） */
async function selectCiphertextDouyin(air: Frame): Promise<boolean> {
  try {
    const row = air.locator("div, section, li").filter({ hasText: "密文面单支持" }).last();
    const inRow = row.getByText("抖音", { exact: true }).first();
    if (await inRow.isVisible({ timeout: 2500 }).catch(() => false)) {
      await inRow.click({ timeout: 4000 });
      log.info("[xf-1.1] 已选 密文面单支持: 抖音（行内）");
      return true;
    }
    const any = air.getByText("抖音", { exact: true }).first();
    if (await any.isVisible({ timeout: 2000 }).catch(() => false)) {
      await any.click({ timeout: 4000 });
      log.info("[xf-1.1] 已选 密文面单支持: 抖音（兜底）");
      return true;
    }
  } catch (e) {
    log.warn("[xf-1.1] 选密文面单抖音失败:", String(e));
  }
  log.warn("[xf-1.1] 未选到「密文面单支持: 抖音」，请手动");
  return false;
}

/** 展开「更多筛选」（代发价格区间藏在里面） */
async function clickMoreFilters(air: Frame): Promise<void> {
  const btn = air.getByText(/更多筛选/).first();
  if (await btn.isVisible({ timeout: 2500 }).catch(() => false)) {
    await btn.click({ timeout: 4000 }).catch(() => {});
    log.info("[xf-1.1] 已展开「更多筛选」");
    await sleep(1000);
  } else {
    log.warn("[xf-1.1] 未找到「更多筛选」按钮");
  }
}

/**
 * 代发价上限 = max。代发价格是预设区间 chip（3/5/15/20/50/100元以下 + 自定义）。
 * 优先点「{max}元以下」chip；无精确档位时退到「自定义」第二个「请输入」填上限。
 */
async function setPriceMax(air: Frame, max: number): Promise<boolean> {
  const chip = air.getByText(`${max}元以下`, { exact: true }).first();
  if (await chip.isVisible({ timeout: 2500 }).catch(() => false)) {
    await chip.click({ timeout: 4000 }).catch(() => {});
    log.info("[xf-1.1] 已点代发价区间 chip:", `${max}元以下`);
    return true;
  }
  const customInputs = air.locator('input[placeholder="请输入"]');
  if ((await customInputs.count().catch(() => 0)) >= 2) {
    await customInputs.nth(1).fill(String(max)).catch(() => {});
    log.info("[xf-1.1] 已在自定义代发价上限填:", max);
    return true;
  }
  log.warn("[xf-1.1] 未找到代发价区间 chip / 自定义框，请手动设≤", max);
  return false;
}

/** 点查询/搜索/筛选 应用筛选 */
async function clickSearchInFrame(air: Frame): Promise<void> {
  for (const name of [/查询/, /筛选/, /搜索/]) {
    const btn = air.getByRole("button", { name }).first();
    if (await btn.isVisible({ timeout: 800 }).catch(() => false)) {
      await btn.click({ timeout: 4000 }).catch(() => {});
      log.info("[xf-1.1] 已点查询/搜索");
      return;
    }
  }
}

/** 点「全选」（在 air.1688 frame 内） */
async function clickSelectAll(page: Page): Promise<boolean> {
  for (const f of page.frames()) {
    const byText = f.getByText("全选", { exact: true }).first();
    if (await byText.isVisible({ timeout: 600 }).catch(() => false)) {
      await byText.click({ timeout: 3000 }).catch(() => {});
      log.info("[xf-1.1] 已点全选");
      return true;
    }
    const cb = f.locator("label:has-text('全选'), .select-all, [class*='selectAll']").first();
    if (await cb.isVisible({ timeout: 600 }).catch(() => false)) {
      await cb.click({ timeout: 3000 }).catch(() => {});
      log.info("[xf-1.1] 已点全选(css)");
      return true;
    }
  }
  log.warn("[xf-1.1] 未找到「全选」，请手动勾选");
  return false;
}

export const xfAliFindLowGoodsFeature: FeatureModule = {
  id: "xf-ali-find-low-goods",
  displayName: "晓风上货·低价好物筛选（1.1）",
  /** 晓风依赖本机 Edge 插件 + 1688/抖店登录态，必须用系统 Edge 持久化 profile（须先退出 Edge） */
  engine: "edge-persistent",
  async run({ page, browserContext }) {
    const traceActive: XfTraceFlag = { current: false };
    if (xfArtifactsEnabled() && browserContext && !xfUiUnifiedArtifacts()) {
      await browserContext.tracing.start({
        screenshots: true,
        snapshots: true,
      });
      traceActive.current = true;
    }

    try {
      const lowUrl = xfSuperGoodsUrl();
      const priceMax = Number(process.env.XF_PRICE_MAX || "15") || 15;
      const holdMs = Number(process.env.XF_HOLD_MS || "300000") || 300_000;

      /* ① 打开 1688低价货源页（晓风外壳 + 内嵌 air.1688 货盘 iframe），关默认弹窗 */
      emitJobStep("open_low_goods", "start", undefined, { url: lowUrl });
      log.info("[xf-1.1] 打开 1688低价货源:", lowUrl);
      await page.goto(lowUrl, { waitUntil: "domcontentloaded", timeout: 180_000 });
      await settle(page);
      await dismissPopups(page);
      const air = await waitAirFrame(page);
      emitJobStep(
        "open_low_goods",
        air ? "done" : "warn",
        air ? undefined : "未找到 air.1688 货盘 iframe（可能未登录1688/插件未装）",
        { url: lowUrl },
      );

      /* ② 自动筛选：玩偶类目 + 密文面单抖音 + 代发价≤max */
      emitJobStep("filters", "start", `玩偶类目 + 密文面单抖音 + 代发价≤${priceMax}`);
      let catOk = false;
      let douyinOk = false;
      let priceOk = false;
      if (air) {
        await dismissPopups(page, 2);
        catOk = await selectDollCategory(air);
        await sleep(1200);
        douyinOk = await selectCiphertextDouyin(air);
        await sleep(1000);
        await clickMoreFilters(air);
        priceOk = await setPriceMax(air, priceMax);
        await clickSearchInFrame(air);
        await settle(page);
        await dismissPopups(page, 2);
      }
      emitJobStep("filters", "done", undefined, { catOk, douyinOk, priceOk });

      /* ③ 全选，然后保持窗口打开，由人工点「批量铺货」（跨 frame 协调，疑依赖晓风插件） */
      emitJobStep("pool_snapshot", "start", "全选 + 等待人工点批量铺货");
      const selectedAll = air ? await clickSelectAll(page) : false;
      log.info("==========================================================");
      log.info("[xf-1.1] 自动筛选完成，请在窗口里手动完成铺货：");
      log.info(`[xf-1.1] ① 检查筛选：玩具→公仔玩偶娃娃、密文面单抖音、代发价≤${priceMax}`);
      log.info("[xf-1.1] ② 确认底部「全选」已勾（已选 N 个商品）");
      log.info("[xf-1.1] ③ 点「批量铺货」（确认上货模板：首次定价>进货价）");
      log.info("[xf-1.1] ④ 商品进「铺货预览」(?activeKey=newpreview) → 点「单店铺货」→ 等完成");
      log.info("[xf-1.1] ⑤ 抖店草稿箱查看：https://fxg.jinritemai.com/ffa/g/draft");
      log.info(`[xf-1.1] 浏览器保持打开 ${Math.round(holdMs / 1000)} 秒（XF_HOLD_MS 可调）。`);
      log.info("==========================================================");
      await sleep(holdMs);
      emitJobStep("pool_snapshot", "done", "半自动：筛选已完成，铺货由人工在窗口内点击", {
        catOk,
        douyinOk,
        priceOk,
        selectedAll,
        holdMs,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await xfSaveFailArtifacts(page, browserContext, traceActive, msg);
      throw err;
    } finally {
      await xfDiscardTraceIfAny(browserContext, traceActive);
    }
  },
};
