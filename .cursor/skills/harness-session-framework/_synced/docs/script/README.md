# 脚本代码规范（目录索引）

> 适用于 `src/features/`、`src/utils/`、`src/cli.ts` 等 Playwright 自动化代码。

| 子目录 | 用途 |
|--------|------|
| **[`code/`](./code/)** | **AI / 写码** 细则：FeatureModule、日志、选择器、浏览器与会话、MCP 实录模板等 |
| **[`human/`](./human/)** | **人类** 可读：脚本层在仓库中的职责、与控制台和手机端文档的关系 |

**相关模块**：手机抖音 / 抖店 App 原生自动化见 [**docs/modules/human/mobile-douyin-app/README.md**](../modules/human/mobile-douyin-app/README.md)。

## `code/` 文件列表

| 文件 | 内容 |
|------|------|
| [feature-module.md](./code/feature-module.md) | FeatureModule 结构 |
| [logging.md](./code/logging.md) | 日志规范 |
| [async-error.md](./code/async-error.md) | 异步与错误处理 |
| [selectors.md](./code/selectors.md) | Playwright 选择器 |
| [config.md](./code/config.md) | 环境变量配置 |
| [browser.md](./code/browser.md) | 浏览器启动 |
| [session.md](./code/session.md) | 登录态检查 |
| [mcp-session-record.md](./code/mcp-session-record.md) | MCP 实录结束后写入 `.data/mcp-session-records/` 的模板 |
| [../frontend/code/feature-progress-ui.md](../frontend/code/feature-progress-ui.md) | Feature 详情页进度 UI 与 `__JOB_STEP__`（跨 script + frontend） |
