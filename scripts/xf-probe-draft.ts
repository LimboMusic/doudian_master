/**
 * 一次性探路脚本（探 + 关弹窗，不点铺货）：晓风「选品中心 → 立即铺货 → 抖店草稿箱」流程 DOM 侦察。
 *
 * 已知真实流程（来自用户）：直达低价好物 URL → 关掉「去授权」弹窗与「插件未安装」提示
 * → 进左侧「选品中心」→ 商品上的「立即铺货」会存到抖店草稿箱。
 *
 * 本脚本：复用本地抖店 storageState 直达 URL，自动关弹窗，进选品中心后 dump：
 * 各 frame 的 URL/可点文案/关键词命中（福利/玩偶/铺货/草稿/价格/批量）+ 截图 + HTML，
 * 落盘 .data/xf-probe/<时间戳>/。**不点「立即铺货」**（避免误建草稿）。
 *
 * 跑法（headed）： PLAYWRIGHT_HEADED=1 npx tsx scripts/xf-probe-draft.ts
 */
import fs from "node:fs";
import path from "node:path";
import type { Frame, Page } from "playwright";
import { appConfig, launchContext, launchEdgePersistentContext, log } from "../src/utils/index.js";

const KEYWORDS = /候选|草稿|批量|福利|玩偶|毛绒|铺货|利润|售价|亏|进货|价|选品|立即/;
const LOW_GOODS_URL =
  (process.env.XF_SUPER_GOODS_URL ?? "").trim() ||
  "https://xfdyorder.zzbtool.com/zzb_super_goods_xf/index.html#/home/aliFindLowGoods";

function outDir(): string {
  const dir = path.join(appConfig.root, ".data", "xf-probe", String(Date.now()));
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

async function settle(page: Page, ms = 1500): Promise<void> {
  await new Promise((r) => setTimeout(r, ms));
  await page.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => {});
}

/** 关掉进入页面后的默认弹窗：去授权弹窗（点取消/关闭窗口/不再显示）、通用对话框 X */
async function dismissPopups(page: Page): Promise<void> {
  const labels = ["取消", "关闭窗口", "不再显示", "关闭", "我知道了", "稍后再说"];
  for (let round = 0; round < 3; round++) {
    let acted = false;
    for (const f of page.frames()) {
      for (const label of labels) {
        const loc = f.getByText(label, { exact: true }).first();
        try {
          if (await loc.isVisible({ timeout: 500 }).catch(() => false)) {
            await loc.click({ timeout: 2000 }).catch(() => {});
            log.info("[probe] 关弹窗点击:", label);
            acted = true;
            await new Promise((r) => setTimeout(r, 400));
          }
        } catch {
          /* next */
        }
      }
      for (const css of [".el-dialog__close", ".ant-modal-close", "[aria-label='Close']", ".close-btn"]) {
        const x = f.locator(css).first();
        try {
          if (await x.isVisible({ timeout: 300 }).catch(() => false)) {
            await x.click({ timeout: 1500 }).catch(() => {});
            log.info("[probe] 关弹窗点击(X):", css);
            acted = true;
            await new Promise((r) => setTimeout(r, 400));
          }
        } catch {
          /* next */
        }
      }
    }
    if (!acted) break;
  }
}

async function dumpFrame(frame: Frame): Promise<{
  url: string;
  clickableTexts: string[];
  keywordHits: string[];
}> {
  const clickableTexts = await frame
    .evaluate(() => {
      const sel =
        "a, button, [role='button'], [role='link'], [role='tab'], [role='menuitem'], [role='checkbox'], li, input, .el-menu-item, .menu-item, .tab, .nav-item";
      const out = new Set<string>();
      for (const el of Array.from(document.querySelectorAll(sel))) {
        const r = (el as HTMLElement).getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        const ph = (el as HTMLInputElement).placeholder || "";
        const t = ((el as HTMLElement).innerText || el.textContent || ph || "")
          .replace(/\s+/g, " ")
          .trim();
        if (t && t.length <= 40) out.add(ph ? `[input]${t}` : t);
      }
      return Array.from(out);
    })
    .catch(() => [] as string[]);
  return { url: frame.url(), clickableTexts, keywordHits: clickableTexts.filter((t) => KEYWORDS.test(t)) };
}

