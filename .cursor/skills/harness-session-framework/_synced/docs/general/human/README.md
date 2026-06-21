# 通用层（人类可读）

## 在仓库里扮演什么角色

「通用」指**不绑定某一子系统**（不只前端、不只脚本）的约定：TypeScript 风格、命名、导入顺序、注释与提交说明。所有 `src/`、`web/`、`tests/`、`harness/` 里的 TypeScript/JavaScript 都受其影响。

## 项目特点（从人类视角）

- **单仓多栈**：Node CLI + Playwright（`src/`）、Express API（`src/server/`）、Vite React 控制台（`web/`）共享同一套类型与工具链；通用规范保证跨目录时**读起来像同一团队写的**。
- **AI 辅助友好**：细则放在 [../code/](../code/)，便于 hook（如 `after-file-standards`）按文件路径提示对应条目，而不把长文塞进聊天窗口。
- **调试产物与 hierarchy 落盘**（`.data/`、每步 XML 等）：见同级 [code/README.md](./code/README.md)（人类可读入口；细则链到手机模块文档）。

## 和相邻文档怎么配合

- 写 **Playwright feature** 时：在遵守本目录 `code/` 的前提下，重点再看 [../../script/human/README.md](../../script/human/README.md)。
- 写 **控制台 UI** 时：叠加 [../../frontend/human/README.md](../../frontend/human/README.md)。
