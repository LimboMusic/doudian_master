## UI Evaluation — build-competitor-monitor-observe-workflow — 2026-07-23T00:36+08:00

> 重写时间：2026-07-23T00:39+08:00（原文件被删除后按同轮 Full mode 证据重建；未重新跑浏览器验收）。

### Execution environment

| Item | Value |
|------|--------|
| Evaluator mode | Full（`ui-contract.md`） |
| Local time | 2026-07-23 ~00:36 `Asia/Shanghai`（系统显示 +0800） |
| FE | `http://127.0.0.1:5173`（`npm run ui:dev` / Vite） |
| API | `http://127.0.0.1:3847` |
| Browser | Cursor IDE Browser（cursor-ide-browser MCP） |
| Android serial | `4cc03910` · model `2410DPN6CC` · Android `16` · state `device` |
| Package | `com.ss.android.ugc.aweme` installed；launcher activity `com.ss.android.ugc.aweme/.main.MainActivity` |
| Appium | **未运行**（`http://127.0.0.1:4723` 不可达） |
| Schedule | `COMPETITOR_MONITOR_SCHEDULE_ENABLED` **未开启**（符合人工约束：真机/罗盘/Edge 连续 3 日 soak 后再开） |
| Gate D | **未验收**；禁止用真实登录冒充 |

### Data identity

| Kind | ID / path |
|------|-----------|
| Fixture run（本轮 Web 触发） | `0536813f-154b-437e-a558-44eaeec4b6d2` · `fixtureId=normal` · `reportDate=2026-07-23` · `candidateId=cand-normal` |
| Force fixture `agent-fail` | `640aa6e3-927c-42f2-bae4-1844ed226107` · `cand-agent` |
| Force fixture `weak-same-product` | `ca519828-fd00-4f57-8c46-d72573af2839` · `cand-weak` |
| Golden fixture index | `tests/fixtures/competitor-monitor/index.json`：`normal`, `brand-ip`, `insufficient-history`, `weak-same-product`, `no-a-source`, `cost-uncertain`, `agent-fail`, `partial` |
| Screenshots | `openspec/changes/build-competitor-monitor-observe-workflow/screenshots/`（`run-detail-0536813f.png`、`report-html-0536813f.png`、`reports-narrow-390.png`、`android-baseline.png`、`android-baseline-hierarchy.xml`） |

> 以上 fixture Run **不得**冒充真实登录态 Gate C/D。真实候选 `candidateId` / 真机取证 **未执行**。

### Contract results

#### 1. 前置检查

| ID | Status | Evidence |
|----|--------|----------|
| PF-01 | PASS | `npm run build`（tsc）成功；`npm run ui:build` 成功；`npx tsx --test` 相关 suite 27 pass；FE/API HTTP 200 |
| PF-02 | PASS | 本地控制台无登录墙即可打开 `/operations/*`（本地 ops 控制台） |
| PF-03 | PARTIAL | 仅有 fixture `cand-normal` / `cand-agent` / `cand-weak`；**无真实候选**（人工后续） |
| PF-04 | PASS | `adb` 1.0.41；唯一 device `4cc03910`；model/OS/package 已记录；hierarchy+screenshot 落盘 |
| PF-05 | PASS | fixture 索引与 `fixtures.ts` 覆盖契约列出的 golden 名称 |
| PF-06 | PASS | 对本轮 HTML/manifest 粗扫无 cookie/token/password/Bearer；未写入凭据 |

#### 2. Web 操作台壳层与导航

