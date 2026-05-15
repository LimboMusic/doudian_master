# 手机抖音 / 抖店 App（AI 写码约定）

## 代码落点

实现向 **`src/mobile/`** 收敛：配置、类型、流程脚本与控制台集成接口放在该目录下，与 Playwright `FeatureModule` **并行**，不强行合并进 `run({ page })` 签名。

## 与 Web 规范的关系

- 仍遵守仓库通用 TypeScript 约定：[../../../general/code/typescript.md](../../../general/code/typescript.md)。
- 若日志需要被控制台时间线解析，可类比 Web 的 `__JOB_STEP__` 思路；与前端共享字段时参考 [../../../frontend/code/feature-progress-ui.md](../../../frontend/code/feature-progress-ui.md)。

## 设计边界

合规、风控与非目标见 [../human/](../human/) 下各篇；修改行为前必读 **威胁模型与边界** 文档。
