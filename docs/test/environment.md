# 环境变量控制规范

## 检查模式

```typescript
// 简单检查
const isEnabled = process.env.DOUDIAN_E2E_LOGIN === "1";

// 多值检查（大小写不敏感）
const isEnabled = ["1", "true", "yes", "on"].includes(
  process.env.DOUDIAN_E2E_LOGIN?.trim().toLowerCase() ?? ""
);

// 组合条件
const canRun =
  process.env.DOUDIAN_E2E_LOGIN === "1" &&
  process.env.DOUDIAN_LOGIN_EMAIL &&
  process.env.DOUDIAN_LOGIN_PASSWORD;
```

## 测试跳过

```typescript
// 简单跳过
test.skip(
  !process.env.DOUDIAN_E2E_LOGIN,
  "Set DOUDIAN_E2E_LOGIN=1 to run"
);

// 复杂条件
test.skip(
  !process.env.DOUDIAN_E2E_LOGIN ||
    !["1", "true", "yes", "on"].includes(
      process.env.DOUDIAN_E2E_LOGIN.trim().toLowerCase()
    ),
  "Set DOUDIAN_E2E_LOGIN=1 plus DOUDIAN_PASSWORD_LOGIN and credentials in .env"
);
```

## 断言配置状态

```typescript
// 在测试中验证配置
expect(
  pwdMod.isPasswordLoginConfigured(),
  "needs DOUDIAN_PASSWORD_LOGIN=1 and DOUDIAN_LOGIN_EMAIL / DOUDIAN_LOGIN_PASSWORD"
).toBe(true);

// 断言环境变量
expect(process.env.DOUDIAN_BASE_URL).toBeTruthy();
```

## 常用环境变量

| 变量 | 用途 |
|------|------|
| `DOUDIAN_E2E_LOGIN` | 启用真网 E2E 测试 |
| `DOUDIAN_PASSWORD_LOGIN` | 启用密码登录 |
| `DOUDIAN_LOGIN_EMAIL` | 登录邮箱 |
| `DOUDIAN_LOGIN_PASSWORD` | 登录密码 |
| `DOUDIAN_BASE_URL` | 测试目标 URL |
| `STORAGE_STATE_PATH` | 登录态文件路径 |

## 条件性逻辑

```typescript
test("password login", async ({ context }) => {
  // 执行登录
  await performPasswordLogin(page, baseUrl);
  
  // 条件性保存登录态
  if (process.env.DOUDIAN_SAVE_SESSION_AFTER_LOGIN === "1") {
    await saveStorageState(context);
    // eslint-disable-next-line no-console
    console.log("[e2e] saved storage state");
  } else {
    // eslint-disable-next-line no-console
    console.log("[e2e] set DOUDIAN_SAVE_SESSION_AFTER_LOGIN=1 to persist");
  }
});
```
