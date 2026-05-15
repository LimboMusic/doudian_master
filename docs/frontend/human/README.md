# Web 控制台（人类可读）

## 在仓库里扮演什么角色

`web/` 是 **Vite + React + Tailwind + shadcn/ui** 的管理台：展示已注册 feature 列表、发起运行、看日志与历史、部分 feature 有结构化进度卡片。

## 项目特点

- **只连本地 API**：浏览器不直接持有抖店 Cookie；登录态由 Playwright CLI 侧 `storage-state` 等机制管理（与 MCP 浏览器环境分离，见根 README 与 `.cursor/rules`）。
- **与脚本约定对齐**：例如从日志解析 `__JOB_STEP__` 行还原步骤 UI，步骤定义可与 `src/features/<slug>/ui-pipeline.ts` 共享源（见 [../code/feature-progress-ui.md](../code/feature-progress-ui.md)）。
- **路径别名**：`@/` 指向 `web/src`，`@repo/` 可指向仓库根以便引用纯 TS 步骤清单。

## 和相邻模块

- 接口契约：先看 [../../backend/human/README.md](../../backend/human/README.md)，再看 [../code/api-client.md](../code/api-client.md)。
