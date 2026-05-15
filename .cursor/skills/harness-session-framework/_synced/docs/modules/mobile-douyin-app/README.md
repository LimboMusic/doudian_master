# 手机抖音 / 抖店 App 自动化模块（设计文档）

本目录描述在 **Android/iOS 真机** 上驱动 **抖音** 或 **抖店** 等原生 App 的自动化方案，与仓库内既有 **抖店 Web 后台（Playwright）** 并行，不作为其替代品。

## 文档怎么分轨

| 子目录 | 读者 | 内容 |
|--------|------|------|
| **[`human/`](./human/)** | 人类 | 边界、合规、设备、技术栈、场景与路线图（**从 [human/README.md](./human/README.md) 开始**） |
| **[`code/`](./code/)** | AI / 实现者 | `src/mobile/` 落点与和 Web 规范交叉引用 |

## 读者与前置知识

- **读者**：要在本仓库扩展「手机端」能力的开发者；需要能接受 ADB / Appium 基础概念。
- **与现有脚本规范的关系**：Web 端 `FeatureModule` 见 [feature-module.md](../../script/code/feature-module.md)；仓库总览见根目录 [README.md](../../../README.md)。

## 模块目标

- 在 **页面（本地 Web 控制台）** 中编排、触发、观察手机端自动化任务（日志、步骤、失败快照）。
- 覆盖业务上 Web 难以替代或需与 App 混用的路径（详见 `human/01-boundaries.md` 与 `human/06-scenarios.md`）。

## 非目标

- 逆向工程、破解签名、Hook 系统框架以绕过客户端安全机制。
- 批量骚扰、未经同意的私信拉取、爬取私人数据。
- 将本仓库文档作为违反平台服务条款的操作手册。

## 推荐默认技术路线（摘要）

- **设备**：以 **Android 真机** 为主（文档详述）；iOS 仅作附录级说明。
- **驱动**：**Appium 2 + UiAutomator2**（或等价栈），由 Node 侧封装会话与任务队列；详见 `human/04-automation-stack.md`。

后续代码若落地，建议采用独立子系统（例如 `src/mobile/`），与现有 `FeatureModule`（Playwright `Page`）**并行**，而非强行合并进同一 `run({ page })` 签名；理由见 `human/07-integration-with-console.md`。
