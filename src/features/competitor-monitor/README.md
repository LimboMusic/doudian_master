# competitor-monitor（同行监控日报 · observe）

只读每日观察工作流：罗盘榜单 → 抖音同款/弱店 → 晓风货源成本 → 规则 + 有界 Agent → HTML 报告。

## 入口

| 入口 | 用法 |
|------|------|
| CLI | `npm run dev -- --workflow=competitor-monitor-daily --mode=observe [--fixture=normal] [--force] [--runId=] [--action=start\|resume\|status\|repair\|explain]` |
| Feature 包装 | `npm run dev -- --feature=competitor-monitor`（同 Store，默认 fixture） |
| Web | `/operations/today` · `/operations/competitor-monitor` · `/operations/runs/:runId` · `/operations/reports` |
| Skill | `.agents/skills/competitor-monitor-operations/` |
| 定时（默认关） | `node scripts/competitor-monitor-daily-schedule.mjs`（需 `COMPETITOR_MONITOR_SCHEDULE_ENABLED=1`） |

统一事实源：`runOperationWorkflow` + `.data/competitor-monitor/` WorkflowStore。

## 只读边界

- **允许**：读证据、截图、计算、报告、审计、显式 `refresh_share_link`。
- **禁止**：上架/编辑/发布、改价库存营销、关用户 Edge、原地改写历史 HTML / 正式快照。
- 人工反馈（跟进/继续观察/排除/证据不足）只调次日深挖优先级，**不能**绕过硬门槛。

## 数据源

- Compass：Playwright storage-state 或 DPAPI credential（`.data/secrets/`）
- Douyin：Appium adapter（fixture / live）
- Xiaofeng/1688：Edge persistent profile（占用则降级 partial）

## 产物

- Run：`.data/competitor-monitor/runs/{runId}/`
- HTML：`reports/competitor-monitor/{reportDate}/{runId}/index.html`
- **打开方式（本地）**：经 API 静态挂载  
  `http://127.0.0.1:3847/reports/competitor-monitor/{reportDate}/{runId}/index.html`  
  （`npm run ui:dev` 的 Vite `5173` **不会**代理 `/reports`，同路径会落入 SPA 白屏；请用 3847 或报告页「打开报告」链接。）
- 指针：`.data/competitor-monitor/pointers.json`（latest vs latest-complete；force / Top0 / observe-only 不覆盖已有 formal complete）

## 配置

见 `.env.example` 中 `COMPETITOR_MONITOR_*` 占位。测试截止时间可用 `COMPETITOR_MONITOR_IGNORE_CUTOFF=1`。

## 失败恢复

- 同日幂等复用；`--force` 新建 Run。
- `--action=resume --runId=` 只跑未完成 Step。
- 17:00 Asia/Shanghai 后禁止新 Step；已跑原子 Step 可收尾为 partial。

## 验证状态（2026-07-22）

| Gate | 状态 |
|------|------|
| Gate A / Tracer 2–5 fixture | PASS（`npm run test:competitor-monitor`） |
| Web + Operations API | PASS（本地构建） |
| Skill quick_validate | PASS |
| Fixture Gate C run | PASS · `c9781892-66d0-48ef-87d9-ad681c3acb12` |
| Live 3-day soak / schedule enable | 待人工环境；automation 默认禁用 |
