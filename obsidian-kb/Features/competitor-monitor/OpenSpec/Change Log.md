---
updated_at: "2026-07-28 23:30 +08:00"
---

# OpenSpec Change Log — 同行潜力商品监控

> OpenSpec change：`harden-competitor-monitor-quality-contract`（进行中）· 历史：`build-competitor-monitor-observe-workflow`。

## 2026-07-28 — harden quality contract（三轴 / 漏斗 / nextRunPlan）

- 落地三轴状态（执行/质量/推荐）、`GateEvaluation`、`nextRunPlan`、操作意图 `daily_observe|repair_probe|new_formal_snapshot`。
- Live 规范化产物改为 `evidence/normalized-observation.json`；fixture Run 仍用 `fixture.json`。
- 高容量发现漏斗：原始≤1000 → shortlist≤100（约20%）→ 深挖≤5；来源 40% 配额与 `discovery_source_exhausted`。
- 资源预检矩阵 + 来源级降级；`repair_probe` 不写正式快照/不更新正式推荐指针。
- 报告/Web/CLI 展示中文三轴、门槛矩阵与可访问 hover/focus 说明。
- 测试：`tests/competitor-monitor/quality-contract.test.ts` 纳入 `npm run test:competitor-monitor`。

## 2026-07-22 — Tracer 5 Web / Skill / 质量门 / Gate C fixture

- 完成 Operations API：`list runs`、`pointers`、`report`、`audit`、人工反馈；次日深挖优先级纯函数（跟进 2/5、证据不足补采、排除冷却；不可绕过硬门槛）。
- Web：`/operations/today|competitor-monitor|runs/:runId|reports`；Skill：`.agents/skills/competitor-monitor-operations/`。
- MCP registry 登记 `competitor-monitor`；`npm run test` / `test:competitor-monitor` / `ui:build` 通过。
- Fixture Gate C runId：`c9781892-66d0-48ef-87d9-ad681c3acb12`；报告路径见 `reports/competitor-monitor/2026-07-22/...`（gitignore）。
- 定时：`scripts/competitor-monitor-daily-schedule.mjs` + `.codex/automations/competitor-monitor-daily.md`，默认 `COMPETITOR_MONITOR_SCHEDULE_ENABLED` 未开。
- Feature README：`src/features/competitor-monitor/README.md`。
- 未决：真实登录 3 日 soak、3.6 连续正式快照日历、成本参数校准样本。

## 2026-07-17 — 抖音分享链接进入报告契约

- 实机分享脚本从 Obsidian `js` 代码块原样提取，在停止并重启 Appium 后仍可重复执行；两次完整回归均得到新 `shareUrl`并交叉校验到同一商品ID。
- `competitor-daily-report` 新增分享链接 Requirement：候选卡、详情和竞争群行必须可点击/复制规范化 `https://v.douyin.com/{shareCode}/`。
- Top 5 缺有效 `shareUrl` 时以 `share_link_missing` 降级；历史报告锁定当时链接，后续新短链不回写旧报告。
- 快照和报告禁止保存完整剪贴板、302 `Location`、query、fragment、追踪和设备参数。
- 同步更新 `design.md`、`tasks.md`和 `specs/competitor-daily-report/spec.md`，严格校验通过。
- `provisional` 店铺身份补采固定为每正式日最多一次、连续最多3日；同日补跑不重复计数，成功升级 `confirmed`，耗尽转 `exhausted` 并退出深挖配额但保留历史。
- `exhausted` 只能在新证据类型、能力/schema 升级或可审计人工修复时重新激活；新分享短链和普通重新出现不重置计数，每次重激活记录触发指纹。

## 2026-07-17 — 历史短链失效与手动刷新

