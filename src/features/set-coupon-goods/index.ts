import path from "node:path";
import fs from "node:fs";
import type { Page } from "playwright";
import type { FeatureModule } from "../types.js";
import { log } from "../../utils/index.js";
import { appConfig } from "../../utils/index.js";
import {
  SET_COUPON_GOODS_UI_FEATURE_ID,
  serializeJobStepLine,
  type SetCouponGoodsStepId,
  type JobStepPhase,
} from "./ui-pipeline.js";

function step(stepId: SetCouponGoodsStepId, phase: JobStepPhase, detail?: string) {
  log.info(serializeJobStepLine({ featureId: SET_COUPON_GOODS_UI_FEATURE_ID, stepId, phase, detail }));
}

const COUPON_LIST_URL =
  "https://fxg.jinritemai.com/ffa/marketing/coupon/home?tab=manage";

/** 模板优惠券 ID（商品优惠券 打8折） */
const COUPON_ID = "7654427489674723622";

async function screenshot(page: Page, name: string, dir: string) {
  const file = path.join(dir, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  log.info(`[set-coupon-goods] 📸 ${name} →`, file);
}

async function run(
  productId: string,
  page: Page,
  browserContext: import("playwright").BrowserContext,
): Promise<void> {
  const screenshotDir = path.join(
    appConfig.root,
    ".data",
    "coupon-goods-screenshots",
  );
  fs.mkdirSync(screenshotDir, { recursive: true });

  const ss = (p: Page, name: string) => screenshot(p, name, screenshotDir);

  log.info("[set-coupon-goods] 商品ID:", productId, "优惠券模板:", COUPON_ID);

  // ── 1. 打开优惠券管理列表 ──────────────────────────────────
  step("open_coupon_list", "active");
  await page.goto(COUPON_LIST_URL, {
    waitUntil: "domcontentloaded",
    timeout: 60_000,
  });
  await page.waitForTimeout(3000);
  await ss(page, "01-list");
  step("open_coupon_list", "done");

  // ── 2. 找到目标优惠券行，点「查看/编辑」（在新 tab 打开）──
  log.info("[set-coupon-goods] 找优惠券 ID:", COUPON_ID);
  step("open_edit", "active", `券 ID: ${COUPON_ID}`);
  const couponRow = page
    .locator("tr")
    .filter({ hasText: `ID:${COUPON_ID}` })
    .first();
  await couponRow.waitFor({ timeout: 15_000 });

  const [editPage] = await Promise.all([
    browserContext.waitForEvent("page"),
    couponRow.getByText("查看/编辑").first().click(),
  ]);

  await editPage.waitForLoadState("domcontentloaded");
  await editPage.waitForTimeout(3000);

  if (
    editPage.url().includes("error") ||
    (await editPage.title()).includes("错误")
  ) {
    log.info("[set-coupon-goods] 检测到错误页，刷新...");
    await editPage.reload({ waitUntil: "domcontentloaded" });
    await editPage.waitForTimeout(3000);
  }
  await ss(editPage, "02-edit-page");
  step("open_edit", "done");

  // ── 3. 点「添加商品」 ─────────────────────────────────────
  log.info("[set-coupon-goods] 点击「添加商品」...");
  step("add_product", "active");
  const addBtn = editPage.getByText("添加商品").first();
  await addBtn.waitFor({ timeout: 15_000 });
  await addBtn.click();
  await editPage.waitForTimeout(1500);
  await ss(editPage, "03-add-dialog");

  // ── 4. 在弹窗内输入商品 ID 并搜索 ─────────────────────────
  log.info("[set-coupon-goods] 搜索商品 ID:", productId);
  step("search_product", "active", productId);
  const idInput = editPage.getByPlaceholder("请输入商品ID").first();
  await idInput.waitFor({ timeout: 10_000 });
  await idInput.fill(productId);
  await idInput.press("Enter");
  await editPage.waitForTimeout(2000);
  await ss(editPage, "04-search-result");
  step("search_product", "done");

  // ── 5. 勾选第一条搜索结果 ─────────────────────────────────
  log.info("[set-coupon-goods] 勾选商品...");
  step("select_product", "active");
  // 优先找包含商品 ID 的行内 checkbox，否则取弹窗内第二个（第一个是全选）
  const resultRow = editPage
    .locator("tr")
    .filter({ hasText: productId })
    .first();

  let checked = false;
  if (await resultRow.isVisible().catch(() => false)) {
    await resultRow.locator("input[type=checkbox]").first().click({ force: true });
    checked = true;
  }
  if (!checked) {
    // 降级：弹窗内第二个 checkbox（第一个是全选 header）
    const allCbs = editPage.locator(
      '[role="dialog"] input[type=checkbox], [class*="drawer"] input[type=checkbox]',
    );
    await allCbs.nth(1).click({ force: true });
  }
  await editPage.waitForTimeout(500);

  // ── 6. 点「选择」确认 ─────────────────────────────────────
  log.info("[set-coupon-goods] 点「选择」...");
  const selectBtn = editPage
    .getByRole("button", { name: "选择" })
    .or(editPage.getByText("选择").last());
  await selectBtn.first().waitFor({ timeout: 5_000 });
  await selectBtn.first().click();
  await editPage.waitForTimeout(2000);
  await ss(editPage, "05-product-added");
  step("select_product", "done");
  step("add_product", "done");

  // ── 7. 提交 ───────────────────────────────────────────────
  log.info("[set-coupon-goods] 点击「提交」...");
  step("submit", "active");
  const submitBtn = editPage.getByRole("button", { name: "提交" }).last();
  await submitBtn.waitFor({ timeout: 10_000 });
  await submitBtn.click();
  await editPage.waitForTimeout(2000);
  await ss(editPage, "06-after-submit");
  step("submit", "done");

  // ── 8. 确认弹窗「仍要创建」（低价风险提醒，需等约 5 s）──
  log.info("[set-coupon-goods] 等待确认弹窗...");
  step("confirm_create", "active");
  try {
    const riskDialog = editPage
      .locator('[role="dialog"]')
      .filter({ hasText: "仍要创建" })
      .first();
    await riskDialog.waitFor({ timeout: 10_000 });
    log.info("[set-coupon-goods] 出现低价风险弹窗，等待 5 s...");
    await editPage.waitForTimeout(5000);
    await riskDialog.getByRole("button", { name: "仍要创建" }).first().click();
    log.info("[set-coupon-goods] 已点「仍要创建」");
    step("confirm_create", "done");
  } catch {
    log.info("[set-coupon-goods] 未出现低价风险弹窗，视为直接提交成功");
    step("confirm_create", "skipped", "未出现低价风险弹窗");
  }

  await editPage.waitForTimeout(3000);
  await ss(editPage, "07-done");
  log.info("[set-coupon-goods] 🎉 流程完成，截图目录:", screenshotDir);
}

export const setCouponGoodsFeature: FeatureModule = {
  id: "set-coupon-goods",
  displayName: "优惠券添加商品（8折券模板）",
  async run({ page, browserContext }) {
    const productId = (process.env.DOUDIAN_PRODUCT_ID ?? "").trim();
    if (!productId) {
      throw new Error(
        "[set-coupon-goods] 需要设置环境变量 DOUDIAN_PRODUCT_ID=<商品ID>",
      );
    }
    if (!browserContext) {
      throw new Error("[set-coupon-goods] browserContext 未传入");
    }
    await run(productId, page, browserContext);
  },
};
