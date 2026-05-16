# 手机抖音 / 抖店 App（AI 写码约定）

## 代码落点

实现向 **`src/mobile/`** 收敛：配置、类型、流程脚本与控制台集成接口放在该目录下，与 Playwright `FeatureModule` **并行**，不强行合并进 `run({ page })` 签名。

**运维向说明**（启动、`mobile:dev`、环境变量、日志、停止、诊断产物）：见同模块 [人类可读总览](../../human/mobile-douyin-app/README.md)（路径：`docs/modules/human/mobile-douyin-app/README.md`）。

| 区域 | 路径 |
|------|------|
| 流程 / 诊断 | `src/mobile/*.ts` |
| HTTP / SSE | `src/server/mobile-routes.ts`、`mobile-appium-log-tail.ts` |
| 前端页 | `web/src/pages/MobileMallDemoPage.tsx` |
| 启动脚本 | `scripts/mobile-dev.mjs`、`run-appium-with-log.mjs` |

## 与 Web 规范的关系

- 仍遵守仓库通用 TypeScript 约定：[../../../general/code/typescript.md](../../../general/code/typescript.md)。
- 若日志需要被控制台时间线解析，可类比 Web 的 `__JOB_STEP__` 思路；与前端共享字段时参考 [../../../frontend/code/feature-progress-ui.md](../../../frontend/code/feature-progress-ui.md)。

## 设计边界

合规、风控与非目标见 [../../human/mobile-douyin-app/README.md](../../human/mobile-douyin-app/README.md) 及同目录 `01-`～`08-` 各篇；修改行为前必读 **威胁模型与边界** 文档。

---

## 每步页面 XML 与详细日志

- [page-xml-and-logs/README.md](./page-xml-and-logs/README.md)：`.data/mobile-job-artifacts/<jobId>/` 下 `step-*.xml` / `step-*.meta.json`、SSE 控件摘要、环境变量 `MOBILE_STEP_*`。

---

## 代码规范（摘要）

完整规范见 **[人类可读总览](../../human/mobile-douyin-app/README.md#mobile-douyin-code-standards)**（路径：`docs/modules/human/mobile-douyin-app/README.md`，锚点 `mobile-douyin-code-standards`）。若编辑器无法跳转相对链接，请在仓库中直接打开该文件并搜索「代码规范与编程注意点」。

涵盖：目录职责、步骤三处同步、Appium 队列与取消、选择器/XPath、SSE 类型同步、失败诊断、合规、Windows 脚本等。

写本模块代码时请额外遵守：

- 新增步骤：同步 `MobileStepId` + `MOBILE_MALL_DEMO_STEP_DEFS` + `MobileMallDemoPage` 的 `STEP_ORDER`。
- 长等待与停止：用 `interruptiblePause` / `waitDisplayedWithCancel`，勿长时间独占 Appium。
- 用户输入进 XPath：先规整/转义，避免破坏表达式。
- 不把密钥、账号、`storage-state` 写入仓库；产物仅存 `.data/` 且勿提交。
