# 页面 hierarchy（XML）与详细日志

面向 **抖音商城演示**（`runDouyinMallDemoFlow`）：在 **每步成功** 后抓取 `getPageSource()`，把 **整棵控件树** 与 **结构化元数据** 落到 `.data/`，并在 SSE 中输出 **可读摘要**，便于对照真机 UI 与 XPath。

## 落盘路径（相对仓库根）

目录：`.data/mobile-job-artifacts/<jobId>/`

| 文件 | 说明 |
|------|------|
| `step-<stepId>.xml` | 该步结束后的 **完整** UiAutomator hierarchy（XML）。 |
| `step-<stepId>.meta.json` | `savedAt`、`xmlRelativePath`、`hierarchy`：`nodeCount`、UTF-8 `byteLength`、列表区域 `listAnchor`、`listStartOffset`。 |
| `step-<stepId>-list-region.xml` | 仅当 `MOBILE_STEP_SAVE_LIST_REGION=1`：从列表/WebView 等锚点截取的片段（与报错用的 `error-*-list-region.xml` 同源逻辑，命名不冲突）。 |
| `error-<stepId>.xml` 等 | **失败** 时由 `capturePageDiagnostics` 等路径写入（见 [人类可读总览](../../../human/mobile-douyin-app/README.md)）。 |

`<stepId>` 与 `src/mobile/types.ts` 中 `MOBILE_MALL_DEMO_STEP_DEFS` 一致（如 `connect`、`parse_products`）。

## SSE / 操作记录中的日志

每步成功后约按顺序出现：

1. **体量**：全量 XML 路径、UTF-8 字节数、`<node>` 近似个数。  
2. **元数据 JSON** 路径与列表锚点、起始偏移。  
3. **可选**：`MOBILE_STEP_SAVE_LIST_REGION` 开启时的列表片段路径。  
4. **控件摘要**：`summarizePageXml` 输出带 `text` / `content-desc` / `resource-id` 的节点行（条数由环境变量控制）。

## 环境变量

| 变量 | 默认 | 说明 |
|------|------|------|
| `MOBILE_STEP_HIERARCHY_LOG_LINES` | `50` | SSE 中控件摘要最大行数（10–200）。 |
| `MOBILE_STEP_SAVE_LIST_REGION` | （空） | 设为 `1` / `true` / `yes` 时，每步额外写入 `step-*-list-region.xml`（可能较大）。 |

## 实现落点

- 主流程：`src/mobile/mall-demo-flow.ts` 内 `run()`，步骤 `done` 后。  
- 元数据与截取：`src/mobile/page-diagnostics.ts`（`buildStepPageHierarchyMeta`、`saveStepPageMetaArtifact`、`saveStepListRegionArtifact`、`summarizePageXml`）。  
- 配置读取：`src/mobile/config.ts`（`mobileStepHierarchyLogLines`、`mobileStepSaveListRegion`）。

## 性能注意

每步成功都会 **`getPageSource()`** 一次；再开 `MOBILE_STEP_SAVE_LIST_REGION` 会多写大文件。仅调试或排障时建议开启列表片段；日常可只依赖默认的 **全量 XML + meta.json + SSE 摘要**。
