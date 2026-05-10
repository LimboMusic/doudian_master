# 测试结构规范

## 基础结构

```typescript
import { expect, test } from "@playwright/test";

// 可选：分组描述
test.describe("feature suite @tag", () => {
  
  // 测试用例
  test("should do something", async ({ page, context }) => {
    // 测试实现
  });
  
});
```

## 生命周期钩子

```typescript
test.describe("feature suite", () => {
  // 每组测试前执行
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  // 每组测试后执行
  test.afterEach(async ({ page }) => {
    await page.close();
  });

  // 整个 describe 前执行一次
  test.beforeAll(async () => {
    // 准备共享数据
  });

  // 整个 describe 后执行一次
  test.afterAll(async () => {
    // 清理共享数据
  });
});
```

## 条件跳过

```typescript
// 测试级别跳过
test("password login test", async ({ page }) => {
  test.skip(
    !process.env.DOUDIAN_E2E_LOGIN,
    "Set DOUDIAN_E2E_LOGIN=1 to run"
  );
  
  // 测试实现
});

// describe 级别跳过
test.describe("E2E login tests", () => {
  test.beforeAll(() => {
    test.skip(!process.env.DOUDIAN_E2E_LOGIN, "Requires DOUDIAN_E2E_LOGIN=1");
  });
  
  test("test 1", async () => {});
  test("test 2", async () => {});
});
```

## 注解添加

```typescript
test("login test", async ({ page }, testInfo) => {
  // 添加测试注解（报告中可见）
  testInfo().annotations.push({
    type: "storage-state-path",
    description: storagePath,
  });
  
  testInfo().annotations.push({
    type: "feature-id",
    description: "login",
  });
  
  // 测试实现
});
```

## 控制台输出

```typescript
test("E2E test", async () => {
  // 控制台输出用于调试（标记 eslint 忽略）
  // eslint-disable-next-line no-console -- E2E operator visibility
  console.log(`[e2e] storage path: ${storagePath}`);
  
  // 条件性输出
  if (saveAfterLogin) {
    // eslint-disable-next-line no-console -- E2E operator visibility
    console.log("[e2e] saved storage state");
  } else {
    // eslint-disable-next-line no-console -- E2E operator visibility
    console.log("[e2e] did not save storage state");
  }
});
```