| ID | Status | Evidence |
|----|--------|----------|
| SHELL-01 | PASS | `/operations/today` 加载；主导航可见；环境文案「Vite 5173 / API 3847」 |
| SHELL-02 | PASS | 今日运营显示 `reportDate=2026-07-23`、运行/完整报告指针、告警区、今日列表 |
| SHELL-03 | FAIL | Step 时间线/详情有数据行，但 **step 名称缺失**：API step 字段为 `id`，FE `OperationStep` 期望 `stepId`/`name` → 只见 JSON summary + `succeeded`（截图 `run-detail-0536813f.png`） |
| SHELL-04 | PARTIAL | Run 详情可见 `runId`、status、Asia/Shanghai 时间、Resume、打开报告、反馈区；Step 名缺失；审计仅 `run_created` |
| SHELL-05 | PASS | `/operations/reports` 可筛 completed/partial/failed/cancelled；列表只读 |
| SHELL-06 | PARTIAL | 390×844 下页面仍可用、主导航可点；侧栏+内容偏挤，未见明显横向裁切主 CTA（截图 `reports-narrow-390.png`） |
| SHELL-07 | PARTIAL | 无未处理 JS `error`；有 hydration/`key` warning（`AdminShell` `<p>` 嵌 `<div>` Separator；RunDetail `key`）；API 请求 200 |

#### 3. Run 与 Step 生命周期

| ID | Status | Evidence |
|----|--------|----------|
| RUN-01 | PARTIAL | Web 启动 fixture 成功；CLI/Skill 同入口未在本轮实操（代码已注册，标 PARTIAL） |
| RUN-02 | PASS | 同日再次 POST `fixtureId=normal` 复用 `0536813f…`（响应同一 `runId`） |
| RUN-03 | PASS | `force:true` 创建新 Run（`640aa6e3…` / `ca519828…`），旧 Run 仍在列表 |
| RUN-04 | NOT_TESTED | 未在 collecting/agent_pending/rendering 中刷新 |
| RUN-05 | PARTIAL | fixture 路径为 maintenance→load_fixture→evaluate→agent→render；非全量真实状态机 UI 覆盖 |
| RUN-06 | PARTIAL | `agent-fail` 产出 `unknown: agent_forced_fail`；不可恢复/可恢复注入未系统化 |
| RUN-07 | NOT_TESTED | 当前约 00:36，未做 17:00 前后对照 |
| RUN-08 | FAIL | `force` 的 `weak-same-product`（Top 0 可执行）被标 `formalReportSelected=true` 并改写 `latestComplete`→`ca519828…`，覆盖当日已有 formal `0536813f…` |
| RUN-09 | NOT_TESTED | 未测 Appium 子操作幂等 |
| RUN-10 | NOT_TESTED | 未取消中途 Run |
| RUN-11 | NOT_TESTED | 未测取消后 reopen |

#### 4. 报告展示与可执行性

| ID | Status | Evidence |
|----|--------|----------|
| REP-01 | PASS | 路径 `reports/competitor-monitor/{reportDate}/{runId}/index.html`；经 **API:3847** 可离线打开；经 Vite:5173 同路径落入 SPA 白屏 |
| REP-02 | FAIL | manifest/`h1` 副文案状态为 **`preflight`**，与 Run `completed` / formal 指针不一致；`latest-complete.html` 被 force observe-only Run 改写（见 RUN-08） |
| REP-03 | PASS | `0536813f`：Top **1** 可执行，未补位；不足不造假 |
| REP-04 | PARTIAL | 有商品标题、shareUrl、复制/刷新按钮、证据折叠；成本/营销细节依赖展开，未完整点验真实证据图 |
| REP-05 | PARTIAL | 有「同款竞争群」表；`weak-same` 显示 `same_product_insufficient`；相似混入结论未在 UI 文案层完整验证 |
| REP-06 | PARTIAL | fixture 规则测试覆盖成本/unknown；本轮 HTML 未完整展示 A/B/C 成本矩阵 |
| REP-07 | NOT_TESTED | 未打开 share_link_missing 专用态 |
| REP-08 | PASS | `640aa6e3` 显示 `unknown: agent_forced_fail`；`ca519828` Top 0 + observe_only |
| REP-09 | PARTIAL | `https://v.douyin.com/…/` + `rel=noopener noreferrer` + 复制；`shareUrlSchemaVersion=1` 在 manifest；未测非法 query/fragment 拒绝 UI |
| REP-10 | PASS | integrity.ok；敏感粗扫无命中（fixture） |
| REP-11 | PARTIAL | 报告内 filter buttons 存在；未验证 hash 分享恢复 |
| REP-12 | PARTIAL | `tabindex=0` 卡片 +「证据与解释」；未做完整键盘/触控矩阵 |
| REP-13 | PARTIAL | 状态有文字 filter/标签；未关色盲模拟 |
| REP-14 | PARTIAL | CLI 测试含 insufficient_history / 18–30h；本轮 UI 未做第 5 天边界手工断言 |
| REP-15 | FAIL | 报告 HTML **未见**「相似货源不能参与成本/利润/促销/晋级」明确说明文案 |