- 历史报告继续保留原始 `shareUrl`；只读验证判定过期/不可达时显示 `share_link_expired`、验证时间和原因，不静默替换。
- 用户显式 `refresh_share_link` 才启动只读 Appium 补采；成功创建新证据/链接版本供后续报告使用，失败记录 `share_link_refresh_failed` 与审计事件。
- 旧快照、旧manifest和历史HTML保持不可变；禁止用搜索URL、标题或未校验重定向冒充新链接。
- 入口边界确认：Web、Skill、CLI 共用 `refresh_share_link`，刷新作为原日报 Run 的子 Step，沿用父 Run 上下文和审计链，不创建独立 Run。
- 刷新幂等确认：同一父 Run/候选只允许一个子 Step，重复请求复用进行中或终态结果，不重复启动 Appium。
- 历史 HTML 交互确认：刷新按钮只调用统一 Operations API，展示子 Step 状态，不直接启动 Appium或改写历史 HTML。
- 状态获取确认：历史 HTML 采用有界定时轮询 Operations API，终态/超时/关闭页面停止，不新增 SSE 通道。
- 轮询节奏确认：前 3 次每 2 秒，之后每 5 秒，最长 5 分钟；超时标记 `refresh_status_timeout`。
- 生命周期确认：关闭历史报告只停止前端轮询，不取消后台刷新；重开后凭 `stepId` 恢复查询。
- 取消语义确认：运行中的刷新 Step 可协作式取消并回收子进程树，记录审计；终态不可撤销。
- 取消超时确认：graceful 等待 10 秒；无响应则强制终止子进程树并标记 `cancelled_forced`。
- 部分证据确认：取消时读到的剪贴板/重定向/页面片段隔离保存，不升级正式快照或新链接，旧链接保留。
- 隔离证据留存确认：原始内容保留 30 天，到期只保留 hash、类型、时间、关联 Step 和失败原因。
- 清理触发确认：每次日报 Run 开始前执行一次幂等维护 Step，失败不阻塞 observe 主流程。
- 清理失败确认：最多自动重试一次；仍失败标记 `maintenance_partial`，日报继续执行并记录待清理数量。
- 展示确认：`maintenance_partial` 显示在日报顶部数据质量/维护警告区，不改变候选结论和推荐区。
- 升级确认：连续 3 个正式日报日出现 `maintenance_partial` 时产生 `maintenance_degraded` 运营告警，恢复成功后清零。
- 告警分发确认：第一阶段只在 Web 运营控制台和日报顶部展示，不接外部通知渠道，事件仍进入统一审计流。
- 告警确认确认：Web“确认已读”只记录操作者、时间和备注，不改变告警状态或隐藏未恢复告警。
- 确认权限确认：第一阶段不做角色区分，任何能打开 Web 的访问者都可确认；审计保留会话标识、时间和备注，不扩展其他写权限。
- 重复确认确认：按 `alertId + browserSessionId` 幂等，后续点击更新备注/最后时间，不产生重复告警事件。
- 确认留存确认：告警确认与对应审计事件保留 365 天，到期按审计策略归档或清理。
- 归档查询确认：Web 提供只读查询并标记 `archived`，不允许修改、删除或重新触发原告警。
- 归档筛选确认：支持按日期范围、告警类型和候选 `candidateId` 筛选，保持只读并保留审计引用。
- 归档分页确认：按时间倒序每页 50 条，游标绑定当前筛选条件。
- 归档导出确认：支持当前筛选的全字段导出并记录结果 hash；保留备注/会话信息，但排除凭据、完整剪贴板、302 和设备参数。
- 导出格式确认：第一阶段使用带 BOM 的 UTF-8 CSV，固定列顺序，嵌套字段为稳定 JSON 字符串，日期采用 Asia/Shanghai 格式。
- 导出文件名确认：`competitor-alerts_{from}_{to}_{exportedAt}.csv`，范围为 `YYYYMMDD`，时间为 Asia/Shanghai `YYYYMMDD-HHmmss`，空范围用 `all`。
- 导出产物留存确认：CSV 仅为本次下载生成，不落盘、不提供重新下载；审计仍保留筛选、会话、时间、文件名和结果 hash。
- 导出上限确认：单次最多 10,000 条；超限返回 `export_result_limit_exceeded` 与匹配总数，不生成部分文件。

## 已创建

- `build-competitor-monitor-observe-workflow`
  - 路径：`openspec/changes/build-competitor-monitor-observe-workflow/`
  - 状态：proposal / design / 7份 capability specs / tasks 全部完成。
  - 校验：`openspec validate build-competitor-monitor-observe-workflow --strict` 通过。
  - 范围：只读 `observe` 工作流；市场候选、同款竞争群、货源成本、Agent注释、HTML日报、Web、Skill和最后的Codex定时任务。
  - 实施顺序：六个 tracer bullet；SQLite不阻塞，具体外部字段和晓风倍率留给真实spike/样本校准。
  - 权限状态：仅设计完成；未实施，不得据此宣称功能可用或定时任务已创建。

## 2026-07-25 Compass 商品卡榜契约修正

- 真实 Edge 页面确认使用 `/shop/chance/rank-product`，而不是旧的 `/shop/chance/product-rank`。
- 采集契约切换为 `/compass_api/shop/mall/product_rank/product_card_hot_v2`，查询包含 `cate_id`、`rank_type=3`、`date_type=1`；解析 `data.card_list`。
- 同步更新 OpenSpec design/spec/tasks 与代码测试；旧 `market_hot_sale` 的 `11001` 仅作为历史误判记录。

## 关键工件

- `proposal.md`：变更动机、用户可见能力、影响和非目标。
- `design.md`：工作流层、Store、领域对象、三类Adapter、规则/Agent边界、报告与集成路径。
- `specs/`：7项新增能力的Requirement与Scenario。
- `tasks.md`：按Gate和六个tracer bullet排序的实施、测试、接入与文档任务。

## 相关笔记

- [[../README]]
- [[../Phase 1 Observe Implementation Plan]]
- [[../Decision Map]]
- [[Platform/OpenSpec]]
