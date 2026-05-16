# 抖店自动化脚本（人类可读）

## 在仓库里扮演什么角色

`src/features/`、`src/utils/`、`src/cli.ts` 等负责 **Playwright 驱动抖店 Web 后台**：登录态、各业务页 feature、与控制台的任务下发衔接。每个 feature 是一个可注册的 `FeatureModule`（见 [../code/feature-module.md](../code/feature-module.md)）。

## 项目特点

- **Feature 为粒度**：一个目录对应后台上一类操作；日志里用 `[feature-id]` 前缀区分来源。
- **与控制台同进程模型**：后端通过子进程跑 CLI，SSE 把日志推到 `web/`，操作者能在网页里看到实时输出（复杂流程还可配合 `__JOB_STEP__` 结构化进度，见 [../../frontend/code/feature-progress-ui.md](../../frontend/code/feature-progress-ui.md)）。
- **真网验收**：抖店真网步骤由 Cursor + Playwright MCP 按 `tests/mcp/features/*.md` 执行；带页面结论时按 [../code/mcp-session-record.md](../code/mcp-session-record.md) 写入 `.data/mcp-session-records/`。

## 与手机端文档的关系

原生 App（Appium / ADB）设计与 Web **并行**，见 [../../modules/human/mobile-douyin-app/README.md](../../modules/human/mobile-douyin-app/README.md)。
