/**
 * 晓风「批量加入草稿箱」半自动脚本 v1（脚本筛选，人工点铺货）。
 *
 * 业务口径（用户确认）：
 * - 页面 = 晓风「1688低价货源」(#/home/aliFindLowGoods)。
 * - 筛选：所属类目 → 玩具 → 公仔、玩偶、娃娃；代发价(进货价) ≤ 15。
 * - 选品 → 批量铺货(按模板，首次定价>进货价) → 进抖店草稿箱。
 *
 * 半自动策略：脚本尽力完成「关弹窗 → 选类目 → 设代发价≤15 → 查询 → 全选」，
 * 任一步失败只告警不中断；随后浏览器**保持打开**一段时间，由你在窗口里：
 *   ① 补齐脚本没做到的筛选；② 点底部「批量铺货」、确认上货模板（首次定价>进货价）。
 * （「批量铺货」跨 frame 协调选中，疑似依赖晓风插件，故交给人工，最稳。）
 *
 * 跑法（须先完全退出 Edge）：
 *   EDGE_USER_DATA_DIR=system npx tsx scripts/xf-draft-bulk.ts
 * 可选：XF_HOLD_MS 控制结束前保持打开的毫秒数（默认 1800000=30分钟）。
 */
import fs from "node:fs";
import path from "node:path";
import type { Frame, Page } from "playwright";
import { log } from "../src/utils/index.js";
import {
  launchXiaofengBrowser,
  navigateToXiaofengViaDoudian,
} from "../src/features/competitor-monitor/adapters/xiaofeng/capability.js";

const LOW_GOODS_URL =
  (process.env.XF_SUPER_GOODS_URL ?? "").trim() ||
  "https://xfdyorder.zzbtool.com/zzb_super_goods_xf/index.html#/home/aliFindLowGoods";
const PRICE_MAX = Number(process.env.XF_PRICE_MAX || "15") || 15;
const HOLD_MS = Number(process.env.XF_HOLD_MS || "1800000") || 1_800_000;

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function settle(page: Page, ms = 1500): Promise<void> {
  await sleep(ms);
  await page.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => {});
}

/** 反复关掉「去授权 / 插件未安装 / 促销」等默认弹窗（异步晚弹，盖住操作区） */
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
          log.info("[bulk] 关弹窗:", label);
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

/** 等到内嵌的 air.1688 商品 iframe 出现并返回它 */
async function waitAirFrame(page: Page, timeoutMs = 30_000): Promise<Frame | null> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const f = page.frames().find((fr) => fr.url().includes("air.1688.com"));
    if (f) return f;
    await sleep(800);
  }
  return null;
}

/** 尽力：所属类目 → 玩具 → 公仔、玩偶、娃娃（hover 展开后点子项；失败只告警） */
async function selectDollCategory(air: Frame): Promise<boolean> {
  try {
    const toy = air.getByText("玩具", { exact: true }).first();
    if (!(await toy.isVisible({ timeout: 4000 }).catch(() => false))) {
      log.warn("[bulk] 未找到「玩具」类目入口，请手动选类目");
      return false;
    }
    await toy.scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => {});
    await toy.hover({ timeout: 4000 }).catch(() => {});
    await sleep(800);
    /** 子项文案：精确「公仔、玩偶、娃娃」，兜底含「玩偶」 */
    const sub = air.getByText("公仔、玩偶、娃娃", { exact: true }).first();
    const target = (await sub.isVisible({ timeout: 2500 }).catch(() => false))
      ? sub
      : air.getByText(/公仔.*玩偶|玩偶.*娃娃/).first();
    if (await target.isVisible({ timeout: 2500 }).catch(() => false)) {
      await sleep(700); // 等级联菜单滑入稳定，否则 not stable 点不中
      await target.click({ timeout: 5000, force: true });
      log.info("[bulk] 已选类目: 玩具 → 公仔、玩偶、娃娃");
      return true;
    }
    /** 没出二级菜单则直接点「玩具」当作粗筛 */
    await toy.click({ timeout: 4000 }).catch(() => {});
    log.warn("[bulk] 未出现「公仔、玩偶、娃娃」子项，已退而选「玩具」，请手动细化");
    return false;
  } catch (e) {
    log.warn("[bulk] 选类目失败，请手动:", String(e));
    return false;
  }
}

