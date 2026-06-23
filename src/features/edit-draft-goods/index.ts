import type { Page } from "playwright";
import type { FeatureModule } from "../types.js";
import { log } from "../../utils/index.js";
import {
  EDIT_DRAFT_GOODS_UI_FEATURE_ID,
  serializeJobStepLine,
  type EditDraftGoodsStepId,
  type JobStepPhase,
} from "./ui-pipeline.js";

function step(stepId: EditDraftGoodsStepId, phase: JobStepPhase, detail?: string, meta?: Record<string, unknown>) {
  log.info(serializeJobStepLine({ featureId: EDIT_DRAFT_GOODS_UI_FEATURE_ID, stepId, phase, detail, meta }));
}

/** 计算抖店平台字符数：中文/全角=2，【】=1各，ASCII=1 */
function platformLen(str: string): number {
  let count = 0;
  for (const ch of str) {
    const cp = ch.codePointAt(0)!;
    count += cp === 0x3010 || cp === 0x3011 ? 1 : cp > 0x7f ? 2 : 1;
  }
  return count;
}

function trimToLimit(text: string, maxPlatformChars: number): string {
  let result = text;
  while (platformLen(result) > maxPlatformChars) result = result.slice(0, -1);
  return result;
}

const EDIT_URL_BASE = "https://fxg.jinritemai.com/ffa/g/create";
const TITLE_MAX = 60;
const SHORT_TITLE_MAX = 24;

