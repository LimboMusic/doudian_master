---
updated_at: "2026-07-17 16:27 +08:00"
---

# obsidian-kb

抖店项目的 Obsidian 知识库（vault）。用 Obsidian 打开**本目录**即可。

- 首页: `_HOME.md`
- 平台与基础设施: `Platform/`（[[Platform/OpenSpec]]、[[Platform/Harness]]、[[Platform/Code Standards]]、[[Platform/Repo Layout]]）
- 各 feature 笔记: `Features/<id>/`
- 新建 feature: 复制 `_Templates/Feature/` 到 `Features/<id>/`

约定：配置（`.obsidian/`）与笔记入 git；`workspace.json` 等瞬时状态已 gitignore。
KB 是 [[Platform/OpenSpec|OpenSpec]] 的上游——先在这里想清楚，再 `/opsx:propose`。

## 时间戳规则

- 每个 Markdown 笔记必须在 YAML frontmatter 中包含 `updated_at`。
- 固定格式：`YYYY-MM-DD HH:mm +08:00`，精确到分钟，使用本机时区（Asia/Shanghai，UTC+8）。
- 新建笔记时立即写入；修改笔记内容时，必须在同一次改动中刷新 `updated_at`。
- 复制 `_Templates/` 中的模板后，必须把模板时间替换为新文件的实际创建时间。
- Cursor / Claude / Codex 在编辑后会通过 `harness/hooks/after-file-obsidian-timestamp.mjs` 自动刷新时间戳。
- 手动全量补齐：`npm run obsidian:timestamp`；只校验格式：`npm run obsidian:timestamp:check`。
