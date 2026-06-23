/**
 * 自动化流程：为指定抖店商品添加"福利品通用促销"限时优惠
 *
 * 用法：
 *   npx tsx scripts/set-limit-sale-coupon.ts <商品ID>
 *
 * 示例：
 *   npx tsx scripts/set-limit-sale-coupon.ts 3812454755066839304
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

    // 点搜索按钮（文字为"搜索"的按钮）
    const templateSearchBtn = page.locator("button", { hasText: "搜索" }).first();
    await templateSearchBtn.click();
    await page.waitForTimeout(3000);
    await screenshot(page, "02-search-result");

    // ── 3. 找结果行并点编辑 ─────────────────────────────────
    console.log("✏️  找编辑按钮...");
    // 含有模板名的行（tr 或 div，取最靠近的可点击编辑链接）
    const editBtn = page
      .locator("a, button", { hasText: "编辑" })
      .first();
    await editBtn.waitFor({ timeout: 15_000 });
    await editBtn.click();
    console.log("✏️  已点编辑，等待跳转...");

    // ── 3. 等待编辑页加载（可能有网络错误，自动刷新一次）──────
    await page.waitForTimeout(3000);
    if (page.url().includes("error") || (await page.title()).includes("错误")) {
      console.log("🔄 检测到错误页，刷新...");
      await page.reload({ waitUntil: "networkidle" });
    }
    await page.waitForLoadState("networkidle");
    await screenshot(page, "02-edit-page");

    // ── 4. 点「添加商品」 ─────────────────────────────────────
    console.log("➕ 点击「添加商品」...");
    const addBtn = page.locator("button", { hasText: "添加商品" }).first();
    await addBtn.waitFor({ timeout: 15_000 });
    await addBtn.click();
    await page.waitForTimeout(1000);
    await screenshot(page, "03-add-dialog");

    // ── 5. 输入商品 ID 并搜索 ────────────────────────────────
    console.log(`🔎 搜索商品 ID: ${PRODUCT_ID}`);
    // 弹窗中找搜索输入框（placeholder 含「商品」「ID」等）
    const dialog = page.locator('[role="dialog"], .ant-modal-content').first();
    const searchInput = dialog
      .locator("input")
      .filter({ hasText: "" })
      .first();
    await searchInput.waitFor({ timeout: 10_000 });
    await searchInput.fill(PRODUCT_ID);

    const searchBtn = dialog
      .locator("button", { hasText: "搜索" })
      .first();
    await searchBtn.click();
    await page.waitForTimeout(2000);
    await screenshot(page, "04-search-result");

    // ── 6. 选第一个商品 ───────────────────────────────────────
    console.log("☑️  选择第一个搜索结果...");
    const firstCheckbox = dialog
      .locator("table tbody tr")
      .first()
      .locator("input[type=checkbox], .ant-checkbox-input")
      .first();
    await firstCheckbox.check();
    await page.waitForTimeout(500);

    const confirmBtn = dialog
      .locator("button", { hasText: "确定" })
      .first();
    await confirmBtn.click();
    console.log("✅ 已点确定，等待商品行出现...");
    await page.waitForTimeout(2000);
    await screenshot(page, "05-product-added");

    // ── 7. 在新增行填写直降和限购 ────────────────────────────
    console.log("💰 填写直降金额和每人限购...");
    // 找到包含该商品 ID 的行（或最后一行新增行）
    const productRow = page
      .locator("table tbody tr")
      .filter({ hasText: PRODUCT_ID })
      .first();

    // 直降金额输入框（第一个数字输入框）
    const discountInput = productRow.locator("input[type=number], input").nth(0);
    await discountInput.fill(DISCOUNT_AMOUNT);
    await discountInput.press("Tab");

    // 每人限购输入框（第二个）
    const limitInput = productRow.locator("input[type=number], input").nth(1);
    await limitInput.fill(PER_PERSON_LIMIT);
    await limitInput.press("Tab");

    await page.waitForTimeout(500);
    await screenshot(page, "06-filled");

    // ── 8. 提交 ───────────────────────────────────────────────
    console.log("🚀 点击「提交」...");
    const submitBtn = page
      .locator("button", { hasText: "提交" })
      .last();
    await submitBtn.click();
    await page.waitForTimeout(2000);
    await screenshot(page, "07-after-submit");

    // ── 9. 弹窗点「仍要创建」 ──────────────────────────────────
    console.log("⏳ 等待确认弹窗...");
    const confirmDialog = page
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

    await page.waitForTimeout(3000);
    await screenshot(page, "08-done");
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
