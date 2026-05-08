# 更新记录

- **每次本地 `git commit` 成功后**：由 **`.githooks/post-commit`** 追加一条（需在本仓库执行过一次 `npm run setup:hooks`，将 `core.hooksPath` 指向 `.githooks`）。
- **未产生提交时**（例如无变更、非 git 仓库、commit 失败）：仍可能由 Cursor Hook **`.cursor/hooks/prompt-session-end.mjs`** 在收尾提示词触发时追加说明性记录。

## 2026-05-08 07:38:10

- **触发**: 提示词收尾关键词自动归档
- **原话**: 完成
- **提交**: `d74a911`
- **说明**: 已执行 git add -A 并提交。
