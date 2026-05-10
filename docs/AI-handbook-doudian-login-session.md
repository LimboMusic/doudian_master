# 抖店 Playwright 登录态操作手册（给其他项目 AI 用）

> **用途**：说明如何在 **doudian-master**（或沿用同一套 Playwright + `storageState` 约定的项目）里**获取、保存、使用**抖店后台登录态。  
> **读者**：自动化助手 — 请**严格按顺序执行**，不要跳过「人工登录」步骤，不要用错了浏览器实例。  
> **姊妹篇（闲鱼工具）**：同目录 [`AI-handbook-xianyu-login-session.md`](./AI-handbook-xianyu-login-session.md)。

---

## 1. 一句话结论

- 登录态 = 一个 **JSON 文件**（Playwright `storageState`），默认路径：**`<项目根>/.data/storage-state.json`**。  
- 必须用 **`npm run dev -- --save-session`**（或等价 CLI）在 **Playwright 启动的 Chromium** 里完成登录，再在终端按 **Enter** 写入文件。  
- 跑业务脚本时 Playwright **自动读取**该文件注入 Cookie；**没有文件 → 脚本是未登录状态**。

---

## 2. 最容易犯的错误（必读）

### 2.1 「浏览器 MCP」里的登录 ≠ 这份 JSON

- Cursor / IDE 自带的 **浏览器 MCP**（或任意「另一个 Chromium」）里登录成功，**不会**自动出现在 `.data/storage-state.json`。  
- 反过来：只有 JSON，也 **不会**让 MCP 浏览器带上同一套 Cookie。  

**规则**：要写 JSON → 必须用下面 **第 4 节** 的流程（Playwright `--save-session`）。  
**规则**：要验证「脚本能不能用登录态」→ 跑 **`session-verify`** 或任意 `--feature`，不要只靠 MCP 快照猜。

### 2.2 `--save-session` 不会代替人工过验证码

短信、验证码、扫码、风控：**必须由人类**在弹出的 Chromium 里完成。AI **不要**假装已经登录。

### 2.3 不要把登录态提交到 Git

`storage-state.json` 含 Cookie，属于凭证类文件。仓库通常把 `.data/` 放在 `.gitignore` 里 — **勿 `git add` 该文件**。

---

## 3. 前置条件（一次性）

在**项目根目录**执行：

| 步骤 | 命令 / 动作 |
|------|----------------|
| 安装依赖 | `npm install` |
| 安装 Chromium | `npm run browser:install` 或 `npx playwright install chromium` |
| Node 版本 | `>= 20`（见 `package.json` 的 `engines`） |

---

## 4. 标准流程：写入登录态（必经）

以下命令均在 **仓库根目录** 执行。

### 4.1 需要看得见浏览器时（推荐）

```bash
PLAYWRIGHT_HEADED=1 npm run dev -- --save-session
```

**Windows CMD**（若上面无效）可尝试：

```cmd
set PLAYWRIGHT_HEADED=1 && npm run dev -- --save-session
```

### 4.2 在浏览器里你要做什么

1. 等待 **Playwright 打开的 Chromium** 出现（不是 MCP 浏览器）。  
2. 在地址栏打开抖店后台入口（与配置一致，默认）：  
   **`https://fxg.jinritemai.com`**  
3. **人工完成登录**（验证码 / 短信 / 扫码等）。  
4. 确认已进入后台（例如能看到工作台相关界面，而不是登录页）。  
5. 回到**启动命令的那个终端窗口**，按一次 **Enter**。  

### 4.3 成功的标志

- 终端出现类似 **`已保存登录态:`** 的日志，并打印完整路径。  
- 磁盘上对应路径文件**存在且为非空 JSON**（体积通常较大，含 `cookies` 等字段）。

### 4.4 说明：脚本不会自动帮你打开后台首页

`--save-session` 流程在代码里是：启动浏览器 → 等待你在终端按 Enter → 把**当前浏览器上下文**写入 JSON。  
因此：**你必须自己在 Chromium 里导航到抖店并完成登录**，再按 Enter。

---

## 5. 标准流程：使用登录态跑功能

登录态文件已存在时：

```bash
npm run dev -- --feature=<功能 id>
```

示例：

