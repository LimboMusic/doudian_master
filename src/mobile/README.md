# `src/mobile/` — 抖音 App 自动化（Appium）

实现代码目录。**完整使用说明、环境、排错** 见 [docs/modules/mobile-douyin-app/README.md](../../docs/modules/mobile-douyin-app/README.md)。

## 本目录文件

| 文件 | 说明 |
|------|------|
| `config.ts` | `MOBILE_*` 环境变量 |
| `types.ts` | SSE 载荷、步骤 `MOBILE_MALL_DEMO_STEP_DEFS` |
| `mall-demo-flow.ts` | 商城演示主流程 |
| `parse-products.ts` | 从 `getPageSource()` 解析商品（`¥` / `￥`） |
| `list-fallback.ts` | 列表兜底：上滑、`RecyclerView` 首行点击 |
| `device-logs.ts` | logcat 摘要写入 `[logcat]` 日志 |

## 快速命令

```bash
npm run mobile:dev   # Appium + 控制台（推荐）
```

打开 **http://127.0.0.1:5173/mobile/mall-demo** → **开始任务**。

服务端路由：`src/server/mobile-routes.ts`（非本目录，但与演示强相关）。
