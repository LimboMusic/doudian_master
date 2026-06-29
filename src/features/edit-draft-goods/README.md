# 编辑草稿商品并发布（改标题/无品牌/裁主图/年龄/删详情图/发布）（`edit-draft-goods`）

> 本页说明：**这个 Feature 是干什么的**、**代码大致按什么顺序执行**。技术细节以 `.ts` 源码为准。

<!-- AUTO:FEATURE_FOLDER_README -->
> **本区块由 `node harness/lib/sync-feature-folder-readme.mjs`（或 Cursor `afterFileEdit` hook）根据源码自动生成**，请勿手工编辑；要写给用户看的流程说明请改下方「白话流程」区块。

## 源码索引（自动）

- **Feature id**：`edit-draft-goods`
- **列表上的名字**：编辑草稿商品并发布（改标题/无品牌/裁主图/年龄/删详情图/发布）
- **本目录 TypeScript 文件**：`src/features/edit-draft-goods/index.ts`、`src/features/edit-draft-goods/move-list-fetcher.ts`、`src/features/edit-draft-goods/state.ts`、`src/features/edit-draft-goods/ui-pipeline.ts`

### 命令行怎么跑

```bash
npm run dev -- --feature=edit-draft-goods
```

### 其它文档

- **给 AI / MCP 实测的步骤清单**：[`tests/mcp/features/edit-draft-goods.md`](../../../tests/mcp/features/edit-draft-goods.md)（相对路径从本 README 出发指向仓库内文件）
- **注册表条目**：`tests/mcp/contracts/features-mcp-registry.ts`

### 源码顶部说明（摘录）

```text
计算抖店平台字符数：中文/全角=2，【】=1各，ASCII=1
```

### 代码里出现的网址（自动列出）

- https://fxg.jinritemai.com/ffa/g/create
- https://xfdyorder.zzbtool.com/zzb_super_goods_xf/index.html#/move_list?activeKey=moveList

### 代码里读过的环境变量名（自动列出）

`DOUDIAN_PRODUCT_ID`、`DOUDIAN_PRODUCT_IDS`、`EDGE_USER_DATA_DIR`、`EDIT_DRAFT_KEEP_IMAGES`、`EDIT_DRAFT_MAX_RETRIES`、`EDIT_DRAFT_PREFIX`、`RESET_PRODUCT_ID`

<!-- END:AUTO:FEATURE_FOLDER_README -->

<!-- MANUAL:FEATURE_FOLDER_README -->

### 批量模式（默认）

不设 `DOUDIAN_PRODUCT_ID` / `DOUDIAN_PRODUCT_IDS` 时，自动从晓风 move list 拉取所有「草稿箱」商品 ID，逐个编辑。

```bash
# 须先完全退出 Edge（含后台托盘）
npm run dev -- --feature=edit-draft-goods
```

- 使用本机 Edge profile 读取晓风上货记录（默认 `EDGE_USER_DATA_DIR=system`）
- 处理进度写入 `.data/edit-draft-state.json`（`done` / `retries` / `failed`）
- 失败自动重试，上限由 `EDIT_DRAFT_MAX_RETRIES` 控制（默认 3）
- 重置某条失败记录：`RESET_PRODUCT_ID=<商品ID> npm run dev -- --feature=edit-draft-goods`

### 手动快速模式

指定单个或多个 ID，跳过 move list 拉取和状态文件：

```bash
DOUDIAN_PRODUCT_ID=123456789012345 npm run dev -- --feature=edit-draft-goods
DOUDIAN_PRODUCT_IDS=123,456 npm run dev -- --feature=edit-draft-goods
```

### 状态文件

路径：`.data/edit-draft-state.json`

```json
{ "done": ["id1"], "retries": { "id2": 1 }, "failed": ["id3"] }
```

<!-- END:MANUAL:FEATURE_FOLDER_README -->
