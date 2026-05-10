import type { FeatureModule } from "../types.js";
import { log } from "../../utils/logger.js";

/**
 * 用当前 storageState 打开工作台，根据落地 URL / 标题粗略判断是否仍处于登录态。
 */
export const sessionVerifyFeature: FeatureModule = {
  id: "session-verify",
  displayName: "登录态校验（工作台）",
  async run({ page, baseUrl }) {
    const target = `${baseUrl}/ffa/mshop/homepage/index`;
    log.info("[session-verify] 打开:", target);
    const res = await page.goto(target, {
      waitUntil: "domcontentloaded",
      timeout: 120_000,
    });
    await new Promise((r) => setTimeout(r, 3000));
    const finalUrl = page.url();
    const title = await page.title().catch(() => "");
    log.info("[session-verify] HTTP", res?.status(), "URL:", finalUrl);
    log.info("[session-verify] title:", title.slice(0, 160));

    const onWorkbench = /homepage|ffa\/mshop\/homepage/i.test(finalUrl);
    const loginWall =
      /login|passport|signin|sso|binding|扫码|账号登录/i.test(finalUrl) ||
      /登录|扫码|账号密码/i.test(title);

    if (loginWall && !onWorkbench) {
      throw new Error(
        "[session-verify] 仍在登录相关页，storageState 可能失效或未包含抖店 Cookie",
      );
    }
    log.info("[session-verify] 通过：已进入工作台路径或未命中典型登录页特征");
  },
};