async function dumpStage(page: Page, dir: string, stage: string): Promise<void> {
  const safe = stage.replace(/[^\w-]/g, "_");
  log.info(`[probe] ====== 阶段: ${stage} | url=${page.url().slice(0, 90)} ======`);
  await page.screenshot({ path: path.join(dir, `${safe}.png`), fullPage: true }).catch(() => {});
  const frames = page.frames();
  const report: unknown[] = [];
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    const info = await dumpFrame(f);
    report.push({ index: i, ...info });
    if (info.keywordHits.length)
      log.info(`[probe] frame#${i} ${info.url.slice(0, 70)} 命中:`, info.keywordHits.join(" | "));
    const html = await f.content().catch(() => "");
    if (html) fs.writeFileSync(path.join(dir, `${safe}.frame${i}.html`), html, "utf8");
  }
  fs.writeFileSync(path.join(dir, `${safe}.frames.json`), JSON.stringify(report, null, 2), "utf8");
}

/** 在所有 frame 里找包含给定文字的可点元素并点击 */
async function clickByTextAnyFrame(page: Page, text: string): Promise<boolean> {
  for (const exact of [true, false]) {
    for (const f of page.frames()) {
      const loc = f.getByText(text, { exact }).first();
      try {
        if (await loc.isVisible({ timeout: 1200 }).catch(() => false)) {
          await loc.scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => {});
          await loc.click({ timeout: 5000 });
          log.info("[probe] 已点击菜单:", text, `(exact=${exact})`, "@", f.url().slice(0, 60));
          return true;
        }
      } catch {
        /* next frame */
      }
    }
  }
  return false;
}

/** 轮询若干秒，反复关掉异步晚弹的「去授权 / 插件」弹窗（弹窗会盖住菜单导致点不动） */
async function dismissPopupsUntilClear(page: Page, totalMs = 10_000): Promise<void> {
  const deadline = Date.now() + totalMs;
  while (Date.now() < deadline) {
    await dismissPopups(page);
    await new Promise((r) => setTimeout(r, 1200));
  }
}

async function main(): Promise<void> {
  const dir = outDir();
  log.info("[probe] 产物目录:", dir);
  /** XF_USE_EDGE=1：用系统真实 Edge persistent profile（带晓风插件/授权/1688登录），须先完全退出 Edge */
  const useEdge = ["1", "true", "yes", "on"].includes((process.env.XF_USE_EDGE ?? "").trim().toLowerCase());
  log.info("[probe] 启动方式:", useEdge ? "系统 Edge persistent (XF_USE_EDGE)" : "vanilla chromium + storageState");
  const { page, close } = useEdge ? await launchEdgePersistentContext() : await launchContext();

  try {
    log.info("[probe] 1) 直达低价好物 URL:", LOW_GOODS_URL);
    await page.goto(LOW_GOODS_URL, { waitUntil: "domcontentloaded", timeout: 180_000 });
    await settle(page, 3500);
    await dismissPopupsUntilClear(page, 10_000);
    await settle(page, 1200);
    await dumpStage(page, dir, "01-landing");

    log.info("[probe] 2) 进入「选品中心」");
    await dismissPopupsUntilClear(page, 6000);
    const ok = await clickByTextAnyFrame(page, "选品中心");
    if (!ok) log.warn("[probe] 未点到「选品中心」菜单（看 01-landing dump 找真实文案）");
    await settle(page, 3500);
    await dismissPopups(page);
    await settle(page, 1500);
    await dumpStage(page, dir, "02-xuanpin");

    log.info("[probe] 完成首轮 dump。浏览器保持 150s——");
    log.info("[probe] 请手动:①点开/设置 福利品+玩偶+价格筛选 ②找到「立即铺货」按钮（先别点）让我看真实样子。");
    await new Promise((r) => setTimeout(r, 150_000));
    await dumpStage(page, dir, "03-manual");
  } catch (err) {
    log.error("[probe] 出错:", err);
    await dumpStage(page, dir, "99-error").catch(() => {});
  } finally {
    await close();
    log.info("[probe] 已关闭浏览器。产物:", dir);
  }
}

main().catch((e) => {
  log.error(e);
  process.exitCode = 1;
});
