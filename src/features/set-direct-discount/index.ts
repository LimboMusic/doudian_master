import path from "node:path";
import fs from "node:fs";
import type { Page } from "playwright";
import type { FeatureModule } from "../types.js";
import { log } from "../../utils/logger.js";
import { appConfig } from "../../utils/index.js";
import {
  SET_DIRECT_DISCOUNT_UI_FEATURE_ID,
  serializeJobStepLine,
  type SetDirectDiscountStepId,
  type JobStepPhase,
} from "./ui-pipeline.js";

function step(stepId: SetDirectDiscountStepId, phase: JobStepPhase, detail?: string) {
  log.info(serializeJobStepLine({ featureId: SET_DIRECT_DISCOUNT_UI_FEATURE_ID, stepId, phase, detail }));
}

const LIMIT_SALE_URL = "https://fxg.jinritemai.com/ffa/marketing/tools/limitsales";
const TEMPLATE_NAME = "福利品通用促销";
const DISCOUNT_AMOUNT = "10";
const PER_PERSON_LIMIT = "5";

async function screenshot(page: Page, name: string, dir: string) {
  const file = path.join(dir, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  log.info(`📸 ${name} → ${file}`);
}

async function run(productId: string, page: Page, browserContext: import("playwright").BrowserContext): Promise<void> {
  const screenshotDir = path.join(appConfig.root, ".data", "direct-discount-screenshots");
  fs.mkdirSync(screenshotDir, { recursive: true });

  const ss = (p: Page, name: string) => screenshot(p, name, screenshotDir);

  log.info(`[set-direct-discount] 商品ID: ${productId}`);

  // ── 1. 进入单品直降列表 ────────────────────────────────────
  step("open_list", "active");
  await page.goto(LIMIT_SALE_URL, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.waitForTimeout(3000);
  await ss(page, "01-list");
  step("open_list", "done");

  // ── 2. 搜索「福利品通用促销」模板 ──────────────────────────
  log.info(`[set-direct-discount] 搜索模板：${TEMPLATE_NAME}`);
  step("search_template", "active", TEMPLATE_NAME);
  const nameInput = page.locator('input[placeholder*="活动名称"]').first();
  await nameInput.waitFor({ timeout: 15_000 });
  await nameInput.fill(TEMPLATE_NAME);
  await page.locator("button", { hasText: "查询" }).first().click();
  await page.waitForTimeout(3000);
  await ss(page, "02-search-result");
  step("search_template", "done");

  // ── 3. 点编辑（在新 tab 打开）────────────────────────────────
  log.info("[set-direct-discount] 点编辑...");
  step("open_edit", "active");
  const editBtn = page
    .locator("table tbody tr")
    .filter({ hasText: TEMPLATE_NAME })
    .first()
    .locator("text=编辑");
  await editBtn.waitFor({ timeout: 15_000 });

  const [editPage] = await Promise.all([
    browserContext.waitForEvent("page"),
    editBtn.click(),
  ]);

  await editPage.waitForLoadState("domcontentloaded");
  await editPage.waitForTimeout(3000);

  if (editPage.url().includes("error") || (await editPage.title()).includes("错误")) {
    log.info("[set-direct-discount] 检测到错误页，刷新...");
    await editPage.reload({ waitUntil: "domcontentloaded" });
    await editPage.waitForTimeout(3000);
  }
  await ss(editPage, "02-edit-page");
  step("open_edit", "done");

  // ── 4. 添加商品 ────────────────────────────────────────────
  log.info("[set-direct-discount] 点击「添加商品」...");
  step("add_product", "active");
  const addBtn = editPage.locator("button", { hasText: "添加商品" }).first();
  await addBtn.waitFor({ timeout: 15_000 });
  await addBtn.click();
  await editPage.waitForTimeout(1000);
  await ss(editPage, "03-add-dialog");

  // ── 5. 在弹窗内按商品 ID 搜索 ──────────────────────────────
  log.info(`[set-direct-discount] 搜索商品 ID: ${productId}`);
  step("search_product", "active", productId);
  const drawer = editPage
    .locator('[class*="ecom-mcenter-drawer"]:not([class*="mask"]):not([class*="wrap"])')
    .first();
  await drawer.waitFor({ timeout: 10_000 });

  const searchInput = drawer
    .locator('input[placeholder*="请输入"], input:not([readonly]):not([type="search"])')
    .first();
  await searchInput.waitFor({ timeout: 10_000 });
  await searchInput.fill(productId);

  await drawer
    .locator('[class*="anticon-search"], [class*="icon-search"], button[class*="search"]')
    .first()
    .click({ force: true });
  await editPage.waitForTimeout(2000);
  await ss(editPage, "04-search-result");
  step("search_product", "done");

  // ── 6. 选中目标商品行 ──────────────────────────────────────
  log.info("[set-direct-discount] 选择目标商品...");
  step("select_product", "active");
  const targetRow = drawer
    .locator("table tbody tr")
    .filter({ hasText: productId })
    .first();
  await targetRow.waitFor({ timeout: 10_000 });
  await targetRow
    .locator("input[type=checkbox], [class*='checkbox-input']")
    .first()
    .click({ force: true });
  await editPage.waitForTimeout(500);

  await drawer.locator("button", { hasText: "确定" }).first().click();
  log.info("[set-direct-discount] 已点确定，等待商品行出现...");
  await editPage.waitForTimeout(2000);
  await ss(editPage, "05-product-added");
  step("select_product", "done");
  step("add_product", "done");

  // ── 7. 填写直降金额和每人限购 ──────────────────────────────
  log.info("[set-direct-discount] 填写直降金额和每人限购...");
  step("fill_discount", "active", `直降 ${DISCOUNT_AMOUNT} 元 / 限购 ${PER_PERSON_LIMIT} 件`);
  const productRow = editPage
    .locator("table tbody tr")
    .filter({ hasText: productId })
    .first();

  const discountInput = productRow
    .locator("input:not([type=checkbox]):not([readonly])")
    .nth(0);
  await discountInput.fill(DISCOUNT_AMOUNT);
  await discountInput.press("Tab");

  const limitSelect = productRow.locator('[class*="select-selector"]').first();
  await limitSelect.click();
  await editPage.waitForTimeout(500);
  await editPage
    .locator('[class*="ecom-mcenter-select-item"]')
    .filter({ hasText: new RegExp(`^${PER_PERSON_LIMIT}$`) })
    .first()
    .click();
  await editPage.waitForTimeout(500);
  await ss(editPage, "06-filled");
  step("fill_discount", "done");

  // ── 8. 提交 ────────────────────────────────────────────────
  log.info("[set-direct-discount] 点击「提交」...");
  step("submit", "active");
  await editPage.locator("button", { hasText: "提交" }).last().click();
  await editPage.waitForTimeout(2000);
  await ss(editPage, "07-after-submit");
  step("submit", "done");

  // ── 9. 确认弹窗「仍要创建」 ───────────────────────────────
  log.info("[set-direct-discount] 等待确认弹窗...");
  step("confirm_create", "active");
  const confirmDialog = editPage
    .locator('[role="dialog"], .ant-modal-content')
    .filter({ hasText: "仍要创建" })
    .first();
  try {
    await confirmDialog.waitFor({ timeout: 8_000 });
    await confirmDialog.locator("button", { hasText: "仍要创建" }).first().click();
    log.info("[set-direct-discount] 已点「仍要创建」");
    step("confirm_create", "done");
  } catch {
    log.info("[set-direct-discount] 未出现仍要创建弹窗，直接提交成功");
    step("confirm_create", "skipped", "未出现低价风险弹窗");
  }

  await editPage.waitForTimeout(3000);
  await ss(editPage, "08-done");
  log.info("[set-direct-discount] 🎉 流程完成！截图保存在:", screenshotDir);
}

export const setDirectDiscountFeature: FeatureModule = {
  id: "set-direct-discount",
  displayName: "单品直降（添加商品到福利品通用促销）",
  async run({ page, browserContext }) {
    const productId = (process.env.DOUDIAN_PRODUCT_ID ?? "").trim();
    if (!productId) {
      throw new Error(
        "[set-direct-discount] 需要设置环境变量 DOUDIAN_PRODUCT_ID=<商品ID>",
      );
    }
    if (!browserContext) {
      throw new Error("[set-direct-discount] browserContext 未传入");
    }
    await run(productId, page, browserContext);
  },
};
