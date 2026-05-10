import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test.describe("login password E2E @douyin", () => {
  test("performPasswordLogin leaves FXG login wall", async ({ page, context }) => {
    test.skip(
      !process.env.DOUDIAN_E2E_LOGIN ||
        !["1", "true", "yes", "on"].includes(process.env.DOUDIAN_E2E_LOGIN.trim().toLowerCase()),
      "Set DOUDIAN_E2E_LOGIN=1 plus DOUDIAN_PASSWORD_LOGIN and credentials in .env",
    );

    const pwdHref = pathToFileURL(path.join(repoRoot, "dist/utils/doudian-password-login.js")).href;
    const cfgHref = pathToFileURL(path.join(repoRoot, "dist/utils/config.js")).href;
    const browserHref = pathToFileURL(path.join(repoRoot, "dist/utils/browser.js")).href;

    const pwdMod = await import(pwdHref);
    const cfgMod = await import(cfgHref);
    const { saveStorageState } = await import(browserHref);

    expect(
      pwdMod.isPasswordLoginConfigured(),
      "needs DOUDIAN_PASSWORD_LOGIN=1 and DOUDIAN_LOGIN_EMAIL / DOUDIAN_LOGIN_PASSWORD",
    ).toBe(true);

    const storagePath = cfgMod.appConfig.storageStatePath;
    test.info().annotations.push({
      type: "storage-state-path",
      description: storagePath,
    });
    // eslint-disable-next-line no-console -- E2E operator visibility for session path
    console.log(`[e2e-login] storage path (STORAGE_STATE_PATH): ${storagePath}`);

    await pwdMod.performPasswordLogin(page, cfgMod.appConfig.baseUrl);

    expect(pwdMod.isLikelyFxgLoginWall(page.url())).toBe(false);

    if (cfgMod.appConfig.saveSessionAfterPasswordLogin) {
      await saveStorageState(context);
      // eslint-disable-next-line no-console -- E2E operator visibility
      console.log(`[e2e-login] wrote storage state: ${storagePath}`);
    } else {
      // eslint-disable-next-line no-console -- E2E operator visibility
      console.log(
        "[e2e-login] did not write file; set DOUDIAN_SAVE_SESSION_AFTER_LOGIN=1 to persist storage-state",
      );
    }
  });
});
