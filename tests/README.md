# 测试（Playwright Test）

本目录使用 **`@playwright/test`** 做自动化；与 **Cursor Browser MCP**（快照/点击）互补：MCP 无法被 `npm test` 调用，改门户或登录页 DOM、调试滑块验证码时，请按仓库 [`.cursor/rules/local-mcp-validation.mdc`](../.cursor/rules/local-mcp-validation.mdc) 用 MCP 做页面侧验收。

## 命令

| 脚本 | 说明 |
| --- | --- |
| `npm run test` | `tsc` 编译后运行全部 Playwright 测试 |
| `npm run test:unit` | 仅跑无真网的 URL / 配置子进程用例 |

需已安装 Chromium：`npm run browser:install`

## 用例分层

- **`login-wall-url.spec.ts`**：`isLikelyFxgLoginWall` 纯函数断言（依赖 `dist/`，先 build）。
- **`password-login-config.spec.ts`**：子进程 + 临时环境变量，校验 `isPasswordLoginConfigured()`（仓库内**禁止**写真实账号密码）。
- **`login-password.e2e.spec.ts`**：连真实抖店门户；**默认跳过**，需同时设置：
  - `DOUDIAN_E2E_LOGIN=1`
  - `DOUDIAN_PASSWORD_LOGIN=1`
  - `DOUDIAN_LOGIN_EMAIL` / `DOUDIAN_LOGIN_PASSWORD`（仅本地 `.env`，勿提交）
  - 建议 `PLAYWRIGHT_HEADED=1`，遇滑块人工拖动；超时见 `DOUDIAN_CAPTCHA_MANUAL_TIMEOUT_MS`。
  - **`DOUDIAN_SAVE_SESSION_AFTER_LOGIN=1`**：登录断言通过后，把当前浏览器上下文写入 **`STORAGE_STATE_PATH`**（默认仓库根下 **`.data/storage-state.json`**，与 CLI `--save-session` 一致）。

`playwright.config.ts` 会在启动时加载仓库根目录 **`.env`**，便于上述变量与账号密码只留在本地。

## E2E 示例

```bash
npm run build
PLAYWRIGHT_HEADED=1 DOUDIAN_E2E_LOGIN=1 DOUDIAN_SAVE_SESSION_AFTER_LOGIN=1 npm exec playwright test tests/login-password.e2e.spec.ts
```

终端会打印 `[e2e-login] storage path (STORAGE_STATE_PATH): <绝对路径>`；若设置了 `DOUDIAN_SAVE_SESSION_AFTER_LOGIN=1`，成功后会再打印 `[e2e-login] wrote storage state: …` 并在该路径生成/覆盖 JSON。

失败时可查看 Playwright trace（配置为 `on-first-retry` 时需在对应用例打开 retries）。
