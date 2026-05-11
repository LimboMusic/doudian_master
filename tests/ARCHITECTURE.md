# 测试体系说明（人类可读）

本文描述 **`tests/`** 目录的设计目标、分层含义、从安装到跑通真网 E2E 的**完整流程**，以及与仓库其它部分（`src/features/`、`dist/`、Playwright 配置）的衔接方式。

更细的编码规范见仓库 **[`docs/test/`](../docs/test/README.md)**（命名、断言、环境变量等）。

若希望**更白话、带生活比喻的例子**，先看 **[入门指南.md](./入门指南.md)**，再回读本文。

---

## 1. 这套测试解决什么问题

| 目标 | 说明 |
|------|------|
| **可重复验证** | 关键逻辑（如「是否判定为登录墙」、配置是否齐全）能通过 `npm test` / CI 一键跑。 |
| **与 MCP 浏览器解耦** | Cursor 内置浏览器 MCP 无法被 `npm test` 调用；自动化以 **Playwright + Chromium** 为准。 |
| **真网可控** | 连抖店门户的用例默认 **不跑**，必须用环境变量显式打开，避免误连、误耗账号。 |
| **人类可维护** | 用例文件保持「薄」；重复页面步骤集中在 **`actions/`**，数据表集中在 **`pure/`**。 |

---

## 2. 目录全景与职责

仓库根下的 **`tests/`** 不是扁平的一堆 `*.spec.ts`，而是四层分工：

```
tests/
├── README.md              # 速览 + 命令表
├── ARCHITECTURE.md        # 本文（流程与架构详解）
├── tsconfig.json          # 仅类型检查 tests 内 TS（与根目录 tsc 的 src-only 分离）
├── specs/                 # ★ Playwright 唯一「用例根」（见下文 testDir）
│   ├── unit/              # 不依赖真网或仅用子进程隔离 env
│   └── e2e/               # 真网 E2E，默认 skip
├── actions/               # 页面级语义动作（调用 dist 里的业务实现）
├── pure/                  # 表驱动数据、与浏览器无关的纯逻辑
└── support/               # 仓库根解析、子进程 worker 等基础设施
```

### 2.1 各层一句话

| 层级 | 路径 | 谁读 / 谁跑 |
|------|------|-------------|
| **用例编排** | `specs/**/*.spec.ts` | **Playwright** 只扫描这里（由 `testDir` 决定）。 |
| **页面动作** | `actions/**/*.ts` | 被 `specs` 里的 `import` 引用；内部 **`import()` 编译产物 `dist/`**。 |
| **纯数据/纯函数** | `pure/**/*.ts` | 被 `specs` 引用；不启动浏览器也可维护、扩展表项。 |
| **支撑代码** | `support/**/*.ts`、`.mjs` | 子进程、路径解析；**不是**测试文件，不会被当作用例执行。 |

### 2.2 为什么 `testDir` 只指向 `specs/`

根目录 **`playwright.config.ts`** 中：

- **`testDir`** = `path.join(repoRoot, "tests", "specs")`

这样 Playwright 在收集用例时**只会**在 `tests/specs` 下匹配 `**/*.(spec|test).(ts|js)...`，不会把 `actions/`、`pure/`、`support/` 误当成测试文件（它们没有以用例命名结尾，且根本不在 `testDir` 下）。

---

## 3. 从克隆仓库到跑通：完整人类流程

### 3.1 一次性准备

1. **安装依赖**（仓库根目录）  
   ```bash
   npm install
   ```

2. **安装 Chromium**（Playwright 浏览器）  
   ```bash
   npm run browser:install
   ```
   或：`npx playwright install chromium`

3. **（可选）本地 `.env`**  
   - 真网 E2E 需要邮箱密码等，**仅放本机**，勿提交。  
   - 说明见根目录 **`.env.example`** 与 **[`tests/README.md`](./README.md)**。

### 3.2 日常开发：先编译再测

业务与工具代码在 **`src/`**，TypeScript 编译输出在 **`dist/`**。  
当前用例通过 **动态 `import(dist/...js)`** 使用与 CLI 一致的实现，因此：

```bash
npm run build    # 即 tsc，生成 dist/
npm run test     # 先 build（见 package.json），再跑全部 specs
```

仅跑**不连外网**的单元层用例：

```bash
npm run test:unit
```

等价于：build 后只执行 `tests/specs/unit/` 下指定文件（见 `package.json` 的 `test:unit` 脚本）。

