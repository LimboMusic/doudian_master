# after-file-obsidian-timestamp.mjs

> **自动生成**：由 `harness/lib/sync-hook-docs.mjs` 写入；请勿手工改本节以上正文。更新 **`harness/hooks/after-file-obsidian-timestamp.mjs`**、**`.cursor/hooks.json`** 或 **`harness/lib/hook-script-descriptions.json`** 后保存对应文件会触发 `after-file-sync-hook-docs` 刷新本页。

## 摘要

保存 obsidian-kb Markdown 后自动刷新 UTC+8、精确到分钟的 updated_at（可 HARNESS_SKIP_OBSIDIAN_TIMESTAMP）

## Cursor 注册（`.cursor/hooks.json`）

| Cursor 事件 | matcher | timeout（秒） |
|-------------|---------|----------------|
| `afterFileEdit` | `Write|StrReplace` | 30 |

## 源码路径

仓库内：[`harness/hooks/after-file-obsidian-timestamp.mjs`](../../../harness/hooks/after-file-obsidian-timestamp.mjs)

## 文件头注释（摘录）

```text
afterFileEdit / PostToolUse：修改 obsidian-kb/*.md 后，自动写入 UTC+8、精确到分钟的 updated_at。
支持 file_path，也支持从 apply_patch 文本中提取 Add/Update File 目标。
禁用：HARNESS_SKIP_OBSIDIAN_TIMESTAMP=1
```