#### 5. shareUrl 刷新子流程

| ID | Status | Evidence |
|----|--------|----------|
| REF-01 | PARTIAL | 报告有显式「刷新分享链接」按钮；**未点击**（避免触发 Appium / 冒充 Gate D） |
| REF-02～REF-10 | NOT_TESTED | Appium 未起；按用户约束不做真实刷新链路 |

#### 6. 维护、告警、审阅、归档与导出

| ID | Status | Evidence |
|----|--------|----------|
| MAINT-01 | PARTIAL | fixture Run 含 `maintenance_cleanup` succeeded；失败重试未注入 |
| MAINT-02 | NOT_TESTED | 无 `maintenance_partial` 实报 |
| MAINT-03 | NOT_TESTED | 无连续 3 正式日 degraded（亦对齐人工 soak 约束） |
| ACK-01 / ACK-02 | NOT_TESTED | 今日无活跃告警可确认 |
| ARC-01 / ARC-02 | PARTIAL | 报告历史过滤可用；无独立归档分页/cursor UI 深测 |
| CSV-01～CSV-03 | NOT_TESTED | 本轮未点导出 |

#### 7. Android / Appium

| ID | Status | Evidence |
|----|--------|----------|
| AND-01 | PASS | 唯一授权设备；serial/model/OS/package 记录；截图 `android-baseline.png`；hierarchy `android-baseline-hierarchy.xml`（当时为 MIUI 桌面，非抖音内页） |
| AND-02～AND-14 | NOT_TESTED | **不启动抖音搜索/分享取证**；Appium server 不可用；不冒充 Gate D |

#### 8. CLI / 自动化

| ID | Status | Evidence |
|----|--------|----------|
| CLI-01 | PASS | `npm run build` |
| CLI-02 | PASS | `npm run ui:build` |
| CLI-03 | PASS | `npx tsx --test` operations + competitor-monitor 相关 27 tests pass（勿用裸 `vitest`：会报 No test suite） |
| CLI-04 | PASS | 本 Skill Full mode 按 `browser:`/`android:`/`appium:`/`CLI` 分流执行 |
| CLI-05～CLI-09 | PARTIAL | 单元/API 测试覆盖部分；非契约全文逐条 |
| CLI-10 | NOT_TESTED | MCP registry smoke 未跑 |
| CLI-11 | NOT_TESTED | **真实登录单候选 E2E + 每日最多 5 候选**未做（人工后续） |
| CLI-12 | NOT_TESTED | 调度窗口/3 日 degraded：**禁止**在 soak 前开 `COMPETITOR_MONITOR_SCHEDULE_ENABLED=1` |

### Rubric scores

| Dimension | Score | Note |
|-----------|-------|------|
| Functionality | 4/10 | 壳层可用；Step 字段错位、latestComplete/manifest status、相似说明缺失；Gate D/Android 未测 |
| Craft | 6/10 | 桌面布局清晰；窄屏挤；console hydration warning |
| Design quality | 6/10 | 报告可读；状态文案 `preflight` 误导 |
| Originality | n/a | L2 不评 |

### Backend correlation

| Request | Terminal / API | Code | Verdict |
|---------|----------------|------|---------|
| GET `/api/operations/runs/:id` 200，steps[].`id` | curl 见 5 steps | FE `RunDetailPage` 用 `s.stepId`/`s.name` | **FE-integration** — Step 名空白 |
| POST force fixture completed | pointers.latestComplete → `ca519828`（Top 0） | formal 选择逻辑 | **BE** — force/observe-only 不应抢 formal complete 指针（假设：需对照 `formalComplete` 规则） |
| HTML 状态 `preflight` | manifest.status | report renderer | **BE** — completed Run 仍写 preflight |
| GET Vite `/reports/.../index.html` | 白屏 SPA | 静态报告应由 3847 或独立静态挂载 | **Setup / FE** — 文档需标明打开方式 |
| Appium `4723` | 不可达 | — | **Setup** — REF/AND 阻塞 |