/** 尽力：密文面单支持 → 抖音（筛选区在 air iframe；先在「密文面单支持」行内点，再兜底全局） */
async function selectCiphertextDouyin(air: Frame): Promise<boolean> {
  try {
    const row = air
      .locator("div, section, li")
      .filter({ hasText: "密文面单支持" })
      .last();
    const inRow = row.getByText("抖音", { exact: true }).first();
    if (await inRow.isVisible({ timeout: 2500 }).catch(() => false)) {
      await inRow.click({ timeout: 4000 });
      log.info("[bulk] 已选 密文面单支持: 抖音（行内）");
      return true;
    }
    const any = air.getByText("抖音", { exact: true }).first();
    if (await any.isVisible({ timeout: 2000 }).catch(() => false)) {
      await any.click({ timeout: 4000 });
      log.info("[bulk] 已选 密文面单支持: 抖音（兜底）");
      return true;
    }
  } catch (e) {
    log.warn("[bulk] 选密文面单抖音失败:", String(e));
  }
  log.warn("[bulk] 未选到「密文面单支持: 抖音」，请手动");
  return false;
}

/** 尽力：展开「更多筛选」（代发价格区间藏在里面） */
async function clickMoreFilters(air: Frame): Promise<void> {
  const btn = air.getByText(/更多筛选/).first();
  if (await btn.isVisible({ timeout: 2500 }).catch(() => false)) {
    await btn.click({ timeout: 4000 }).catch(() => {});
    log.info("[bulk] 已展开「更多筛选」");
    await sleep(1000);
  } else {
    log.warn("[bulk] 未找到「更多筛选」按钮");
  }
}

/**
 * 代发价上限 = PRICE_MAX。代发价格是预设区间 chip（3/5/15/20/50/100元以下 + 自定义）。
 * 优先点「{max}元以下」chip；无精确 chip 时退到「自定义」输入框（两个 placeholder=请输入）。
 */
async function setPriceMax(air: Frame, max: number): Promise<boolean> {
  const chip = air.getByText(`${max}元以下`, { exact: true }).first();
  if (await chip.isVisible({ timeout: 2500 }).catch(() => false)) {
    await chip.click({ timeout: 4000 }).catch(() => {});
    log.info("[bulk] 已点代发价区间 chip:", `${max}元以下`);
    return true;
  }
  /** 兜底：自定义价格区间，第二个「请输入」为上限 */
  const customInputs = air.locator('input[placeholder="请输入"]');
  if ((await customInputs.count().catch(() => 0)) >= 2) {
    await customInputs.nth(1).fill(String(max)).catch(() => {});
    log.info("[bulk] 已在自定义代发价上限填:", max);
    return true;
  }
  log.warn("[bulk] 未找到代发价区间 chip / 自定义框，请手动设≤", max);
  return false;
}

/** 尽力：点查询/搜索/筛选 应用筛选 */
async function clickSearch(air: Frame): Promise<void> {
  for (const name of [/查询/, /筛选/, /搜索/]) {
    const btn = air.getByRole("button", { name }).first();
    if (await btn.isVisible({ timeout: 800 }).catch(() => false)) {
      await btn.click({ timeout: 4000 }).catch(() => {});
      log.info("[bulk] 已点查询/搜索");
      return;
    }
  }
}

/** 尽力：点底部「全选」（在晓风外壳 frame，文案可能拆节点，多策略） */
async function clickSelectAll(page: Page): Promise<boolean> {
  for (const f of page.frames()) {
    const byText = f.getByText("全选", { exact: true }).first();
    if (await byText.isVisible({ timeout: 600 }).catch(() => false)) {
      await byText.click({ timeout: 3000 }).catch(() => {});
      log.info("[bulk] 已点全选 @", f.url().slice(0, 50));
      return true;
    }
    const cb = f.locator("label:has-text('全选'), .select-all, [class*='selectAll']").first();
    if (await cb.isVisible({ timeout: 600 }).catch(() => false)) {
      await cb.click({ timeout: 3000 }).catch(() => {});
      log.info("[bulk] 已点全选(css) @", f.url().slice(0, 50));
      return true;
    }
  }
  log.warn("[bulk] 未找到「全选」，请手动勾选");
  return false;
}

/** 选中后进入铺货模板页；最终发布仍留给人工确认。 */
async function clickBatchUpload(page: Page): Promise<boolean> {
  for (const f of page.frames()) {
    const candidates = [
      f.getByText("批量铺货", { exact: true }).first(),
      f.getByRole("button", { name: /批量铺货/ }).first(),
    ];
    for (const loc of candidates) {
      if (await loc.isVisible({ timeout: 800 }).catch(() => false)) {
        await loc.click({ timeout: 5000, force: true });
        log.info("[bulk] 已点击「批量铺货」 @", f.url().slice(0, 100));
        await page.waitForTimeout(3000);
        return true;
      }
    }
  }
  log.warn("[bulk] 未找到「批量铺货」按钮");
  return false;
}

