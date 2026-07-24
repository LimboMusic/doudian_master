---
name: doudian-master
description: "Comprehensive operating skill for the doudian_master repository: route requests across 抖店/晓风/飞鸽/活动/优惠券/草稿商品编辑/mobile Appium automation, choose the right src/features CLI or scripts entrypoint, preserve login/profile safety, debug Playwright/Edge/storage-state issues, and update project automation code. Use when the user mentions doudian_master, 抖店自动化, 晓风上货, 草稿箱商品, 低价好物, 单品直降, 优惠券加商品, 登录态, Edge profile, storage-state, Appium/mobile crawl, or asks which project script/feature to run."
---

# Doudian Master

Operate `doudian_master` by routing each request to the right existing feature, script, login/profile flow, or live-operation runbook. Keep this file as the navigation hub; load only the detail file needed for the task.

## Always Do

1. Prefix shell commands with `rtk`.
2. Read the specific source file before running or editing it.
3. For live 抖店/晓风 actions, run the narrowest possible test first and report exact product IDs/status.
4. Never run default batch mode when the user asked for one item, five items, or named IDs.

## Live Login And Cross-Domain Lessons

- Prefer a root `session.json` when present; `src/utils/config.ts` resolves it before the legacy `.data/storage-state.json`. Keep session exports gitignored and never put cookie/token values in notes, prompts, reports, or logs.
- Xiaofeng low-goods collection must reuse one browser context and route through `fxg.jinritemai.com` workbench home → `fuwu.jinritemai.com` service market → Xiaofeng. A standalone direct navigation can open the page without shop binding.
- For live source search, require an observed search submission and real offer rows before accepting results. Default/hot rows are not evidence of title matching; unknown freight/cost remains unknown instead of being guessed.
- For Compass live collection, treat HTTP 200 with `st/code=11001` as a degraded/rate-limited source, not as a successful empty dataset. Do not use fixtures or stale cache to claim a complete daily report.

### 抖店 / Compass 网络路由排查

- 页面登录正常但接口限流、超时或空数据时，先验证实际路由，再判断登录态、反爬或服务端限流。
- 优先使用 `local-vpn-monitor` 的域名级 DIRECT 配置：`profiles/doudian-direct.yaml`，精确覆盖 `fxg.jinritemai.com` 与 `compass.jinritemai.com`；不要先把整个 Edge/Chrome 进程切为直连。
- 抖店和 Compass 必须分别观察；只给 `fxg.jinritemai.com` 直连不会改变 Compass 的线路。
- 应用覆盖后确认 Mihomo 为 `rule` 模式，Clash Verge 已启用 `net-monitor-routing.yaml` Merge 并 Reload；以连接表实际 `DIRECT/PROXY` 为准。
- 若 Compass 仍返回 `11001`，保留为服务端限流/请求频繁候选，不把空数据认定为成功日报。

## Detail Map

- **Project architecture / feature contract**: read `references/architecture/project-map.md`.
- **CLI features and package commands**: read `references/indexes/features-and-commands.md`.
- **Standalone scripts and probes**: read `references/indexes/scripts.md`.
- **Login, storage-state, Edge profile**: read `references/operations/login-and-profiles.md`.
- **Live safety, PowerShell env, accidental batch recovery**: read `references/operations/live-safety.md`.
- **草稿商品编辑 / 适用年龄 / 发布状态**: read `references/runbooks/edit-draft-goods.md`, then `.agents/skills/doudian-draft-edit/SKILL.md` if DOM-level browser steps are needed.
- **晓风/1688上货**: read `.agents/skills/xiaofeng-uploader/SKILL.md`, then `references/indexes/scripts.md`.
- **Mobile/Appium flows**: read `references/runbooks/mobile-appium.md`.
- **同行监控日报 / competitor-monitor observe**: read `.agents/skills/competitor-monitor-operations/SKILL.md` (start/resume/status/repair/explain). Do not duplicate workflow state outside WorkflowStore.

## Quick Routing

- Need to choose what to run: start with `references/indexes/features-and-commands.md`.
- Need to debug login or "跳登录页": start with `references/operations/login-and-profiles.md`.
- Need to edit/publish draft goods: start with `references/runbooks/edit-draft-goods.md`.
- Need to inspect 晓风 move list or low-goods pages: start with `.agents/skills/xiaofeng-uploader/SKILL.md`.
- Need competitor daily observe / 同行监控: start with `.agents/skills/competitor-monitor-operations/SKILL.md`.
- Need to update code: start with `references/architecture/project-map.md`, then the relevant feature/script file.

## Validation

- Code: `rtk npm run build`; broader check: `rtk npm run test`.
- Live single-product check: echo `DOUDIAN_PRODUCT_ID`, verify logs say `手动模式：共 1 个商品`.
- Skill check after edits: `PYTHONUTF8=1 rtk python C:\Users\Administrator\.codex\skills\.system\skill-creator\scripts\quick_validate.py .agents\skills\doudian-master`.