### Overall: **FAIL**

原因（门槛）：

1. 多条 MUST 为 FAIL（SHELL-03、RUN-08、REP-02、REP-15）。
2. 大量 MUST 为 NOT_TESTED（真实 E2E、17:00、Appium 刷新、Gate D / 调度）。
3. 用户明确：**未用真实登录冒充 Gate D**；**真机/罗盘/Edge 连续 3 日 soak 后再开** `COMPETITOR_MONITOR_SCHEDULE_ENABLED=1`。  
   → 整体不得写成完整通过；`tasks.md` 中 9.3/9.4 勾选 **不能**视为本轮 UI 证据通过。

### Action items (for Generator)

1. **[FE-integration]** 对齐 `OperationStep`：映射 API `id`→`stepId`，补 `name`（或改 API 返回 `stepId`/`name`），修复 Run 详情 Step 空白标题与 React `key`。
2. **[FE]** `AdminShell` 顶栏：勿在 `<p>` 内嵌 Separator `<div>`（hydration warning）。
3. **[BE]** `report-manifest.status` / HTML 副标题勿在 completed/formal 报告中写死 `preflight`。
4. **[BE]** formal/`latestComplete`：force 或 Top0/observe-only/partial 不得覆盖已验证 complete（回归 RUN-08）。
5. **[FE/Report]** 增加「相似货源不能参与成本/利润/促销门槛/晋级」显式文案（REP-15）。
6. **[Setup/Docs]** 静态报告打开方式标明 `http://127.0.0.1:3847/reports/...`；Vite 路由勿冒充 HTML。
7. **[Android/Appium][人工]** 真机启动抖音 → 搜索/详情/分享只读取证；Appium session 记录后跑 REF-* / AND-*。
8. **[Setup/Auth][人工]** 真实登录单候选 + 最多 5 候选边界（CLI-11）；**禁止**勾选 Gate D。
9. **[Setup]** soak 满 3 日后才设 `COMPETITOR_MONITOR_SCHEDULE_ENABLED=1`；此前保持 dry-run。
10. **[Docs]** 回写 `tasks.md` 9.3/9.4 为未完成，直至真实连续 3 日证据落盘。

## 2026-07-23 real-mode follow-up

本轮按无 `--fixture`、`observe`、`COMPETITOR_MONITOR_COMPASS_FIXTURE_ONLY=0`、`COMPETITOR_MONITOR_DOUYIN_MODE=live`、`COMPETITOR_MONITOR_XIAOFENG_MODE=live` 执行了真实路径，未执行任何外部写操作。

| Item | Evidence |
|---|---|
| Real run | `338c52d2-0628-4888-9e11-3860a92b63cd`，`reportDate=2026-07-23`，`candidateCount=5` |
| Report | `reports/competitor-monitor/2026-07-23/338c52d2-0628-4888-9e11-3860a92b63cd/index.html` |
| Manifest | `reports/competitor-monitor/2026-07-23/338c52d2-0628-4888-9e11-3860a92b63cd/report-manifest.json` |
| Compass | `compass_preflight_degraded`、`rank_7d_from_fixture`、`rank_30d_from_fixture` |
| Douyin/Appium | `douyin_collect_failed`；`127.0.0.1:4723` ECONNREFUSED；`live_product_detail_not_implemented`、`live_search_not_implemented`、`live_screenshots_not_implemented` |
| Xiaofeng | `xiaofeng_live_collect_not_implemented` |
| UI evaluator | Browser MCP tools unavailable in this session；不能把静态源码/HTTP 检查冒充浏览器 PASS。Android `adb devices -l` 无设备输出，相关项保持 `NOT_TESTED`。 |

结论：本 Run 是可追溯的真实模式触发，但不是“每个字段都有真实值”的完整日报；manifest 的 `top5CandidateIds=[]`、`evidenceRefs=[]` 和上述降级警告证明不能交付为完整报告。整体保持 `FAIL`，不更新 Gate D/9.3/9.4。
