## ADDED Requirements

### Requirement: 自动读取晓风 move list 草稿 ID
系统 SHALL 使用 Edge persistent profile 打开晓风 move list 页面，自动翻页，提取所有铺货状态包含「草稿箱」的抖店商品 ID，返回 ID 字符串数组。

#### Scenario: 正常读取草稿 ID
- **WHEN** move list 页面成功加载，表格含「草稿箱」行
- **THEN** 系统返回所有草稿箱商品的纯数字 ID 数组（每个 ID ≥ 15 位）

#### Scenario: 多页自动翻页
- **WHEN** move list 总条数超过单页显示数量（> 100 条）
- **THEN** 系统自动点击下一页，合并所有页的草稿 ID，直到最后一页

#### Scenario: Edge 未关闭时启动
- **WHEN** 系统检测到 Edge 进程正在运行
- **THEN** 系统抛出错误，日志输出「请先退出 Edge 后重试」，不尝试启动 Edge

#### Scenario: move list 无草稿商品
- **WHEN** move list 页面加载成功但无「草稿箱」状态行
- **THEN** 系统返回空数组，日志输出「move list 未找到草稿商品」，不报错
