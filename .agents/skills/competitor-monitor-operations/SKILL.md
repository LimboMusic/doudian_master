---
name: competitor-monitor-operations
description: Operate the competitor-monitor daily observe workflow via CLI/Web — start, resume, status, repair, explain, and refresh_share_link. Use when the user mentions 同行监控、竞品日报、competitor-monitor-daily、observe workflow、分享链接刷新、或要启动/恢复日报 Run。
metadata:
  author: doudian-master
  domain: competitor-monitor
---

# Competitor Monitor Operations

Thin Skill over the unified workflow entry. **Do not** invent a second state store — always call CLI/API that use `runOperationWorkflow` + WorkflowStore.

## Always Do

1. Prefix shell with `rtk` when available.
2. Prefer fixture smoke before live Compass/Appium/Edge.
3. Stay in **observe** mode: no publish, edit, pricing write, or marketing mutation.
4. Record `runId` from JSON output; resume with the same id.

## Quick Commands

```bash
# Start (fixture)
COMPETITOR_MONITOR_IGNORE_CUTOFF=1 rtk npm run dev -- --workflow=competitor-monitor-daily --mode=observe --fixture=normal

# Or scripts/
node .agents/skills/competitor-monitor-operations/scripts/start-daily.mjs --fixture=normal
node .agents/skills/competitor-monitor-operations/scripts/status-run.mjs --runId=<id>
node .agents/skills/competitor-monitor-operations/scripts/resume-run.mjs --runId=<id>
node .agents/skills/competitor-monitor-operations/scripts/repair-run.mjs --runId=<id>
node .agents/skills/competitor-monitor-operations/scripts/explain-run.mjs --runId=<id>
```

## Operation Intent & 三轴状态

- 显式意图 `--intent=daily_observe|repair_probe|new_formal_snapshot`（`new_formal_snapshot` 必须带 `--formalSnapshotAuditReason`）；不传按 action 推导（`repair` → `repair_probe`）。
- Run 现在有独立三轴：`triAxis.executionStatus`（执行）/ `qualityStatus`（质量）/ `recommendationStatus`（推荐），互不覆盖；`status` 字段仅为兼容投影。
- `nextRunPlan`（最多 3 条）给出未通过质量门的下一步建议与原因码，日报 HTML 与 Web Run 详情页均会展示。

## Detail Map

- Commands & flags: `references/commands.md`
- Observe boundary: `references/observe-boundary.md`
- Parent router: `.agents/skills/doudian-master/SKILL.md`
- Feature code: `src/features/competitor-monitor/`
- Web console: `/operations/today`, `/operations/competitor-monitor`, `/operations/runs/:runId`

## Validation

```bash
PYTHONUTF8=1 python C:/Users/Administrator/.codex/skills/.system/skill-creator/scripts/quick_validate.py .agents/skills/competitor-monitor-operations
rtk npm run test:competitor-monitor
```

## Live Blocker Evidence

- A live Run is not complete merely because the workflow ends with `status=completed`. Inspect `run.json`, the Compass evidence, report manifest, candidate count, and source warnings.
- If Compass `market_hot_sale` returns HTTP 200 with `st/code=11001`, keep the Run degraded/partial and record the rate-limit warning. Do not promote fixture rows, old snapshots, or empty placeholders to today's real candidates.
- Xiaofeng live mode must be entered through the Doudian service-market route in the same browser context. Verify the `air.1688.com` frame, observed search submission, real `detail.1688.com/offer/{id}.html` rows, and explicit cost/freight evidence before grading a source.
- The reusable incident record for the 2026-07-24 investigation is `obsidian-kb/Features/competitor-monitor/Research/Live Blockers and Solutions 2026-07-24.md`.
- Compass rank collection now applies a 30-second default cooldown between bootstrap/window/retry rank requests; tune `COMPETITOR_MONITOR_COMPASS_RANK_RETRY_DELAY_MS` (1000–300000 ms) only when needed.
