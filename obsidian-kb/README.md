---
updated_at: "2026-12-02 20:42 +08:00"
---

# obsidian-kb

抖店项目的 Obsidian 知识库（vault）。用 Obsidian 打开**本目录**即可。

- 首页：`_HOME.md`
- 电商经营日志：`Journal/`（入口见 [[Journal/README]]）
- 模板：`_Templates/Journal-Entry.md`
- Agent 规范：`AGENTS.md`

约定：配置（`.obsidian/`）与笔记入 git；`workspace.json` 等瞬时状态已 gitignore。

## 时间戳规则

- 每个 Markdown 笔记必须在 YAML frontmatter 中包含 `updated_at`。
- 固定格式：`YYYY-MM-DD HH:mm +08:00`，精确到分钟，使用本机时区（Asia/Shanghai，UTC+8）。
- 新建笔记或修改笔记内容时，在同一次改动中同步刷新 `updated_at`。
- 复制 `_Templates/` 中的模板后，立即把模板时间替换为新文件的实际时间。
