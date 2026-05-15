# 代码规范指南

> 抖店项目代码规范总入口。**文档结构说明**见 [docs/README.md](./README.md)：各子目录下 **`code/`** 面向 AI 与日常写码，**`human/`** 面向人类读架构与特点。

---

## 规范文件索引

### 通用规范（所有代码）

| 文件 | 内容 |
|------|------|
| [general/README.md](./general/README.md) | 目录索引（`code/` / `human/`） |
| [general/human/README.md](./general/human/README.md) | 通用层在整仓中的角色（人类） |
| [general/code/typescript.md](./general/code/typescript.md) | TypeScript 配置 |
| [general/code/naming.md](./general/code/naming.md) | 命名规范 |
| [general/code/imports.md](./general/code/imports.md) | 导入规范 |
| [general/code/comments.md](./general/code/comments.md) | 注释规范 |
| [general/code/commits.md](./general/code/commits.md) | 提交规范 |

### 脚本规范（`src/features/`, `src/utils/`）

| 文件 | 内容 |
|------|------|
| [script/README.md](./script/README.md) | 目录索引 |
| [script/human/README.md](./script/human/README.md) | 脚本层职责与数据流（人类） |
| [script/code/feature-module.md](./script/code/feature-module.md) | FeatureModule 结构 |
| [script/code/logging.md](./script/code/logging.md) | 日志规范 |
| [script/code/async-error.md](./script/code/async-error.md) | 异步与错误处理 |
| [script/code/selectors.md](./script/code/selectors.md) | Playwright 选择器 |
| [script/code/config.md](./script/code/config.md) | 环境变量配置 |
| [script/code/browser.md](./script/code/browser.md) | 浏览器启动 |
| [script/code/session.md](./script/code/session.md) | 登录态检查 |
| [script/code/mcp-session-record.md](./script/code/mcp-session-record.md) | MCP 实录摘要模板 |

### 后端规范（`src/server/`）

| 文件 | 内容 |
|------|------|
| [backend/README.md](./backend/README.md) | 目录索引 |
| [backend/human/README.md](./backend/human/README.md) | API 与 SSE 在架构中的位置（人类） |
| [backend/code/api-response.md](./backend/code/api-response.md) | API 响应格式 |
| [backend/code/types.md](./backend/code/types.md) | 类型定义 |
| [backend/code/routes.md](./backend/code/routes.md) | 路由定义 |
| [backend/code/process.md](./backend/code/process.md) | 进程管理 |
| [backend/code/sse.md](./backend/code/sse.md) | Server-Sent Events |
| [backend/code/static-spa.md](./backend/code/static-spa.md) | 静态资源与 SPA 回退 |

### 前端规范（`web/src/`）

| 文件 | 内容 |
|------|------|
| [frontend/README.md](./frontend/README.md) | 目录索引 |
| [frontend/human/README.md](./frontend/human/README.md) | 控制台定位与协作（人类） |
| [frontend/code/react-components.md](./frontend/code/react-components.md) | React 组件 |
| [frontend/code/imports.md](./frontend/code/imports.md) | 导入顺序 |
| [frontend/code/tailwind-css.md](./frontend/code/tailwind-css.md) | Tailwind CSS |
| [frontend/code/ui-components.md](./frontend/code/ui-components.md) | UI 组件 |
| [frontend/code/state.md](./frontend/code/state.md) | 状态管理 |
| [frontend/code/api-client.md](./frontend/code/api-client.md) | API 客户端 |
| [frontend/code/routing.md](./frontend/code/routing.md) | 路由 |
| [frontend/code/layout.md](./frontend/code/layout.md) | 布局组件 |
| [frontend/code/feature-progress-ui.md](./frontend/code/feature-progress-ui.md) | Feature 进度 UI 与 `__JOB_STEP__` |

### 测试规范（`tests/`）

| 文件 | 内容 |
|------|------|
| [test/README.md](./test/README.md) | 目录索引 |
| [test/human/README.md](./test/human/README.md) | 离线 vs 真网验收（人类） |
| [test/code/naming.md](./test/code/naming.md) | 文件命名 |
| [test/code/structure.md](./test/code/structure.md) | 测试结构 |
| [test/code/environment.md](./test/code/environment.md) | 环境变量控制 |
| [test/code/assertions.md](./test/code/assertions.md) | 断言规范 |
| [test/code/import.md](./test/code/import.md) | 导入规范 |
| [test/code/config.md](./test/code/config.md) | Playwright 配置 |
| [test/code/tags.md](./test/code/tags.md) | 测试标签 |

### Harness / Hooks

| 文件 | 内容 |
|------|------|
| [harness/README.md](./harness/README.md) | 文档子目录索引 |
| [harness/human/README.md](./harness/human/README.md) | Hooks 与交接（人类） |
| [harness/code/README.md](./harness/code/README.md) | 编写 hook 的约定（AI） |
| [harness/hooks/README.md](./harness/hooks/README.md) | 各脚本自动生成索引 |

### 其他规范

| 文件 | 内容 | 适用范围 |
|------|------|----------|
| `.cursor/rules/local-mcp-validation.mdc` | MCP 浏览器验证流程 | 浏览器自动化 |
| `harness/README.md` | Agent hooks 实现与命令 | Hook 开发与运维 |

---

## 快速参考

### 新增功能模块
```typescript
// 详见：docs/script/code/feature-module.md
src/features/<slug>/index.ts → 导出 { id, displayName, run }
```

### 新增 API 端点
```typescript
// 详见：docs/backend/code/api-response.md
src/server/main.ts → 返回 { ok: true, ... } 或 { ok: false, error }
```

### 新增前端组件
```typescript
// 详见：docs/frontend/code/react-components.md、docs/frontend/code/tailwind-css.md
web/src/components/ → 函数组件 + @/ 别名导入 + Tailwind 类名顺序
```

### 新增测试
```typescript
// 详见：docs/test/code/naming.md、docs/test/code/structure.md、tests/README.md
tests/mcp/scripts/verify-offline.ts（离线契约）；Feature 真网步骤放 tests/mcp/features/*.md（AI + MCP）；**用户向流程说明**放 src/features/<目录>/README.md（与 MCP 文档均由 npm run sync:feature-docs / hook 刷新 AUTO）；共享步骤放 tests/actions/，纯数据放 tests/pure/
```

---

## 代码审查清单

提交前确保：
- [ ] 已阅读对应模块的代码规范
- [ ] `npm run build` 通过
- [ ] 新功能有对应测试
- [ ] 敏感信息未提交（`.env`、`storage-state.json`）
- [ ] 日志包含 `[feature-id]` 前缀（脚本代码）
- [ ] Playwright 选择器已验证（必要时使用 `npm run codegen`）

---

## 相关文档

- [docs/README.md](./README.md) - 文档树与 `code/` / `human/` 说明
- [项目主 README](../README.md) - 架构概览、CLI 使用
- [Web 前端 README](../web/README.md) - 前端架构、路由、组件库
- [Harness 实现](../harness/README.md) - Agent hooks、收尾流程
