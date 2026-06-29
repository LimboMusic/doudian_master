## ADDED Requirements

### Requirement: 自动批量编排处理流程
系统 SHALL 在未设置 `DOUDIAN_PRODUCT_ID` / `DOUDIAN_PRODUCT_IDS` 时，自动执行：拉取 move list 草稿 ID → 加载状态文件 → 过滤已完成和已超限 ID → 逐个处理剩余 ID。

#### Scenario: 标准批量运行
- **WHEN** 无手动 ID 环境变量，move list 有草稿 ID，状态文件存在
- **THEN** 系统仅处理不在 `done` 且不在 `failed` 且重试次数未超限的 ID，按顺序逐个执行

#### Scenario: 所有 ID 已完成
- **WHEN** move list 草稿 ID 全部在 `done` 中
- **THEN** 系统打印「本次无待处理商品」，正常退出，不报错

#### Scenario: 快速模式兼容
- **WHEN** 设置了 `DOUDIAN_PRODUCT_ID` 或 `DOUDIAN_PRODUCT_IDS`
- **THEN** 系统跳过 move list 拉取和状态文件逻辑，直接处理指定 ID（原有行为）

### Requirement: 运行结束后打印汇总
系统 SHALL 在批量处理完成后输出汇总日志：本次处理数、成功数、失败数、`failed` 列表（如有）。

#### Scenario: 存在 failed ID 时打印警告
- **WHEN** 批量运行结束后 `failed` 列表非空
- **THEN** 日志打印「以下商品已达最大重试次数，需人工介入：[id1, id2, ...]」