### 3.3 只跑某一个文件（相对 `tests/specs`）

`testDir` 已是 `tests/specs`，命令行路径相对于该目录：

```bash
npm run build
npx playwright test unit/login-wall-url.spec.ts
npx playwright test e2e/login-password.e2e.spec.ts
```

### 3.4 真网密码登录 E2E（默认跳过）

1. 在 `.env` 中配置（勿提交）：`DOUDIAN_PASSWORD_LOGIN`、`DOUDIAN_LOGIN_EMAIL`、`DOUDIAN_LOGIN_PASSWORD` 等。  
2. 打开 E2E 总开关并建议 headed（验证码/滑块需人工时）：  
   ```bash
   npm run build
   PLAYWRIGHT_HEADED=1 DOUDIAN_E2E_LOGIN=1 npx playwright test e2e/login-password.e2e.spec.ts
   ```
3. 若需在通过后**写回登录态文件**（与 `npm run dev -- --save-session` 同一路径逻辑）：  
   再加 `DOUDIAN_SAVE_SESSION_AFTER_LOGIN=1`，并确认 **`STORAGE_STATE_PATH`**（默认多为 `.data/storage-state.json`）。

更完整的变量表见 **[`tests/README.md`](./README.md)** 与 **[`docs/test/environment.md`](../docs/test/environment.md)**。

---

## 4. 单条用例在系统里怎么走（数据流）

### 4.1 单元：`login-wall-url`（表驱动 + `dist`）

```mermaid
flowchart LR
  subgraph pure [pure]
    cases[login-wall-cases.ts]
  end
  subgraph spec [specs/unit]
    loginSpec[login-wall-url.spec.ts]
  end
  subgraph dist [dist 编译产物]
    pwdMod[doudian-password-login.js]
  end
  cases --> loginSpec
  loginSpec -->|beforeAll dynamic import| pwdMod
  loginSpec -->|for each case expect| pwdMod
```

1. **`tests/pure/login-wall-cases.ts`** 只导出 `{ label, url, expected }[]`，无浏览器。  
2. **`tests/specs/unit/login-wall-url.spec.ts`** 在 `beforeAll` 里用 **`resolveRepoRoot`**（见 `support/repo-root.ts`）定位仓库根，再 `import()` **`dist/utils/doudian-password-login.js`**，取出 `isLikelyFxgLoginWall`。  
3. `test.describe` 里对每条 case 调用 `expect(isLikelyFxgLoginWall(url)).toBe(expected)`。

**注意**：若未执行 `npm run build`，`dist` 不存在，动态 import 会失败；因此 **`npm run test` / `test:unit` 已包含 `build`**。

### 4.2 单元：`password-login-config`（子进程隔离环境）

`isPasswordLoginConfigured()` 依赖 **`src/utils/config.ts`** 在模块加载时读入的环境变量。父进程（Playwright）往往已加载过 `.env`，与其它用例串味。

因此本仓库采用：

1. **`tests/support/is-password-login-configured-worker.mjs`**  
   独立 Node 进程：再 `import` **`dist/utils/doudian-password-login.js`**，向 stdout 打印 `1` 或 `0`。  
2. 父进程 **`spawn-password-login-configured.ts`**  
   为子进程设置 **`DOUDIAN_SKIP_REPO_DOTENV=1`**（避免子进程再读仓库 `.env`），并合并当前用例需要的一组 `DOUDIAN_*` 变量。  
3. **`tests/specs/unit/password-login-config.spec.ts`**  
   只负责 `test` / `expect(await spawnIsPasswordLoginConfigured(...))`。

这样可以在**不写入真实密码**的前提下，验证「未配置 / 半配置 / 全配置」三种布尔结果。

### 4.3 E2E：`login-password`（actions + `launchContext`）

```mermaid
sequenceDiagram
  participant Spec as e2e spec
  participant Dist as dist/utils/index.js
  participant Act as actions/password-login
  participant Browser as Chromium

  Spec->>Dist: dynamic import launchContext, appConfig, saveStorageState
  Dist->>Browser: launchContext()
  Spec->>Act: doudianPerformPasswordLogin(page, baseUrl)
  Act->>Dist: performPasswordLogin
  Spec->>Act: doudianAssertWorkbenchLoggedIn(page, baseUrl)
  Act->>Dist: openWorkbenchAndAssertLoggedIn
  opt DOUDIAN_SAVE_SESSION_AFTER_LOGIN
    Spec->>Dist: saveStorageState(context)
  end
  Spec->>Browser: close()
```

