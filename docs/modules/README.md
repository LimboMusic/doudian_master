# 业务模块文档（`docs/modules`）

本目录按**垂直能力域**组织文档（与 `src/features/*` 或独立技术栈模块对应），方便在改某一类功能时**先读约束再动代码**。

## AI 阅读顺序（写码前）

1. **读本目录下对应子模块的总览**  
   `docs/modules/<模块名>/README.md`：落点路径、与其它层（Web、CLI、脚本）的边界、运维入口、**代码规范锚点**（若有）。

2. **再读该模块的 AI 细则**  
   `docs/modules/<模块名>/code/README.md`：实现应落在哪些目录、与全仓 TypeScript / 前端哪些文档对齐、**必须同步的契约**（步骤 id、SSE 类型、三处同步等）。

3. **涉及产品边界、合规、威胁模型时**  
   `docs/modules/<模块名>/human/`：设计意图与人类可读说明；**不要**在未理解边界的情况下扩大自动化范围。

4. **全仓横切规范**（按需查阅，不替代模块内约定）  
   | 目录 | 用途 |
   |------|------|
   | [`docs/general/code/`](../general/code/) | TypeScript、命名、导入等通用写码约定 |
   | [`docs/frontend/`](../frontend/) | 控制台 React / API 客户端 / **任务页本地历史**等前端规范 |
   | [`docs/script/`](../script/) | CLI、Playwright、会话与日志 |
   | [`docs/backend/`](../backend/) | 若修改 Express 路由、静态托管、SSE 形状等 |
   | [`docs/test/`](../test/) | 测试结构与断言 |

模块内 `code/README.md` 通常会显式引用 `general` / `frontend` 中与该域相关的条目。

## 当前子模块

| 子模块 | 说明 |
|--------|------|
| [`mobile-douyin-app/`](./mobile-douyin-app/README.md) | Android 抖音 / Appium 商城演示；`src/mobile/`、`src/server/mobile-*`、`MobileMallDemoPage` |

新增业务域时：在 `docs/modules/<新模块>/` 下复用 **`README.md` + `code/README.md` +（可选）`human/`** 结构，并在此表增加一行。

## 与代码路径的对应关系

- **`docs/modules/*/code/`** → 面向 Agent：**从哪里改、必须与谁保持同步**。  
- **`src/`、`web/`** → 真实实现；以模块 README 中的表格与锚点为准。  
- 若模块 README 与代码不一致，**以代码与测试为准**，并应回头更新文档。

---

本文件用于在 Cursor / Agent 阅读 `docs/modules` 时**快速建立上下文**；具体条款仍以各子模块与 `docs/*/code/` 内文档为准。