/** 读取模板页控件，便于按真实页面字段设置售价公式。 */
async function inspectPricingTemplate(page: Page): Promise<void> {
  const artifactDir = path.join(process.cwd(), ".data", "xf-artifacts");
  fs.mkdirSync(artifactDir, { recursive: true });
  for (const f of page.frames()) {
    const inputs = await f.locator("input").evaluateAll((els) =>
      (els as HTMLInputElement[]).map((el) => ({
        placeholder: el.placeholder,
        value: el.value,
        aria: el.getAttribute("aria-label"),
      })),
    ).catch(() => []);
    const text = await f.locator("body").innerText({ timeout: 3000 }).catch(() => "");
    if (inputs.length || /进货价|售价|定价|模板/.test(text)) {
      log.info("[bulk] 模板页 frame:", f.url().slice(0, 140));
      log.info("[bulk] 模板文本:", text.replace(/\\s+/g, " ").slice(0, 5000));
      log.info("[bulk] 模板输入:", JSON.stringify(inputs).slice(0, 5000));
      if (/授权已过期|去授权/.test(text)) {
        const shot = path.join(artifactDir, "xiaofeng-auth-expired.png");
        await page.screenshot({ path: shot, fullPage: false }).catch(() => {});
        log.info("[bulk] 授权过期截图:", shot);
      }
    }
  }
}

async function main(): Promise<void> {
  log.info("[bulk] 启动系统 Edge（须已退出 Edge）。store 应为已授权店铺。");
  const session = await launchXiaofengBrowser();
  let page = session.page;
  const close = session.close;
  try {
    if (process.env.XF_NAV_VIA_DOUYIN === "1") {
      log.info("[bulk] 采用 competitor-monitor 登录链路：注入 storage-state → 抖店工作台 → 服务市场 → 晓风");
      const routed = await navigateToXiaofengViaDoudian(session);
      if (!routed.bound) throw new Error("[bulk] 未能通过抖店服务市场进入晓风，已停止筛选");
      page = routed.page;
    } else {
      log.info("[bulk] 打开 1688低价货源:", LOW_GOODS_URL);
      await page.goto(LOW_GOODS_URL, { waitUntil: "domcontentloaded", timeout: 180_000 });
    }
    await settle(page, 3500);
    await dismissPopups(page);

    const air = await waitAirFrame(page);
    if (!air) {
      log.warn("[bulk] 未找到 air.1688 商品 iframe；可能未登录1688或页面结构变化，转人工。");
    } else {
      log.info("[bulk] 已定位 air.1688 商品 iframe");
      await dismissPopups(page, 2);
      await selectDollCategory(air);
      await sleep(1200);
      await selectCiphertextDouyin(air);
      await sleep(1000);
      await clickMoreFilters(air);
      await setPriceMax(air, PRICE_MAX);
      await clickSearch(air);
      await settle(page, 2500);
      await dismissPopups(page, 2);
      const selected = await clickSelectAll(page);
      if (selected && process.env.XF_AUTO_BATCH_UPLOAD === "1") {
        await clickBatchUpload(page);
        await inspectPricingTemplate(page);
      }
    }

    log.info("==========================================================");
    log.info("[bulk] 自动筛选阶段结束。请在打开的 Edge 窗口里手动完成铺货：");
    log.info("[bulk] ① 检查/补齐筛选：玩具→公仔玩偶娃娃、代发价≤" + PRICE_MAX + "、密文面单抖音");
    log.info("[bulk] ② 确认底部「全选」已勾（已选 N 个商品）");
    log.info("[bulk] ③ 点底部「批量铺货」（确认上货模板：首次定价>进货价）");
    log.info("[bulk] ④ 商品进「铺货预览」页(?activeKey=newpreview) → 点「单店铺货」→ 等全部上货完成");
    log.info("[bulk] ⑤ 抖店草稿箱查看：https://fxg.jinritemai.com/ffa/g/draft");
    log.info("[bulk] 浏览器将保持打开 " + Math.round(HOLD_MS / 1000) + " 秒，完成后可直接关或等其自动结束。");
    log.info("==========================================================");
    await sleep(HOLD_MS);
  } catch (err) {
    log.error("[bulk] 出错:", err);
  } finally {
    await close();
    log.info("[bulk] 已关闭浏览器。");
  }
}

main().catch((e) => {
  log.error(e);
  process.exitCode = 1;
});
