## ADDED Requirements

### Requirement: 启动时展示状态快照
系统 SHALL 在批量处理开始前，通过 `__JOB_STEP__` 日志输出 `state_snapshot` step，包含当前 done / retrying / failed 各计数，Web UI 渲染为运行前汇总卡片。

#### Scenario: 首次运行状态快照
- **WHEN** 批量模式启动，状态文件初始化完成
- **THEN** Web UI 显示「已完成: 0，待重试: 0，已失败: 0，本次待处理: N」

#### Scenario: 部分已完成时的状态快照
- **WHEN** 状态文件已有历史记录
- **THEN** Web UI 显示已完成 / 待重试 / 已失败的实际计数

### Requirement: 实时展示每个商品处理结果
系统 SHALL 每处理完一个商品（成功或失败），通过 `__JOB_STEP__` 输出 `process_item` step，包含商品 ID、结果（success/failed/retry）和当前进度（第 X/共 Y 个），Web UI 逐条追加显示。

#### Scenario: 商品处理成功
- **WHEN** 某商品 ID 编辑保存成功
- **THEN** Web UI 该条目显示绿色成功标志，进度计数更新

#### Scenario: 商品处理失败
- **WHEN** 某商品 ID 处理抛出异常
- **THEN** Web UI 该条目显示重试计数（如「失败 2/3 次，将重试」）或红色失败标志（已超限）
