# obsidian-kb

抖店项目的 Obsidian 知识库（vault）。用 Obsidian 打开**本目录**即可。

- 首页: `_HOME.md`
- 平台与基础设施: `Platform/`（[[Platform/OpenSpec]]、[[Platform/Harness]]、[[Platform/Code Standards]]、[[Platform/Repo Layout]]）
- 各 feature 笔记: `Features/<id>/`
- 新建 feature: 复制 `_Templates/Feature/` 到 `Features/<id>/`

约定：配置（`.obsidian/`）与笔记入 git；`workspace.json` 等瞬时状态已 gitignore。
KB 是 [[Platform/OpenSpec|OpenSpec]] 的上游——先在这里想清楚，再 `/opsx:propose`。
