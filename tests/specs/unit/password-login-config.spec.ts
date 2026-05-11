import { expect, test } from "@playwright/test";

import { spawnIsPasswordLoginConfigured } from "../../support/spawn-password-login-configured.js";

function cleanPasswordEnv(): Record<string, string | undefined> {
  const e: Record<string, string | undefined> = { ...process.env };
  delete e.DOUDIAN_PASSWORD_LOGIN;
  delete e.DOUDIAN_LOGIN_EMAIL;
  delete e.DOUDIAN_LOGIN_PASSWORD;
  return e;
}

test.describe("isPasswordLoginConfigured（子进程隔离 env） @unit", () => {
  test("未启用密码登录且无凭据时为 false", async () => {
    const r = await spawnIsPasswordLoginConfigured(cleanPasswordEnv());
    expect(r).toBe(false);
  });

  test("仅 DOUDIAN_PASSWORD_LOGIN=1 无邮箱密码时为 false", async () => {
    const r = await spawnIsPasswordLoginConfigured({
      ...cleanPasswordEnv(),
      DOUDIAN_PASSWORD_LOGIN: "1",
    });
    expect(r).toBe(false);
  });

  test("DOUDIAN_PASSWORD_LOGIN=1 且邮箱密码齐全时为 true", async () => {
    const r = await spawnIsPasswordLoginConfigured({
      ...cleanPasswordEnv(),
      DOUDIAN_PASSWORD_LOGIN: "1",
      DOUDIAN_LOGIN_EMAIL: "e2e-placeholder@example.com",
      DOUDIAN_LOGIN_PASSWORD: "not-a-real-secret",
    });
    expect(r).toBe(true);
  });
});
