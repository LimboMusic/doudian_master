# 测试文件命名规范

## 命名规则

| 类型 | 命名 | 示例 |
|------|------|------|
| 单元测试 | `*.spec.ts`（放在 `tests/specs/unit/`） | `tests/specs/unit/password-login-config.spec.ts` |
| E2E 测试 | `*.e2e.spec.ts`（放在 `tests/specs/e2e/`） | `tests/specs/e2e/login-password.e2e.spec.ts` |

## 测试 describe 命名

```typescript
// 使用功能领域 + 标签
test.describe("login password E2E @douyin", () => {
  // E2E 测试
});

test.describe("password login config @unit", () => {
  // 单元测试
});

test.describe("feature job history @api", () => {
  // API 测试
});
```

## 测试用例命名

```typescript
// ✅ 描述性行为说明
test("performPasswordLogin leaves FXG login wall", async () => {
  // 说明测试的行为和预期结果
});

test("should return 404 for non-existent job", async () => {
  // 
});

test("logs error when storage state is corrupted", async () => {
  //
});

// ❌ 避免的命名
test("login test", async () => {});  // 太笼统
test("test1", async () => {});        // 无意义
```
