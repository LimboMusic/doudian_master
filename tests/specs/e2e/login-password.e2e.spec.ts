import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";

import { doudianAssertWorkbenchLoggedIn, doudianPerformPasswordLogin } from "../../actions/doudian/password-login.js";
import { resolveRepoRoot } from "../../support/repo-root.js";

type UtilsDist = {
  appConfig: { baseUrl: string; storageStatePath: string };
  saveStorageState: (context: import("playwright").BrowserContext) => Promise<void>;
};

function truthyEnv(v: string | undefined): boolean {
  return ["1", "true", "yes", "on"].includes((v ?? "").trim().toLowerCase());
}

test.describe("password login 真网 E2E @douyin-e2e", () => {
  test.beforeAll(() => {
    test.skip(!truthyEnv(process.env.DOUDIAN_E2E_LOGIN), "Set DOUDIAN_E2E_LOGIN=1 to run");
  });

  test("performPasswordLogin 后可打开工作台", async ({ browser }, testInfo) => {
    test.skip(!truthyEnv(process.env.DOUDIAN_PASSWORD_LOGIN), "Requires DOUDIAN_PASSWORD_LOGIN=1");
    expect(process.env.DOUDIAN_LOGIN_EMAIL?.trim(), "DOUDIAN_LOGIN_EMAIL").toBeTruthy();
    expect(process.env.DOUDIAN_LOGIN_PASSWORD?.trim(), "DOUDIAN_LOGIN_PASSWORD").toBeTruthy();

    const root = resolveRepoRoot(import.meta.url);
    const href = pathToFileURL(path.join(root, "dist", "utils", "index.js")).href;
    const { appConfig, saveStorageState } = (await import(href)) as UtilsDist;

    // 复用 CLI 的 storage-state 路径；若文件损坏则跳过注入（避免 Playwright 抛 SyntaxError）
    let storageState: string | undefined;
    try {
      if (fs.statSync(appConfig.storageStatePath).isFile()) {
        JSON.parse(fs.readFileSync(appConfig.storageStatePath, "utf8"));
        storageState = appConfig.storageStatePath;
      }
    } catch {
      storageState = undefined;
    }

    const context = await browser.newContext({
      ...(storageState ? { storageState } : {}),
      recordVideo: { dir: testInfo.outputPath("videos") },
    });
    const page = await context.newPage();
    try {
      // eslint-disable-next-line no-console -- E2E operator visibility
      console.log(`[e2e-login] storage path (STORAGE_STATE_PATH): ${appConfig.storageStatePath}`);

      {
        const p = testInfo.outputPath("landing.png");
        await page.screenshot({ fullPage: true, path: p });
        await testInfo.attach("landing.png", { path: p, contentType: "image/png" });
      }

      await doudianPerformPasswordLogin(page, appConfig.baseUrl);

      {
        const p = testInfo.outputPath("after-password-login.png");
        await page.screenshot({ fullPage: true, path: p });
        await testInfo.attach("after-password-login.png", { path: p, contentType: "image/png" });
      }

      const session = await doudianAssertWorkbenchLoggedIn(page, appConfig.baseUrl);
      expect(session.finalUrl).toMatch(/ffa\/mshop\/homepage/i);

      {
        const p = testInfo.outputPath("workbench.png");
        await page.screenshot({ fullPage: true, path: p });
        await testInfo.attach("workbench.png", { path: p, contentType: "image/png" });
      }

      if (truthyEnv(process.env.DOUDIAN_SAVE_SESSION_AFTER_LOGIN)) {
        await saveStorageState(context);
        // eslint-disable-next-line no-console -- E2E operator visibility
        console.log(`[e2e-login] wrote storage state: ${appConfig.storageStatePath}`);
      } else {
        // eslint-disable-next-line no-console -- E2E operator visibility
        console.log("[e2e-login] set DOUDIAN_SAVE_SESSION_AFTER_LOGIN=1 to persist storage state");
      }
    } finally {
      const video = page.video();
      await page.close().catch(() => {});
      await context.close().catch(() => {});
      // 仅在失败时保留录屏（避免本地堆积）；失败时 Playwright 产物会留在 test-results/ 下
      if (video && testInfo.status === testInfo.expectedStatus) {
        const p = await video.path().catch(() => null);
        if (p) fs.rmSync(p, { force: true });
      }
    }
  });
});
