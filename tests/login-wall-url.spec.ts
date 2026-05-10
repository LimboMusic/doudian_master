import { expect, test } from "@playwright/test";
import { isLikelyFxgLoginWall } from "../dist/utils/doudian-password-login.js";

test.describe("isLikelyFxgLoginWall", () => {
  test("passport / login path counts as login wall", () => {
    expect(isLikelyFxgLoginWall("https://fxg.jinritemai.com/passport/web/login")).toBe(true);
    expect(isLikelyFxgLoginWall("https://sso.example.com/login?redirect=1")).toBe(true);
    expect(isLikelyFxgLoginWall("https://accounts.foo.com/signin")).toBe(true);
  });

  test("snssdk login host counts as login wall", () => {
    expect(isLikelyFxgLoginWall("https://lf-web-login-sdk.snssdk.com/account_login")).toBe(true);
  });

  test("workbench homepage is not login wall", () => {
    expect(
      isLikelyFxgLoginWall("https://fxg.jinritemai.com/ffa/mshop/homepage/index"),
    ).toBe(false);
  });

  test("bare portal origin is not login wall", () => {
    expect(isLikelyFxgLoginWall("https://fxg.jinritemai.com/")).toBe(false);
    expect(isLikelyFxgLoginWall("https://fxg.jinritemai.com")).toBe(false);
  });
});
