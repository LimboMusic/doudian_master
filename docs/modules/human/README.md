# 业务模块 · 人类可读（`docs/modules/human`）

面向**产品边界、合规、运维与场景**；写码细则见同级 [`../code/README.md`](../code/README.md)。

## 当前子模块

| 子模块 | 总览 | 设计主题（与本目录下文件同名前缀） |
|--------|------|--------------------------------------|
| **手机抖音 / Appium** | [mobile-douyin-app/README.md](./mobile-douyin-app/README.md) | `01`～`09` 编号文档与 UI 规格，见下表 |

### `mobile-douyin-app` 主题索引

| 文档 | 说明 |
|------|------|
| [README.md](./mobile-douyin-app/README.md) | **总览**：快速开始、环境变量、日志、失败产物、代码规范锚点 |
| [01-boundaries.md](./mobile-douyin-app/01-boundaries.md) | 抖音 / 抖店 App 与 Web 后台的分工 |
| [02-threat-model.md](./mobile-douyin-app/02-threat-model.md) | 合规与滥用边界 |
| [03-device-bridge.md](./mobile-douyin-app/03-device-bridge.md) | ADB、无线调试等 |
| [04-automation-stack.md](./mobile-douyin-app/04-automation-stack.md) | Appium 等与 Playwright 的差异 |
| [05-selectors-and-stability.md](./mobile-douyin-app/05-selectors-and-stability.md) | 控件树与稳定性 |
| [06-scenarios.md](./mobile-douyin-app/06-scenarios.md) | 业务场景卡 |
| [07-integration-with-console.md](./mobile-douyin-app/07-integration-with-console.md) | 与本地控制台集成 |
| [08-roadmap.md](./mobile-douyin-app/08-roadmap.md) | 分阶段路线 |
| [09-mall-demo-ui-spec.md](./mobile-douyin-app/09-mall-demo-ui-spec.md) | 商城演示相关 UI 规格 |

---

全仓横切规范（按需查阅）：[`docs/general/`](../../general/README.md)、[`docs/script/`](../../script/README.md)、[`docs/frontend/`](../../frontend/README.md) 等。