```bash
npm run dev -- --feature=session-verify
npm run dev -- --feature=login
npm run dev -- --feature=dashboard
```

列出全部功能：

```bash
npm run dev -- --list
```

若提示找不到登录态文件或 JSON 损坏：回到 **第 4 节** 重新保存，或检查路径是否被环境变量改到了别处。

---

## 6. 环境变量（给其他 AI 对照用）

| 变量 | 含义 | 默认 / 说明 |
|------|------|-------------|
| `DOUDIAN_BASE_URL` | 抖店后台入口 | 默认 `https://fxg.jinritemai.com`（无末尾 `/`） |
| `DOUDIAN_IM_BASE_URL` | 飞鸽 IM 站点 | 默认 `https://im.jinritemai.com`；与后台**不同域**，需要飞鸽脚本时，保存会话阶段应确保曾登录该域，否则 Cookie 不全 |
| `STORAGE_STATE_PATH` | 登录态 JSON 路径 | 默认 `<项目根>/.data/storage-state.json`；可改为例如 `.data/storage-state-xf.json` 做多账号/多场景隔离 |
| `PLAYWRIGHT_HEADED` | 是否 headed | 设为 `1` / `true` / `yes` / `on` 为有界面浏览器 |

配置读取自 `src/utils/config.ts`（变量名以代码为准）。

---

## 7. 可选：通过 Web 控制台触发保存

若项目启用了本地 Web UI（`npm run ui:dev`），服务端可能提供 **`/api/jobs/save-session`** 一类接口拉起同样的 `--save-session` 子进程；**本质仍是 Playwright Chromium + 人工登录 + 确认**。  
具体路径与请求体以 **`src/server/main.ts`** 为准，不要在别的项目硬抄 URL。

---

## 8. 校验登录态是否仍然有效

优先用仓库自带的功能（名称以当前 `src/features/index.ts` 注册为准）：

- **`session-verify`**：对工作台等做启发式校验（仍可能被风控 / 过期登录打断）。  
- **`login`**：依赖已有 `storageState`，打开后台并观察落地页。

若校验失败：**不要反复盲跑** — 重新执行 **第 4 节** 保存会话，或让人类处理验证码 / 账号风控。

---

## 9. 常见问题（简短）

| 现象 | 可能原因 | 处理 |
|------|-----------|------|
| 脚本报未登录 / 仍打开登录页 | 无 JSON、路径错、Cookie 过期 | 重新 `--save-session`；检查 `STORAGE_STATE_PATH` |
| JSON 无效警告 | 文件截断或手工改坏 | 删除或还原后重新保存 |
| 飞鸽脚本不登录 | `storageState` 里没有 `im.jinritemai.com` 的 Cookie | 保存会话时在同一浏览器登录飞鸽，或单独维护一份 `STORAGE_STATE_PATH` |
| MCP 里已登录但 CLI 未登录 | 两套浏览器配置 | 必须用 `--save-session` 写文件 |

---

## 10. 给其他 AI 的执行清单（可复制）

```text
[ ] 在项目根执行 npm install
[ ] 执行 npm run browser:install（或 npx playwright install chromium）
[ ] 执行 PLAYWRIGHT_HEADED=1 npm run dev -- --save-session
[ ] 在 Playwright 打开的 Chromium 中访问 DOUDIAN_BASE_URL（默认 https://fxg.jinritemai.com）
[ ] 人工完成登录与验证码
[ ] 在运行命令的终端按 Enter
[ ] 确认日志出现「已保存登录态」且 .data/storage-state.json（或 STORAGE_STATE_PATH）非空
[ ] 执行 npm run dev -- --feature=session-verify（或业务 feature）验证
[ ] 不要把 storage-state.json、.env 提交到 Git
```

---

## 11. 与本仓库文件的对应关系（便于溯源）

| 概念 | 代码位置 |
|------|-----------|
| `--save-session` 等待 Enter、调用保存 | `src/cli.ts` |
| 启动 Chromium、注入/写入 storageState | `src/utils/browser.ts` |
| 路径与环境变量 | `src/utils/config.ts` |
| 人类可读用法摘要 | 仓库根目录 `README.md` |

若另一项目**拷贝了架构但未拷贝代码**，至少需保留：**Playwright `launch` + `storageState` 读写路径约定 + 上述环境变量语义**。