1. **`specs/e2e/login-password.e2e.spec.ts`** 在 `beforeAll` 里 `test.skip` 若未设 `DOUDIAN_E2E_LOGIN`。  
2. 用例内 `import()` **`dist/utils/index.js`**，拿到 **`launchContext`**（与 CLI 同源：含 `storageState` 等）。  
3. 页面步骤委托 **`tests/actions/doudian/password-login.ts`**：内部同样动态加载 `dist/utils/index.js` 的 `performPasswordLogin` 与 `openWorkbenchAndAssertLoggedIn`，避免在 `spec` 里堆长串选择器。  
4. 可选：按环境变量调用 **`saveStorageState`** 写 Cookie 文件。

---

## 5. 与仓库其它模块的关系

| 模块 | 关系 |
|------|------|
| **`src/features/*`** | CLI 调度的业务功能；与测试的 **`actions/`** 可逐步共用抽到 `src/` 的 DOM/流程，避免两处复制（按需重构）。 |
| **`harness/`** | Cursor 会话收尾与 hook；**不**参与 `npm test` 执行链。 |
| **`docs/test/`** | 命名、断言、标签等规范；与本 **`tests/ARCHITECTURE.md`** 互补——规范细节以 `docs/test` 为准。 |
| **`.cursor/rules/local-mcp-validation.mdc`** | 说明 Playwright `storage-state` 与 MCP 浏览器不是同一套 Cookie；真网验收策略可与本文一起读。 |

---

## 6. 新增一条测试的推荐步骤（检查清单）

1. **判断类型**  
   - 无浏览器、只测函数/配置 → `specs/unit/` + 必要时 `pure/` 或 `support/`。  
   - 需要真实页面 → `specs/e2e/` + `actions/`，并加 **`test.skip` 环境门禁**。

2. **页面步骤**  
   - 若同一流程会在多处用例出现 → 抽到 **`tests/actions/...`**，在 spec 里只写调用与 `expect`。

3. **依赖 `src` 实现**  
   - 通过 **`dist/` 动态 import**（与现有用例一致），跑前确保 **`npm run build`**。

4. **命名与标签**  
   - 见 **[`docs/test/naming.md`](../docs/test/naming.md)**、**[`docs/test/tags.md`](../docs/test/tags.md)**；`describe` 中建议带 `@unit` / `@douyin-e2e` 等便于 `grep`。

5. **更新入口文档**  
   - 若新增「人类常跑」的命令或环境变量，同步 **`tests/README.md`** 表格。

---

## 7. 常见问题（排障）

| 现象 | 可能原因 |
|------|----------|
| 动态 import `dist/...` 失败 | 未执行 **`npm run build`** 或 `tsc` 报错。 |
| E2E 始终 skipped | 未设置 **`DOUDIAN_E2E_LOGIN=1`** 或未满足用例内其它 `test.skip` 条件。 |
| 子进程配置测试与本地 `.env` 不一致 | 子进程已设 **`DOUDIAN_SKIP_REPO_DOTENV=1`**；检查 `spawn` 合并进去的变量是否覆盖干净。 |
| 有头模式下仍过不了登录 | 滑块/验证码需人工；超时见 **`DOUDIAN_CAPTCHA_MANUAL_TIMEOUT_MS`**。 |
| IDE 报 tests 里类型找不到 | 使用 **`tests/tsconfig.json`**；根 **`tsconfig.json`** 仅编译 `src/`，属预期。 |

---

## 8. 相关文件索引（便于跳转）

| 文件 | 作用 |
|------|------|
| [`playwright.config.ts`](../playwright.config.ts) | `testDir`、超时、trace、`.env` 加载等 |
| [`package.json`](../package.json) | `test` / `test:unit` 脚本 |
| [`tests/support/repo-root.ts`](./support/repo-root.ts) | 向上查找 `package.json` 定仓库根 |
| [`tests/support/is-password-login-configured-worker.mjs`](./support/is-password-login-configured-worker.mjs) | 子进程读 `isPasswordLoginConfigured` |
| [`tests/actions/doudian/password-login.ts`](./actions/doudian/password-login.ts) | 抖店密码登录 + 工作台断言动作封装 |

---

*文档与 `tests/` 目录结构保持一致；若移动 `testDir` 或脚本路径，请同步更新本文与 [`README.md`](./README.md)。*
