---
updated_at: "2026-07-17 16:27 +08:00"
---

# Code Standards

> 代码规范在 `docs/` 下落盘，本笔记只做 KB 侧索引与要点。
> 规范总入口: `docs/CODING_GUIDE.md`；分层说明: `docs/README.md`。
> Last updated: 2026-07-17 00:13 +08:00

## 文档分层

`docs/` 按技术域分子目录（`general/`、`script/`、`frontend/`、`backend/`、`test/`、`harness/`、`modules/`），每域双轨：

- `code/` — 面向 AI 与日常写码的可执行规范（命名、结构、API 形状、日志、测试）。
- `human/` — 面向人类的通俗说明（该块在整仓的位置、数据流、与相邻模块协作）。

## 要点速记

- 语言：TypeScript（ES2022 / NodeNext，strict）；英文注释。
- 最小 diff；文档落在 `docs/` 下，不散落到根。
- 机密只放 `.env`（gitignore）；`storage-state.json`、`.data/` 是敏感运行态，不入库、不进 RAG/向量索引。
- 改 feature 行为/契约 → 同一改动里更新 `src/features/<id>/README.md` 与 `tests/mcp/features/<id>.md`；新增 feature 还要更新注册表。

## 相关笔记

- [[Repo Layout]] — 目录与接线
- [[OpenSpec]] — 契约变更走查
