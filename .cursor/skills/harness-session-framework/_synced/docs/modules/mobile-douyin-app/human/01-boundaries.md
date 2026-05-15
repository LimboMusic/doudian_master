# 01：产品边界与能力分工

## 三个「面」

| 面 | 典型入口 | 自动化手段（本仓库语境） |
|----|-----------|---------------------------|
| **抖店 Web 后台** | `fxg.jinritemai.com` 等 | 既有 **Playwright** + `FeatureModule`（`src/features/`） |
| **抖店 App** | 应用商店「抖店」商家端 | **原生 UI 自动化**（Appium / UiAutomator2） |
| **抖音 App** | 应用商店「抖音」 | 同上；部分能力为 **内容/电商混合界面** |

三者账号体系、权限、菜单并不完全一致。文档与实现前应先确认：**你要自动化的界面截图或包名属于哪一端**。

## 何时优先继续用抖店 Web（Playwright）

以下情况通常 **优先** 使用本仓库已有路径（登录态 `storage-state`、CLI、`src/server` 子进程跑 feature）：

- **订单发货、电子面单、物流相关** 若在抖店后台 Web 已完整提供，则 Web 脚本通常更稳定、可回放性更好。
- **飞鸽 / 客服工作台** 若 Web 端已覆盖业务闭环，优先 Web；仅当 Web 缺失入口或强依赖 App 时再上手机。

优势：选择器基于 DOM，与 [feature-module.md](../../../script/code/feature-module.md) 一致；CI 与本地调试成熟。

## 何时必须或强烈建议用手机 App

- **仅 App 提供的菜单**（例如某些营销入口、直播伴侣联动、仅移动端展示的模块）。
- **强依赖 App 内手势/Feed 流** 的操作（例如刷对标账号视频流、App 内店铺页与 Web 结构不一致）。
- **验证码 / 风控** 导致 Web 与 App 行为分化，需要与真实 App 环境对齐排查时（仍应控制频率，见 [02-threat-model.md](./02-threat-model.md)）。

## 与「抖音电商」开放能力的关系

字节系对外还有 **开放平台 / API**（需资质与申请）。若业务可完全 API 化（订单、消息等），应 **优先评估官方接口**，再决定是否维护 fragile 的 UI 自动化。本文档不替代开放平台文档；UI 自动化定位为 **API 不可用或 PoC 阶段** 的补充。

## 对本仓库代码结构的含义

- 现有 `FeatureRunContext` 中的 `page: Page` 表示 **浏览器页**（见 `src/features/types.ts`）。
- 手机原生自动化需要 **另一套上下文**（如 `driver` / sessionId / deviceId），不宜假装成 `Page`。
- 推荐独立模块目录 + 独立 CLI/任务入口，详见 [07-integration-with-console.md](./07-integration-with-console.md)。
