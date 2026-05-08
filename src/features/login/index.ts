import type { FeatureModule } from "../types.js";
import { log } from "../../utils/logger.js";

/**
 * 对应页面：抖店登录 / 账号切换（按实际 URL 在 run 内补充 goto）
 */
export const loginFeature: FeatureModule = {
  id: "login",
  displayName: "登录",
  async run({ page, baseUrl }) {
    await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
    log.info("[login] 已打开入口，请在此补充选择器与流程");
  },
};
