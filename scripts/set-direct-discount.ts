/**
 * 自动化流程：为指定抖店商品添加"福利品通用促销"单品直降活动
 *
 * 用法：
 *   npx tsx scripts/set-direct-discount.ts <商品ID>
 *
 * 示例：
 *   npx tsx scripts/set-direct-discount.ts 3812454755066839304
 */

import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const repoRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const storageStatePath = path.join(repoRoot, ".data", "storage-state.json");
const screenshotDir = path.join(repoRoot, ".data", "coupon-screenshots");

const PRODUCT_ID = process.argv[2] ?? "3812454755066839304";
const LIMIT_SALE_URL =
  "https://fxg.jinritemai.com/ffa/marketing/tools/limitsales";
const TEMPLATE_NAME = "福利品通用促销";

/** 直降金额（元） */
const DISCOUNT_AMOUNT = "10";
/** 每人限购（件） */
const PER_PERSON_LIMIT = "5";

fs.mkdirSync(screenshotDir, { recursive: true });

async function screenshot(page: import("playwright").Page, name: string) {
  const file = path.join(screenshotDir, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  console.log(`📸 ${name} → ${file}`);
}

async function main() {
  console.log(`🚀 商品ID: ${PRODUCT_ID}`);

  if (!fs.existsSync(storageStatePath)) {
    console.error(`❌ 找不到 storage-state.json: ${storageStatePath}`);
    process.exit(1);
  }

  const browser = await chromium.launch({ headless: false, slowMo: 200 });
  const ctx = await browser.newContext({ storageState: storageStatePath });
  const page = await ctx.newPage();

  try {
    // ── 1. 进入限时限量购列表 ─────────────────────────────────
    console.log("📂 导航到限时限量购列表...");
    await page.goto(LIMIT_SALE_URL, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await page.waitForTimeout(3000);
    await screenshot(page, "01-list");

    // ── 2. 搜索「福利品通用促销」模板 ────────────────────────
    console.log(`🔍 搜索模板：${TEMPLATE_NAME}`);
    // 活动名称输入框
    const nameInput = page.locator('input[placeholder*="活动名称"]').first();
    await nameInput.waitFor({ timeout: 15_000 });
    await nameInput.fill(TEMPLATE_NAME);

    // 点查询按钮（文字为"查询"的按钮）
    const templateSearchBtn = page.locator("button", { hasText: "查询" }).first();
    await templateSearchBtn.click();
    await page.waitForTimeout(3000);
    await screenshot(page, "02-search-result");

    // ── 3. 找结果行并点编辑（链接在新 tab 打开）─────────────────
    console.log("✏️  找编辑按钮...");
    const editBtn = page
      .locator("table tbody tr")
      .filter({ hasText: TEMPLATE_NAME })
      .first()
      .locator("text=编辑");
    await editBtn.waitFor({ timeout: 15_000 });

    const [editPage] = await Promise.all([
      ctx.waitForEvent("page"),
      editBtn.click(),
    ]);
    console.log("✏️  已点编辑，等待新页面...");

    await editPage.waitForLoadState("domcontentloaded");
    await editPage.waitForTimeout(3000);

    // 检测错误页自动刷新
    if (editPage.url().includes("error") || (await editPage.title()).includes("错误")) {
      console.log("🔄 检测到错误页，刷新...");
      await editPage.reload({ waitUntil: "domcontentloaded" });
      await editPage.waitForTimeout(3000);
    }
    await screenshot(editPage, "02-edit-page");

    // ── 4. 点「添加商品」 ─────────────────────────────────────
    console.log("➕ 点击「添加商品」...");
    const addBtn = editPage.locator("button", { hasText: "添加商品" }).first();
    await addBtn.waitFor({ timeout: 15_000 });
    await addBtn.click();
    await editPage.waitForTimeout(1000);
    await screenshot(editPage, "03-add-dialog");

    // ── 5. 在弹窗内输入商品 ID 并搜索 ─────────────────────────
    console.log(`🔎 搜索商品 ID: ${PRODUCT_ID}`);
    // 等待 ecom-mcenter-drawer 出现（弹窗容器）
    const drawer = editPage.locator('[class*="ecom-mcenter-drawer"]:not([class*="mask"]):not([class*="wrap"])').first();
    await drawer.waitFor({ timeout: 10_000 });
    // 找到 placeholder 含"商品信息"的文本输入框（跳过 readonly combobox）
    const searchInput = drawer.locator('input[placeholder*="请输入"], input:not([readonly]):not([type="search"])').first();
    await searchInput.waitFor({ timeout: 10_000 });
    await searchInput.fill(PRODUCT_ID);
    // 点搜索按钮（magnifying glass icon 或 anticon-search）
    const dialogSearchBtn = drawer.locator('[class*="anticon-search"], [class*="icon-search"], button[class*="search"]').first();
    await dialogSearchBtn.click({ force: true });
    await editPage.waitForTimeout(2000);
    await screenshot(editPage, "04-search-result");

    // ── 6. 找到包含目标商品 ID 的行并选中 ────────────────────
    console.log("☑️  选择目标商品...");
    const targetRow = drawer
      .locator("table tbody tr")
      .filter({ hasText: PRODUCT_ID })
      .first();
    await targetRow.waitFor({ timeout: 10_000 });
    const firstCheckbox = targetRow
      .locator("input[type=checkbox], [class*='checkbox-input']")
      .first();
    await firstCheckbox.click({ force: true });
    await editPage.waitForTimeout(500);

    const confirmBtn = drawer.locator("button", { hasText: "确定" }).first();
    await confirmBtn.click();
    console.log("✅ 已点确定，等待商品行出现...");
    await editPage.waitForTimeout(2000);
    await screenshot(editPage, "05-product-added");

    // ── 7. 在新增行填写直降和限购 ────────────────────────────
    console.log("💰 填写直降金额和每人限购...");
    const productRow = editPage
      .locator("table tbody tr")
      .filter({ hasText: PRODUCT_ID })
      .first();

    const discountInput = productRow.locator("input:not([type=checkbox]):not([readonly])").nth(0);
    await discountInput.fill(DISCOUNT_AMOUNT);
    await discountInput.press("Tab");

    // 每人购是 Ant Design Select（内部 input readonly），点击 selector 容器打开下拉
    const limitSelect = productRow.locator('[class*="select-selector"]').first();
    await limitSelect.click();
    await editPage.waitForTimeout(500);
    // 选项出现在页面级 portal 里，用 ecom-mcenter-select-item 类匹配
    await editPage
      .locator('[class*="ecom-mcenter-select-item"]')
      .filter({ hasText: new RegExp(`^${PER_PERSON_LIMIT}$`) })
      .first()
      .click();
    await editPage.waitForTimeout(500);
    await screenshot(editPage, "06-filled");

    // ── 8. 提交 ───────────────────────────────────────────────
    console.log("🚀 点击「提交」...");
    const submitBtn = editPage.locator("button", { hasText: "提交" }).last();
    await submitBtn.click();
    await editPage.waitForTimeout(2000);
    await screenshot(editPage, "07-after-submit");

    // ── 9. 弹窗点「仍要创建」 ──────────────────────────────────
    console.log("⏳ 等待确认弹窗...");
    const confirmDialog = editPage
      .locator('[role="dialog"], .ant-modal-content')
      .filter({ hasText: "仍要创建" })
      .first();

    try {
      await confirmDialog.waitFor({ timeout: 8_000 });
      const stillCreateBtn = confirmDialog
        .locator("button", { hasText: "仍要创建" })
        .first();
      await stillCreateBtn.click();
      console.log("✅ 已点「仍要创建」");
    } catch {
      console.log("ℹ️  未出现仍要创建弹窗，直接提交成功");
    }

    await editPage.waitForTimeout(3000);
    await screenshot(editPage, "08-done");
    console.log("🎉 流程完成！截图保存在:", screenshotDir);
  } catch (err) {
    await screenshot(page, "error-state");
    console.error("❌ 出错:", err);
    throw err;
  } finally {
    await browser.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
