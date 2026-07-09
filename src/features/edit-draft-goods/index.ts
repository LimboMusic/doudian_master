import type { Page } from "playwright";
import type { FeatureModule } from "../types.js";
import { log } from "../../utils/index.js";
import { fetchDraftProductIds } from "./move-list-fetcher.js";
import {
  getPendingIds,
  loadState,
  markDone,
  recordFailure,
  resetId,
} from "./state.js";
import {
  EDIT_DRAFT_GOODS_UI_FEATURE_ID,
  serializeJobStepLine,
  type EditDraftGoodsProcessItemMeta,
  type EditDraftGoodsStateSnapshotMeta,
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
const AGE_14_PLUS_TEXT = "14周岁以上";

async function getAgeValue(page: Page): Promise<string> {
  return (
    (await page
      .locator("[attr-field-id='适用年龄']")
      .locator(".ecom-g-select-selection-item-content, [class*='selection-item-content']")
      .allTextContents()
      .catch(() => []))
  )
    .map((text) => text.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join(" ");
}

/**
 * 抖店编辑页常弹「新手引导」浮层（class 含 ecom-guide），其气泡会拦截页面点击
 * （报错：ecom-guide-single-content-wrapper ... intercepts pointer events）。
 * 尽力关闭：点引导内的「我知道了/跳过/关闭」按钮或关闭图标，兜底按 Esc。
 */
async function dismissGuideOverlay(page: Page): Promise<void> {
  const labels = ["我知道了", "知道了", "跳过", "跳过引导", "关闭", "完成", "下一步"];
  for (let round = 0; round < 6; round++) {
    const guide = page.locator("[class*='ecom-guide']").first();
    if (!(await guide.isVisible({ timeout: 300 }).catch(() => false))) break;
    let acted = false;
    for (const label of labels) {
      const btn = page.locator("[class*='ecom-guide']").getByText(label, { exact: true }).first();
      if (await btn.isVisible({ timeout: 200 }).catch(() => false)) {
        await btn.click({ timeout: 1500, force: true }).catch(() => {});
        acted = true;
        await page.waitForTimeout(300);
      }
    }
    const closeIcon = page
      .locator("[class*='ecom-guide'] [class*='close'], [class*='ecom-guide'] .anticon-close")
      .first();
    if (await closeIcon.isVisible({ timeout: 200 }).catch(() => false)) {
      await closeIcon.click({ timeout: 1500, force: true }).catch(() => {});
      acted = true;
      await page.waitForTimeout(300);
    }
    if (!acted) {
      await page.keyboard.press("Escape").catch(() => {});
      await page.waitForTimeout(300);
      break;
    }
  }
}

async function clearAgeSelections(page: Page): Promise<void> {
  const ageField = page.locator("[attr-field-id='适用年龄']").first();
  for (let i = 0; i < 10; i++) {
    const removeButtons = ageField.locator(".ecom-g-select-selection-item-remove, [class*='selection-item-remove']");
    if ((await removeButtons.count()) === 0) return;
    await removeButtons.first().click({ timeout: 5000, force: true }).catch(() => {});
    await page.waitForTimeout(200);
  }
}

async function editOneProduct(productId: string, prefix: string, keepImages: number, page: Page): Promise<void> {
  log.info("[edit-draft-goods] 开始编辑草稿:", productId);
  log.info("[edit-draft-goods] 前缀:", prefix, "保留详情图:", keepImages);

  // ── 1. 打开草稿编辑页 ──────────────────────────────────────
  step("open_edit_page", "active", productId);
  const editUrl = `${EDIT_URL_BASE}?product_id=${productId}&entrance=draft`;
  await page.goto(editUrl, { waitUntil: "domcontentloaded", timeout: 60_000 });

  const titleInput = page.locator("#pg-title-input");
  await titleInput.waitFor({ timeout: 30_000 });
  await page.waitForTimeout(2000);

  // 关掉可能盖住操作区的「新手引导」浮层
  await dismissGuideOverlay(page).catch(() => {});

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
  // 先尝试 role=link，再 fallback 到 getByText（抖店用 <a> 或 <span> 都有可能）
  const noBrandByRole = page.getByRole("link", { name: "无品牌" }).first();
  const noBrandByText = page.getByText("无品牌", { exact: true }).first();
  const noBrandLink = (await noBrandByRole.isVisible({ timeout: 3000 }).catch(() => false))
    ? noBrandByRole
    : noBrandByText;
  if (await noBrandLink.isVisible({ timeout: 3000 }).catch(() => false)) {
    await noBrandLink.scrollIntoViewIfNeeded().catch(() => {});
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

  // ── 5b. 设置适用年龄 14周岁以上（尽力而为：失败只告警，不中断保存）──
  step("set_age_14_plus", "active");
  try {
    await dismissGuideOverlay(page).catch(() => {});
    const ageRow = page.locator("[attr-field-id='适用年龄']").first();
    if (await ageRow.isVisible({ timeout: 5000 }).catch(() => false)) {
      const currentVal = await getAgeValue(page);
      if (currentVal.includes(AGE_14_PLUS_TEXT)) {
        step("set_age_14_plus", "skipped", `已是: ${currentVal.trim()}`);
        log.info("[edit-draft-goods] 适用年龄已是14周岁以上，跳过");
      } else {
        await clearAgeSelections(page);
        await ageRow
          .locator(".ecom-g-select-selector, [class*='select-selector']")
          .click({ timeout: 5000, force: true });
        await page.waitForTimeout(1000);
        let opt14 = page.locator(".ecom-g-select-tree-node-content-wrapper").filter({ hasText: AGE_14_PLUS_TEXT }).first();
        if (!(await opt14.isVisible({ timeout: 1500 }).catch(() => false))) {
          opt14 = page.getByText(AGE_14_PLUS_TEXT, { exact: true }).last();
        }
        if (await opt14.isVisible({ timeout: 1000 }).catch(() => false)) {
          await opt14.click({ timeout: 5000, force: true });
          await page.waitForTimeout(800);
          const selectedAge = await getAgeValue(page);
          if (selectedAge.includes(AGE_14_PLUS_TEXT)) {
            step("set_age_14_plus", "done", selectedAge);
            log.info("[edit-draft-goods] 已设置适用年龄：", selectedAge);
          } else {
            step("set_age_14_plus", "warn", `选择后仍不是14周岁以上: ${selectedAge || "空"}`);
            log.warn("[edit-draft-goods] 适用年龄选择后校验失败:", selectedAge || "空");
          }
        } else {
          step("set_age_14_plus", "warn", "未找到「14周岁以上」选项，跳过");
          log.warn("[edit-draft-goods] 未找到适用年龄「14周岁以上」选项");
        }
      }
    } else {
      step("set_age_14_plus", "skipped", "未找到「适用年龄」字段");
      log.info("[edit-draft-goods] 未找到「适用年龄」字段，跳过");
    }
  } catch (ageErr) {
    const msg = ageErr instanceof Error ? ageErr.message : String(ageErr);
    step("set_age_14_plus", "warn", `年龄步骤失败已跳过: ${msg.slice(0, 120)}`);
    log.warn("[edit-draft-goods] 适用年龄步骤失败，已跳过继续保存草稿:", msg.slice(0, 200));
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

  // ── 7. 收尾：默认只保存草稿；EDIT_DRAFT_PUBLISH=1 才发布 ─────
  const shouldPublish = (process.env.EDIT_DRAFT_PUBLISH ?? "").trim() === "1";

  if (!shouldPublish) {
    step("save_draft", "active");
    const saveBtn = page.getByRole("button", { name: "保存草稿" }).last();
    await saveBtn.waitFor({ timeout: 10_000 });
    await saveBtn.click();
    await page.waitForTimeout(2500);

    const saved = await page.getByText(/草稿最后保存于/).isVisible({ timeout: 5000 }).catch(() => false);
    if (saved) {
      step("save_draft", "done", `商品 ${productId} 草稿已保存`);
      log.info("[edit-draft-goods] ✅ 草稿已保存:", productId);
    } else {
      step("save_draft", "warn", "未检测到「草稿最后保存于」，请确认页面状态");
      log.warn("[edit-draft-goods] ⚠️ 未检测到草稿保存标志，请检查页面");
    }
    return;
  }

  // ── 7b. 发布商品（仅当 EDIT_DRAFT_PUBLISH=1）────────────────
  step("publish_product", "active");
  const publishBtn = page.getByRole("button", { name: "发布商品" }).last();
  await publishBtn.waitFor({ timeout: 10_000 });
  await publishBtn.click();
  await page.waitForTimeout(3000);

  // 检查是否仍有验证错误（填写检查面板）
  const errorPanelVisible = await page.getByText(/个错误问题待处理/).isVisible({ timeout: 2000 }).catch(() => false);
  if (errorPanelVisible) {
    // 收集页面上所有"必填"错误字段名
    const errorFields = await page.locator("text=该项为必填").locator("xpath=ancestor::*[2]").allTextContents().catch(() => [] as string[]);
    const errorSummary = errorFields.map((t) => t.replace(/\s+/g, " ").trim()).join(" | ").slice(0, 300);
    throw new Error(`发布失败，必填项未填: ${errorSummary || "（见页面检查面板）"}`);
  }

  const published =
    (await page.getByText("发布成功").isVisible({ timeout: 5000 }).catch(() => false)) ||
    (await page.getByText("审核中").isVisible({ timeout: 2000 }).catch(() => false)) ||
    (await page.getByText("商品已提交").isVisible({ timeout: 2000 }).catch(() => false));

  if (published) {
    step("publish_product", "done", `商品 ${productId} 发布成功`);
    log.info("[edit-draft-goods] ✅ 商品已发布:", productId);
  } else {
    step("publish_product", "warn", "未检测到发布成功标志，请确认页面状态");
    log.warn("[edit-draft-goods] ⚠️ 未检测到发布成功标志，请检查页面");
  }
}

function parseManualIds(): string[] {
  const idsRaw = (process.env.DOUDIAN_PRODUCT_IDS ?? "").trim();
  if (idsRaw) {
    return idsRaw.split(/[,\n]+/).map((s) => s.trim()).filter(Boolean);
  }
  const single = (process.env.DOUDIAN_PRODUCT_ID ?? "").trim();
  return single ? [single] : [];
}

function emitStateSnapshot(meta: EditDraftGoodsStateSnapshotMeta): void {
  step("state_snapshot", "done", undefined, meta as unknown as Record<string, unknown>);
}

function emitProcessItem(meta: EditDraftGoodsProcessItemMeta): void {
  step("process_item", "done", meta.productId, meta as unknown as Record<string, unknown>);
}

export const editDraftGoodsFeature: FeatureModule = {
  id: "edit-draft-goods",
  displayName: "编辑草稿商品（改标题/无品牌/裁主图/年龄/删详情图/默认存草稿·EDIT_DRAFT_PUBLISH=1发布）",
  async run({ page }) {
    const prefix = (process.env.EDIT_DRAFT_PREFIX ?? "【福利款】").trim() || "【福利款】";
    const keepImages = Math.max(1, Number(process.env.EDIT_DRAFT_KEEP_IMAGES ?? "3") || 3);
    const maxRetries = Math.max(1, Number(process.env.EDIT_DRAFT_MAX_RETRIES ?? "3") || 3);

    const manualIds = parseManualIds();

    if (manualIds.length > 0) {
      log.info(`[edit-draft-goods] 手动模式：共 ${manualIds.length} 个商品`);
      for (let i = 0; i < manualIds.length; i++) {
        log.info(`[edit-draft-goods] 处理 ${i + 1}/${manualIds.length}: ${manualIds[i]}`);
        await editOneProduct(manualIds[i], prefix, keepImages, page);
      }
      return;
    }

    // ── 批量模式：从 move list 拉 ID + 状态文件 ──────────────
    const draftIds = await fetchDraftProductIds();

    let state = loadState();

    const resetIdEnv = (process.env.RESET_PRODUCT_ID ?? "").trim();
    if (resetIdEnv) {
      resetId(resetIdEnv);
      state = loadState();
      log.info("[edit-draft-goods] 已重置商品 ID:", resetIdEnv);
    }

    const pending = getPendingIds(draftIds, state);
    if (!pending.length) {
      log.info("[edit-draft-goods] 本次无待处理商品");
      return;
    }

    const snapshotMeta: EditDraftGoodsStateSnapshotMeta = {
      doneCount: state.done.length,
      retryingCount: Object.keys(state.retries).length,
      failedCount: state.failed.length,
      pendingCount: pending.length,
    };
    emitStateSnapshot(snapshotMeta);
    log.info(
      `[edit-draft-goods] 批量模式：已完成 ${snapshotMeta.doneCount}，待重试 ${snapshotMeta.retryingCount}，` +
        `已失败 ${snapshotMeta.failedCount}，本次待处理 ${snapshotMeta.pendingCount}`,
    );

    let successCount = 0;
    let failCount = 0;
    const total = pending.length;

    for (let i = 0; i < pending.length; i++) {
      const productId = pending[i];
      log.info(`[edit-draft-goods] 处理 ${i + 1}/${total}: ${productId}`);
      try {
        await editOneProduct(productId, prefix, keepImages, page);
        markDone(productId);
        successCount++;
        emitProcessItem({
          productId,
          result: "success",
          current: i + 1,
          total,
          retryCount: 0,
        });
      } catch (err) {
        const { status, retryCount } = recordFailure(productId, maxRetries);
        if (status === "failed") failCount++;
        emitProcessItem({
          productId,
          result: status,
          current: i + 1,
          total,
          retryCount,
        });
        log.error(`[edit-draft-goods] 商品 ${productId} 处理失败 (${retryCount}/${maxRetries}):`, err);
      }
    }

    const finalState = loadState();
    log.info(
      `[edit-draft-goods] 批量汇总：本次处理 ${total}，成功 ${successCount}，失败 ${failCount}`,
    );
    if (finalState.failed.length) {
      log.warn(
        `[edit-draft-goods] 以下商品已达最大重试次数，需人工介入：[${finalState.failed.join(", ")}]`,
      );
    }
  },
};
