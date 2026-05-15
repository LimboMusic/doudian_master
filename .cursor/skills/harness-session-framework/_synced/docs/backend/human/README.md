# 后端 API（人类可读）

## 在仓库里扮演什么角色

`src/server/main.ts` 提供本地 **Express** 服务：给 `web/` 控制台提供 REST 与 **SSE**（任务日志流、运行状态）。它不替代抖店官方接口，而是**编排本仓库内的 CLI / feature**。

## 项目特点

- **统一 JSON 形状**：业务成功/失败多用 `{ ok: true, ... }` / `{ ok: false, error }`，便于前端一套错误处理（细则见 [../code/api-response.md](../code/api-response.md)）。
- **静态托管 SPA**：开发态 Vite、生产态可回退到单页入口（见 [../code/static-spa.md](../code/static-spa.md)）。
- **与脚本同仓库**：API 类型与 `src/features` 可共享，减少「前后端各写一份契约」的漂移。

## 数据流（一句话）

控制台发起「跑某个 feature」→ 服务端起子进程执行 CLI → 日志行经 SSE 推回浏览器时间线。
