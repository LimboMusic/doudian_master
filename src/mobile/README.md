# `src/mobile/` — 抖音 App 自动化（Appium）

实现代码目录。**完整使用说明、环境、排错** 见 [docs/modules/human/mobile-douyin-app/README.md](../../docs/modules/human/mobile-douyin-app/README.md)。

## 本目录文件

| 文件 | 说明 |
|------|------|
| `config.ts` | `MOBILE_*` 环境变量 |
| `types.ts` | SSE 载荷、步骤 `MOBILE_MALL_DEMO_STEP_DEFS` |
| `mall-demo-flow.ts` | 商城演示主流程 |
| `parse-products.ts` | 从 `getPageSource()` 解析商品（`¥` / `￥`） |
| `list-fallback.ts` | 列表兜底：上滑、`RecyclerView` 首行点击 |
| `device-logs.ts` | logcat 摘要写入 `[logcat]` 日志 |
| `page-diagnostics.ts` | 失败诊断；每步 meta / 可选列表片段；`summarizePageXml` |

每步成功后在 **`.data/mobile-job-artifacts/<jobId>/`** 写入 **`step-<id>.xml`**、**`step-<id>.meta.json`**，SSE 打详细摘要；可选 **`step-<id>-list-region.xml`**。说明见 [docs/modules/code/mobile-douyin-app/page-xml-and-logs/README.md](../../docs/modules/code/mobile-douyin-app/page-xml-and-logs/README.md)。

## 快速命令

```bash
npm run mobile:dev   # Appium + 控制台（推荐）
```

打开 **http://127.0.0.1:5173/mobile/mall-demo** → **开始任务**。

服务端路由：`src/server/mobile-routes.ts`（非本目录，但与演示强相关）。