async function run(productId: string, prefix: string, keepImages: number, page: Page): Promise<void> {
  log.info("[edit-draft-goods] 开始编辑草稿:", productId);
  log.info("[edit-draft-goods] 前缀:", prefix, "保留详情图:", keepImages);

  // ── 1. 打开草稿编辑页 ──────────────────────────────────────
  step("open_edit_page", "active", productId);
  const editUrl = `${EDIT_URL_BASE}?product_id=${productId}&entrance=draft`;
  await page.goto(editUrl, { waitUntil: "domcontentloaded", timeout: 60_000 });

  const titleInput = page.locator("#pg-title-input");
  await titleInput.waitFor({ timeout: 30_000 });
  await page.waitForTimeout(2000);

  const origTitle = await titleInput.inputValue();
  log.info("[edit-draft-goods] 原标题:", origTitle);
  step("open_edit_page", "done", origTitle);

  // ── 2. 修改标题与短标题 ────────────────────────────────────
  step("edit_title", "active");
  const prefixLen = platformLen(prefix);

  const newTitle = origTitle.startsWith(prefix)
    ? origTitle
    : prefix + trimToLimit(origTitle, TITLE_MAX - prefixLen);

  const origBody = origTitle.startsWith(prefix) ? origTitle.slice(prefix.length) : origTitle;
  const newShortTitle = prefix + trimToLimit(origBody, SHORT_TITLE_MAX - prefixLen);

  await titleInput.fill(newTitle);
  await page.waitForTimeout(300);

  const shortInput = page.getByPlaceholder("建议填写简明准确");
  if (await shortInput.isVisible({ timeout: 3000 }).catch(() => false)) {
    await shortInput.fill(newShortTitle);
    await page.waitForTimeout(300);
  } else {
    log.warn("[edit-draft-goods] 未找到短标题输入框，跳过");
  }

  step("edit_title", "done", newTitle, {
    titleLen: platformLen(newTitle),
    shortTitle: newShortTitle,
    shortLen: platformLen(newShortTitle),
  });
  log.info("[edit-draft-goods] 新标题:", newTitle, `(${platformLen(newTitle)})`);
  log.info("[edit-draft-goods] 新短标题:", newShortTitle, `(${platformLen(newShortTitle)})`);

  // ── 3. 设置无品牌 ──────────────────────────────────────────
  step("set_no_brand", "active");
  const noBrandLink = page.getByRole("link", { name: "无品牌" }).first();
  if (await noBrandLink.isVisible({ timeout: 3000 }).catch(() => false)) {
    await noBrandLink.click();
    await page.waitForTimeout(600);
    step("set_no_brand", "done");
    log.info("[edit-draft-goods] 已设置无品牌");
  } else {
    step("set_no_brand", "warn", "未找到「无品牌」链接，请手动设置");
    log.warn("[edit-draft-goods] 未找到「无品牌」链接");
  }

  // ── 4. 主图3:4智能裁剪 ─────────────────────────────────────
  step("crop_main_image", "active");
  const cropBtn = page.getByText("从1:1主图智能裁剪").first();
  if (await cropBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
    await cropBtn.click();
    await page.waitForTimeout(1000);
    step("crop_main_image", "done");
    log.info("[edit-draft-goods] 已点击主图智能裁剪");
  } else {
    step("crop_main_image", "warn", "未找到「从1:1主图智能裁剪」，可能已裁剪或无1:1主图");
    log.warn("[edit-draft-goods] 未找到主图裁剪按钮");
  }

  // ── 5. 采纳满件折扣 ────────────────────────────────────────
  step("adopt_discount", "active");
  const adoptBtn = page.getByText("一键采纳").first();
  if (await adoptBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
    await adoptBtn.click();
    await page.waitForTimeout(600);
    step("adopt_discount", "done");
    log.info("[edit-draft-goods] 已采纳满件折扣");
  } else {
    step("adopt_discount", "skipped", "未找到「一键采纳」，可能无满件折扣方案");
    log.info("[edit-draft-goods] 未找到「一键采纳」，跳过");
  }

  // ── 6. 清理商品详情图 ──────────────────────────────────────
  step("clean_detail_images", "active");
  const deleteLocator = page.locator("i.styles_iconDelete__y_88a");
  const initial = await deleteLocator.count();
  let current = initial;

  while (current > keepImages) {
    const btns = page.locator("i.styles_iconDelete__y_88a");
    if ((await btns.count()) <= keepImages) break;
    await btns.nth(keepImages).click();
    await page.waitForTimeout(150);
    current = await deleteLocator.count();
  }

  step("clean_detail_images", "done", `${initial} → ${current} 张`, {
    initial,
    final: current,
    kept: keepImages,
  });
  log.info("[edit-draft-goods] 详情图:", initial, "→", current, "张");

  // ── 7. 保存草稿 ────────────────────────────────────────────
  step("save_draft", "active");
  const saveBtn = page.getByRole("button", { name: "保存草稿" }).last();
  await saveBtn.waitFor({ timeout: 10_000 });
  await saveBtn.click();
  await page.waitForTimeout(2500);

  const saved = await page.getByText("草稿最后保存于").isVisible({ timeout: 5000 }).catch(() => false);
  if (saved) {
    step("save_draft", "done", `商品 ${productId} 保存成功`);
    log.info("[edit-draft-goods] ✅ 草稿已保存:", productId);
  } else {
    step("save_draft", "warn", "未检测到保存成功标志，请确认页面状态");
    log.warn("[edit-draft-goods] 未检测到「草稿最后保存于」，请检查页面");
  }
}

export const editDraftGoodsFeature: FeatureModule = {
  id: "edit-draft-goods",
  displayName: "编辑草稿商品（改标题/无品牌/裁主图/删详情图/保存）",
  async run({ page }) {
    const productId = (process.env.DOUDIAN_PRODUCT_ID ?? "").trim();
    if (!productId) {
      throw new Error("[edit-draft-goods] 需要设置环境变量 DOUDIAN_PRODUCT_ID=<商品ID>");
    }
    const prefix = (process.env.EDIT_DRAFT_PREFIX ?? "【福利款】").trim() || "【福利款】";
    const keepImages = Math.max(1, Number(process.env.EDIT_DRAFT_KEEP_IMAGES ?? "3") || 3);
    await run(productId, prefix, keepImages, page);
  },
};
