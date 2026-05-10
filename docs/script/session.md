# 登录态检查规范

## 工作台检查

```typescript
// src/utils/doudian-session.ts
/**
 * 打开工作台并断言已登录
 * @returns HTTP 状态和最终 URL
 * @throws 如果被重定向到登录页
 */
export async function openWorkbenchAndAssertLoggedIn(
  page: Page,
  baseUrl: string
): Promise<{ httpStatus: number; finalUrl: string }> {
  const workbenchUrl = `${baseUrl}/ffa/shop/dashboard`;
  log.info("[session] 打开工作台:", workbenchUrl);

  const res = await page.goto(workbenchUrl, {
    waitUntil: "load",
    timeout: 60_000,
  });
  
  const status = res?.status() ?? 0;
  const url = page.url();

  // 检查是否被重定向到登录页
  if (isLikelyFxgLoginWall(url)) {
    throw new Error(`登录态失效，被重定向到登录页: ${url}`);
  }

  log.info("[session] 工作台 HTTP", status, "URL:", url);
  return { httpStatus: status, finalUrl: url };
}
```

## 登录页检测

```typescript
/**
 * 判断 URL 是否可能是抖店登录/风控拦截页
 */
export function isLikelyFxgLoginWall(url: string): boolean {
  const u = url.toLowerCase();
  return (
    u.includes("/login") ||
    u.includes("/sso/login") ||
    u.includes("/passport") ||
    u.includes("/verify") ||
    u.includes("/captcha")
  );
}
```

## 飞鸽登录态检查

```typescript
/**
 * 打开飞鸽工作台并断言已登录
 */
export async function openImAndAssertLoggedIn(
  page: Page,
  imBaseUrl: string
): Promise<void> {
  const url = `${imBaseUrl}/`;
  log.info("[session] 打开飞鸽:", url);
  
  await page.goto(url, { waitUntil: "load", timeout: 60_000 });
  
  const finalUrl = page.url();
  if (isLikelyImLoginWall(finalUrl)) {
    throw new Error(`飞鸽登录态失效: ${finalUrl}`);
  }
}

function isLikelyImLoginWall(url: string): boolean {
  return url.includes("/login") || url.includes("sso");
}
```

## 使用模式

```typescript
export const someFeature: FeatureModule = {
  id: "some-feature",
  displayName: "某功能",
  async run({ page, baseUrl }) {
    // 1. 先检查登录态
    log.info("[some-feature] 检查登录态...");
    try {
      await openWorkbenchAndAssertLoggedIn(page, baseUrl);
    } catch (e) {
      log.error("[some-feature] 登录态检查失败:", e);
      throw new Error("请先执行 npm run dev -- --save-session 登录");
    }
    
    // 2. 登录态有效，继续执行功能
    // ...
  },
};
```
