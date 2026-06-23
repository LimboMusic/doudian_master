/**
 * 自动化流程：为指定抖店商品添加"8折优惠券"（模板 ID: 7654427489674723622）
 *
 * 用法：
 *   npx tsx scripts/set-coupon-goods.ts <商品ID>
 *
 * 示例：
 *   npx tsx scripts/set-coupon-goods.ts 3812454755066839304
 */

import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const repoRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const storageStatePath = path.join(repoRoot, ".data", "storage-state.json");
const screenshotDir = path.join(repoRoot, ".data", "coupon-goods-screenshots");

const PRODUCT_ID = process.argv[2] ?? "";
const COUPON_LIST_URL =
  "https://fxg.jinritemai.com/ffa/marketing/coupon/home?tab=manage";

/** 模板优惠券 ID（商品优惠券 打8折） */
const COUPON_ID = "7654427489674723622";

if (!PRODUCT_ID) {
  console.error("❌ 用法: npx tsx scripts/set-coupon-goods.ts <商品ID>");
  process.exit(1);
}

fs.mkdirSync(screenshotDir, { recursive: true });

async function screenshot(page: import("playwright").Page, name: string) {
  const file = path.join(screenshotDir, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  console.log(`📸 ${name} → ${file}`);
}

async function main() {
  console.log(`🚀 商品ID: ${PRODUCT_ID}，优惠券模板: ${COUPON_ID}`);

  if (!fs.existsSync(storageStatePath)) {
    console.error(`❌ 找不到 storage-state.json: ${storageStatePath}`);
    process.exit(1);
  }

  const browser = await chromium.launch({ headless: false, slowMo: 200 });
  const ctx = await browser.newContext({ storageState: storageStatePath });
  const page = await ctx.newPage();

  try {
    // ── 1. 打开优惠券管理列表 ─────────────────────────────────
    console.log("📂 导航到优惠券管理列表...");
    await page.goto(COUPON_LIST_URL, {
      waitUntil: "domcontentloaded",
      timeout: 60_000,
    });
    await page.waitForTimeout(3000);
    await screenshot(page, "01-list");

    // ── 2. 找到目标优惠券行，点「查看/编辑」（新 tab 打开）──
    console.log(`🔍 找优惠券 ID: ${COUPON_ID}`);
    const couponRow = page
      .locator("tr")
      .filter({ hasText: `ID:${COUPON_ID}` })
      .first();
    await couponRow.waitFor({ timeout: 15_000 });

    const [editPage] = await Promise.all([
      ctx.waitForEvent("page"),
      couponRow.getByText("查看/编辑").first().click(),
    ]);

    await editPage.waitForLoadState("domcontentloaded");
    await editPage.waitForTimeout(3000);

    if (
      editPage.url().includes("error") ||
      (await editPage.title()).includes("错误")
    ) {
      console.log("🔄 检测到错误页，刷新...");
      await editPage.reload({ waitUntil: "domcontentloaded" });
      await editPage.waitForTimeout(3000);
    }
    await screenshot(editPage, "02-edit-page");

    // ── 3. 点「添加商品」 ─────────────────────────────────────
    console.log("➕ 点击「添加商品」...");
    const addBtn = editPage.getByText("添加商品").first();
    await addBtn.waitFor({ timeout: 15_000 });
    await addBtn.click();
    await editPage.waitForTimeout(1500);
    await screenshot(editPage, "03-add-dialog");

    // ── 4. 在弹窗内输入商品 ID 并搜索 ─────────────────────────
    console.log(`🔎 搜索商品 ID: ${PRODUCT_ID}`);
    const idInput = editPage.getByPlaceholder("请输入商品ID").first();
    await idInput.waitFor({ timeout: 10_000 });
    await idInput.fill(PRODUCT_ID);
    await idInput.press("Enter");
    await editPage.waitForTimeout(2000);
    await screenshot(editPage, "04-search-result");

    // ── 5. 勾选第一条搜索结果 ─────────────────────────────────
    console.log("☑️  勾选商品...");
    const resultRow = editPage
      .locator("tr")
      .filter({ hasText: PRODUCT_ID })
      .first();

    let checked = false;
    if (await resultRow.isVisible().catch(() => false)) {
      await resultRow.locator("input[type=checkbox]").first().click({ force: true });
      checked = true;
    }
    if (!checked) {
      const allCbs = editPage.locator(
        '[role="dialog"] input[type=checkbox], [class*="drawer"] input[type=checkbox]',
      );
      await allCbs.nth(1).click({ force: true });
    }
    await editPage.waitForTimeout(500);

    // ── 6. 点「选择」确认 ─────────────────────────────────────
    console.log("✅ 点「选择」...");
    const selectBtn = editPage
      .getByRole("button", { name: "选择" })
      .or(editPage.getByText("选择").last());
    await selectBtn.first().waitFor({ timeout: 5_000 });
    await selectBtn.first().click();
    await editPage.waitForTimeout(2000);
    await screenshot(editPage, "05-product-added");

    // ── 7. 提交 ───────────────────────────────────────────────
    console.log("🚀 点击「提交」...");
    const submitBtn = editPage.getByRole("button", { name: "提交" }).last();
    await submitBtn.waitFor({ timeout: 10_000 });
    await submitBtn.click();
    await editPage.waitForTimeout(2000);
    await screenshot(editPage, "06-after-submit");

    // ── 8. 确认弹窗「仍要创建」（低价风险提醒，需等约 5 s）──
    console.log("⏳ 等待确认弹窗...");
    try {
      const riskDialog = editPage
        .locator('[role="dialog"]')
        .filter({ hasText: "仍要创建" })
        .first();
      await riskDialog.waitFor({ timeout: 10_000 });
      console.log("⚠️  出现低价风险弹窗，等待 5 s...");
      await editPage.waitForTimeout(5000);
      await riskDialog.getByRole("button", { name: "仍要创建" }).first().click();
      console.log("✅ 已点「仍要创建」");
    } catch {
      console.log("ℹ️  未出现低价风险弹窗，视为直接提交成功");
    }

    await editPage.waitForTimeout(3000);
    await screenshot(editPage, "07-done");
    console.log("🎉 流程完成！截图保存在:", screenshotDir);
  } catch (err) {
    await screenshot(page, "error-state").catch(() => {});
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
