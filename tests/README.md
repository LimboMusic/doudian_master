# 测试（Playwright Test）

- **第一次看、想用最白话理解** → [入门指南.md](./入门指南.md)（含两个例子）  
- **完整流程与技术细节** → [ARCHITECTURE.md](./ARCHITECTURE.md)（安装、`build`、分层、真网 E2E、子进程、排障）  
- **某次真实跑测的终端记录（含失败与修复）** → [PLAYWRIGHT_RUN_LOG.md](./PLAYWRIGHT_RUN_LOG.md)

本目录使用 **`@playwright/test`**；与 **Cursor Browser MCP** 互补（MCP 无法被 `npm test` 调用）。真网与登录态约定见仓库 [`.cursor/rules/local-mcp-validation.mdc`](../.cursor/rules/local-mcp-validation.mdc)。

## 目录分层（架构约定）

| 目录 | 职责 |
|------|------|
| **`specs/`** | 仅放 `*.spec.ts` / `*.e2e.spec.ts`：**薄编排** — `test.describe`、环境门禁、`expect`；不写大块 DOM 逻辑。 |
| **`actions/`** | **页面动作**：有语义的一步（如「完成密码登录」「断言工作台已登录」）；可动态 `import` 仓库 **`dist/utils/*.js`**，与 CLI `FeatureModule` 可共用思路。 |
| **`pure/`** | **纯数据 / 纯函数**：表驱动用例向量、与 `page` 无关的解析逻辑（便于单测、无浏览器）。 |
| **`support/`** | **测试基础设施**：仓库根解析、子进程探测配置等；**非** Playwright 用例文件。 |

`playwright.config.ts` 的 **`testDir`** 指向 **`tests/specs`**，因此仅 `specs/` 下匹配 `testMatch` 的文件会被当作用例执行；`actions` / `pure` / `support` 不会被误跑。

## 命令

| 脚本 | 说明 |
| --- | --- |
| `npm run test` | `tsc` 编译后运行 **全部** `tests/specs` 下用例 |
| `npm run test:unit` | 仅 **`specs/unit/`** 下无真网依赖用例 |

需已安装 Chromium：`npm run browser:install`

## 用例分层（文件）

- **`specs/unit/login-wall-url.spec.ts`**：`isLikelyFxgLoginWall` 表驱动（依赖 `dist/`，先 `npm run build`）。
- **`specs/unit/password-login-config.spec.ts`**：子进程隔离环境变量，校验 `isPasswordLoginConfigured()`（不在仓库内写真实账号密码）。
- **`specs/e2e/login-password.e2e.spec.ts`**：连真实抖店门户；**默认跳过**，需同时设置：
  - `DOUDIAN_E2E_LOGIN=1`
  - `DOUDIAN_PASSWORD_LOGIN=1`
  - `DOUDIAN_LOGIN_EMAIL` / `DOUDIAN_LOGIN_PASSWORD`（仅本地 `.env`，勿提交）
  - 建议 `PLAYWRIGHT_HEADED=1`，遇滑块人工拖动；超时见 `DOUDIAN_CAPTCHA_MANUAL_TIMEOUT_MS`。
  - **`DOUDIAN_SAVE_SESSION_AFTER_LOGIN=1`**：登录断言通过后，把当前浏览器上下文写入 **`STORAGE_STATE_PATH`**（默认 `.data/storage-state.json`，与 CLI `--save-session` 一致）。

## E2E 示例

```bash
npm run build
PLAYWRIGHT_HEADED=1 DOUDIAN_E2E_LOGIN=1 DOUDIAN_SAVE_SESSION_AFTER_LOGIN=1 npm exec playwright test e2e/login-password.e2e.spec.ts
```

失败时可查看 Playwright trace（配置为 `on-first-retry` 时需在对应用例打开 retries）。

## 与 `src/features/` 的关系

- **Feature**：运维/数据采集长流程，由 CLI 调度。  
- **specs + actions**：可重复断言与 CI；**页面步骤**优先集中在 `actions/`，避免与 `features/` 重复维护时，可将共用 DOM 逻辑逐步抽到 `src/` 下共享模块，再由 action 与 feature 同时引用（按需演进）。
