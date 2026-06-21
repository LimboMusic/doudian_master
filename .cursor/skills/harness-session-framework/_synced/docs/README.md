# 文档总览

本目录按**技术域**分子文件夹（`general/`、`script/`、`frontend/`、`backend/`、`test/`、`harness/`、`modules/`）。每个域内统一采用**双轨**：

| 子目录 | 读者 | 内容 |
|--------|------|------|
| **`code/`** | AI 与日常写码 | 可执行的规范：命名、结构、API 形状、日志与测试约定等 |
| **`human/`** | 人类快速理解 | 通俗说明：该块在整仓中的位置、数据流、特点、与相邻模块如何协作 |

**总入口（规范索引）**：[CODING_GUIDE.md](./CODING_GUIDE.md)（指向各域 `code/` 下的具体文件）。

**垂直业务模块（`src/mobile` 等）阅读顺序**：[modules/README.md](./modules/README.md)。

**与仓库根文档的关系**：根目录 [README.md](../README.md) 仍是「项目怎么用」的主入口；`docs/` 负责**分层细化**与**规范落盘**。
