# 编辑草稿商品（改标题/无品牌/裁主图/删详情图/保存）（`edit-draft-goods`）

> 本页说明：**这个 Feature 是干什么的**、**代码大致按什么顺序执行**。技术细节以 `.ts` 源码为准。

<!-- AUTO:FEATURE_FOLDER_README -->
> **本区块由 `node harness/lib/sync-feature-folder-readme.mjs`（或 Cursor `afterFileEdit` hook）根据源码自动生成**，请勿手工编辑；要写给用户看的流程说明请改下方「白话流程」区块。

## 源码索引（自动）

- **Feature id**：`edit-draft-goods`
- **列表上的名字**：编辑草稿商品（改标题/无品牌/裁主图/删详情图/保存）
- **本目录 TypeScript 文件**：`src/features/edit-draft-goods/index.ts`、`src/features/edit-draft-goods/ui-pipeline.ts`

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

### 代码里读过的环境变量名（自动列出）

`DOUDIAN_PRODUCT_ID`、`EDIT_DRAFT_KEEP_IMAGES`、`EDIT_DRAFT_PREFIX`

<!-- END:AUTO:FEATURE_FOLDER_README -->

<!-- MANUAL:FEATURE_FOLDER_README -->

（请在此用白话写：用户为什么要用这个 Feature、代码大致分几步。）

<!-- END:MANUAL:FEATURE_FOLDER_README -->
