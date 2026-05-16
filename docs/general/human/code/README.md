# 通用层 · human 下的 `code/` 说明

本目录与 [../README.md](../README.md) 同级：在「人类可读」总览旁，单独放 **与落盘日志、调试产物相关的横切约定** 入口，避免与 [../../code/](../../code/)（TypeScript 写码细则）混淆。

## 读哪个文档

| 场景 | 文档 |
|------|------|
| 手机 Appium 商城演示：每步 hierarchy XML、元数据 JSON、SSE 详细摘要 | [../../../modules/code/mobile-douyin-app/page-xml-and-logs/README.md](../../../modules/code/mobile-douyin-app/page-xml-and-logs/README.md) |
| Playwright / CLI 日志、MCP 实录 | [../../script/human/README.md](../../script/human/README.md) → [../../script/code/](../../script/code/) |

## 共同原则

- **敏感信息**：Cookie、`storage-state`、账号密码、设备唯一标识的滥用说明 **不得** 写入可公开文档来绕过风控。
- **产物目录**：可复现的调试输出默认落在仓库根下 **`.data/`**（已在 `.gitignore`），勿提交大文件或密钥。
