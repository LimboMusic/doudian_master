import type { FeatureModule } from "../types.js";
import { log, openWorkbenchAndAssertLoggedIn } from "../../utils/index.js";

/**
 * 打开后台根路径观察落地页，再跳转工作台并校验登录态（需已有 storageState）。
 */
export const loginFeature: FeatureModule = {
  id: "login",
  displayName: "登录",
  async run({ page, baseUrl }) {
    const root = `${baseUrl}/`;
    log.info("[login] 打开后台根路径:", root);
    await page.goto(root, { waitUntil: "domcontentloaded", timeout: 120_000 });
    await new Promise((r) => setTimeout(r, 2000));
    log.info("[login] 根路径落地 URL:", page.url());

    log.info("[login] 继续校验工作台登录态…");
    const r = await openWorkbenchAndAssertLoggedIn(page, baseUrl);
    log.info("[login] 工作台 HTTP", r.httpStatus, "URL:", r.finalUrl);
    log.info("[login] 完成：后台与会话可用（后续可在此补充账号切换等步骤）");
  },
};
