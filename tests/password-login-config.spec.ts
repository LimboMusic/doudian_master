import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/**
 * 子进程干净加载 dist，避免与本测试进程的 config 缓存混在一起。
 */
function isPasswordLoginConfiguredInChild(envOverrides: Record<string, string | undefined>): boolean {
  const modPath = path.join(repoRoot, "dist/utils/doudian-password-login.js");
  const href = pathToFileURL(modPath).href;
  const code = `import(${JSON.stringify(href)}).then((m) => console.log(m.isPasswordLoginConfigured() ? "1" : "0"));`;

  const env: NodeJS.ProcessEnv = { ...process.env };
  /** 勿加载仓库根 `.env`，否则会覆盖下方刻意清空/注入的变量 */
  env.DOUDIAN_SKIP_REPO_DOTENV = "1";
  delete env.DOUDIAN_PASSWORD_LOGIN;
  delete env.DOUDIAN_LOGIN_EMAIL;
  delete env.DOUDIAN_LOGIN_PASSWORD;

  for (const [k, v] of Object.entries(envOverrides)) {
    if (v === undefined) delete env[k];
    else env[k] = v;
  }

  const r = spawnSync(process.execPath, ["--input-type=module", "-e", code], {
    encoding: "utf8",
    cwd: repoRoot,
    env,
  });

  expect(r.status, r.stderr || r.stdout || "spawn failed").toBe(0);
  return r.stdout.trim() === "1";
}

test.describe("isPasswordLoginConfigured (subprocess env)", () => {
  test("false when flags/creds unset", () => {
    expect(isPasswordLoginConfiguredInChild({})).toBe(false);
  });

  test("false when switch on but email missing", () => {
    expect(
      isPasswordLoginConfiguredInChild({
        DOUDIAN_PASSWORD_LOGIN: "1",
        DOUDIAN_LOGIN_PASSWORD: "dummy-password",
      }),
    ).toBe(false);
  });

  test("false when switch on but password missing", () => {
    expect(
      isPasswordLoginConfiguredInChild({
        DOUDIAN_PASSWORD_LOGIN: "1",
        DOUDIAN_LOGIN_EMAIL: "dummy@example.com",
      }),
    ).toBe(false);
  });

  test("true when switch on with placeholder email and password", () => {
    expect(
      isPasswordLoginConfiguredInChild({
        DOUDIAN_PASSWORD_LOGIN: "1",
        DOUDIAN_LOGIN_EMAIL: "dummy@example.com",
        DOUDIAN_LOGIN_PASSWORD: "dummy-password",
      }),
    ).toBe(true);
  });

  test("false when switch explicitly off despite creds present", () => {
    expect(
      isPasswordLoginConfiguredInChild({
        DOUDIAN_PASSWORD_LOGIN: "0",
        DOUDIAN_LOGIN_EMAIL: "dummy@example.com",
        DOUDIAN_LOGIN_PASSWORD: "dummy-password",
      }),
    ).toBe(false);
  });
});
