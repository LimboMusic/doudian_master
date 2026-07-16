## ADDED Requirements

### Requirement: 以可比商品变体判断严格同款
系统 MUST 以 `ComparableVariant` 为单位输出 `strict_same / similar / needs_review / excluded`，并综合视觉、标题、尺寸、数量、材质、包装、版本与品牌/IP证据。

#### Scenario: 规格证据完整且一致
- **WHEN** 主体造型和关键视觉细节一致、核心SKU可归一、标题无冲突且不存在品牌/IP、定制、代际或套装冲突
- **THEN** 系统将该变体标记为 `strict_same` 并保存置信度与证据引用

#### Scenario: 只有文本或图片相似
- **WHEN** 长搜索词命中或图片相似，但关键规格缺失或冲突
- **THEN** 系统标记 `similar`、`needs_review` 或 `excluded`，不得直接认定严格同款

### Requirement: 同款竞争群只聚合严格同款
系统 SHALL 为高潜候选维护10～20家独立店铺的同款竞争群，只有归一到同一变体的 `strict_same` 成员参与统一规格价格、销量、排名和商家数量聚合。

#### Scenario: 召回不足
- **WHEN** 严格同款独立商家少于目标数量
- **THEN** 系统如实展示实际数量，不用相似款补足聚合

### Requirement: 弱店突破证据与复核
系统 SHALL 将店铺弱度和商品突破分开保存，使用“三项必选 + 至少两项辅助证据”产生候选，并保留人工确认、原因码和7天复评时间。

#### Scenario: 生成弱店证据包
- **WHEN** 候选进入弱店复核优先级前三
- **THEN** 系统保存罗盘榜单行、目标商品首屏、店铺头部和店内商品网格四张必需截图，并按直播、身份和异常低价条件追加证据

#### Scenario: 证据不足
- **WHEN** 店铺身份、直播驱动或店内相对表现无法确认
- **THEN** 系统保持 `pending_review` 或 `insufficient_evidence`，不得自动确认弱店突破

