# Harness / Hooks（AI 写码约定）

## 何时读这里

你在修改 **`harness/hooks/*.mjs`**、**`harness/lib/*.mjs`**、**`.cursor/hooks.json`** 或 **`harness/lib/hook-script-descriptions.json`** 时，除根目录 [harness/README.md](../../../harness/README.md) 外，遵守下列约定。

## 必做

1. **注册与摘要**：新 hook 必须在 `.cursor/hooks.json` 注册；在 `harness/lib/hook-script-descriptions.json` 为 basename 提供**一句话摘要**（供 `sync-hook-docs` 写入 `docs/harness/hooks/*.md`）。
2. **刷新文档**：保存相关文件后应触发 `after-file-sync-hook-docs`；本地可执行 `npm run sync:hook-docs`。
3. **stdin/stdout 契约**：每个 hook 顶部注释写清输入 JSON 与输出 JSON 字段；保持与 `run-hook.mjs` 包装层兼容。

## 与 `docs/` 双轨的关系

- **`docs/harness/hooks/*.md`**：单页索引（自动生成），给人类检索「这个事件会跑哪个脚本」。
- **本 `code/` 目录**：给 AI 的**写作级**约定；与 [../human/README.md](../human/README.md) 的叙事互补。
