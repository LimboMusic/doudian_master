import path from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";

import { loginWallCases } from "../../pure/login-wall-cases.js";
import { resolveRepoRoot } from "../../support/repo-root.js";

/** 与 `dist/utils/doudian-password-login.js` 中导出对齐 */
type PasswordLoginDist = {
  isLikelyFxgLoginWall: (url: string) => boolean;
};

let isLikelyFxgLoginWall: (url: string) => boolean;

test.beforeAll(async () => {
  const root = resolveRepoRoot(import.meta.url);
  const href = pathToFileURL(path.join(root, "dist", "utils", "doudian-password-login.js")).href;
  const mod = (await import(href)) as PasswordLoginDist;
  isLikelyFxgLoginWall = mod.isLikelyFxgLoginWall;
});

test.describe("isLikelyFxgLoginWall @unit", () => {
  for (const c of loginWallCases) {
    test(c.label, () => {
      expect(isLikelyFxgLoginWall(c.url)).toBe(c.expected);
    });
  }
});
