## ADDED Requirements

### Requirement: 持久化商品处理状态
系统 SHALL 在 `.data/edit-draft-state.json` 中维护三态记录：`done`（成功 ID 列表）、`retries`（ID 到重试次数的映射）、`failed`（超限 ID 列表）。文件不存在时自动创建，所有字段初始化为空。

#### Scenario: 首次运行状态文件不存在
- **WHEN** `.data/edit-draft-state.json` 不存在
- **THEN** 系统创建文件，内容为 `{"done":[],"retries":{},"failed":[]}`

#### Scenario: 成功处理后写入 done
- **WHEN** 商品 ID 处理成功
- **THEN** 该 ID 追加至 `done` 数组，从 `retries` 中移除（如有），立即写入文件

#### Scenario: 失败后累加重试计数
- **WHEN** 商品 ID 处理失败且重试次数 < `EDIT_DRAFT_MAX_RETRIES`
- **THEN** `retries[id]` 加 1，立即写入文件

#### Scenario: 超出最大重试次数
- **WHEN** 商品 ID 的 `retries[id]` 达到 `EDIT_DRAFT_MAX_RETRIES`
- **THEN** 该 ID 移入 `failed` 数组，从 `retries` 中移除，立即写入文件

### Requirement: 支持手动重置单条记录
系统 SHALL 在启动时检查 `RESET_PRODUCT_ID` 环境变量，若设置则将该 ID 从 `failed` 和 `retries` 中移除，使其在本次运行中被重新处理。

#### Scenario: 重置 failed 状态的 ID
- **WHEN** `RESET_PRODUCT_ID=<id>` 且该 ID 在 `failed` 列表中
- **THEN** 该 ID 从 `failed` 移除，本次运行正常处理该商品
