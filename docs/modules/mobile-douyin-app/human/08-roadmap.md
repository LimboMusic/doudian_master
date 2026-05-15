# 08：分阶段路线图

## P0：文档与对齐（当前阶段）

- [x] 本目录下边界、风险、设备、技术栈、场景卡、集成与路线图文档齐备。
- 团队评审：确认 **Android 为主**、是否 **阶段性排除 iOS**、各场景默认走 Web 还是 App。
- PoC 清单（人工执行即可）：
  - `adb devices` 稳定 `device`。
  - Appium 2 + uiautomator2 driver 安装与 `appium driver doctor` 无阻塞项。
  - 手工编写最小脚本：启动目标 App → 等待主屏某控件 → 一次点击 → 截图到本地。

## P1：单设备单任务（代码 PoC）

- 仓库内新增 **最小** Node 脚本或 CLI：`mobile:doctor`、`mobile:smoke`（具体命名实现时定）。
- 会话管理：单例 driver，进程退出时 `quit`。
- 与 `.data/` 日志、失败 dump 路径打通。

## P2：多场景脚本库

- 将 [06-scenarios.md](./06-scenarios.md) 中场景拆为可调用模块（Page Object + 队列）。
- 引入简单 **任务队列**（内存队列即可），避免并发争用。

## P3：与 `web/` 页面编排集成

- `src/server/main.ts` 新增 `mobile` 相关路由与 SSE（或独立端口服务 + 代理）。
- 前端新增页面：选设备、选场景、填参数、看日志与步骤时间线。
- 可选：与现有 Feature 详情页风格统一（Tailwind + 既有组件）。

## P4：硬化与运维（可选）

- 设备农场、云真机、CI 夜间回归（成本高，仅在有预算时考虑）。
- 与官方开放平台 API 对账：能 API 化的场景逐步 **从 UI 自动化迁移出去**。

各阶段入口文档回链：[README.md](./README.md)。
