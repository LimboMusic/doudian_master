# Commands

Workflow id: `competitor-monitor-daily`

| Action | CLI |
|--------|-----|
| start | `npm run dev -- --workflow=competitor-monitor-daily --mode=observe [--fixture=] [--force] [--date=]` |
| resume | `... --action=resume --runId=<id>` |
| status | `... --action=status --runId=<id>` |
| repair | `... --action=repair --runId=<id>` |
| explain | `... --action=explain --runId=<id>` |
| refresh_share_link | `... --action=refresh_share_link --runId=<id> --candidateId=<id> [--douyinMode=fixture\|live]` |

## Operation Intent（同日显式意图）

- `--intent=daily_observe|repair_probe|new_formal_snapshot`（替代含糊的 `--force`；不传时按 action 推导：`repair` → `repair_probe`，其余 → `daily_observe`）。
- `--formalSnapshotAuditReason=<text>`：`--intent=new_formal_snapshot` 必填，否则报错 `formal_snapshot_audit_required`。
- `status` / `explain` 输出会附带 `triAxis`（执行/质量/推荐三轴）与 `nextRunPlan`（最多 3 条修复建议）。

Web API（同一存储）:

- `POST /api/operations/runs`（body 支持 `operationIntent`、`formalSnapshotAuditReason`，向后兼容 `force`）
- `GET /api/operations/runs/:runId`（返回的 `run` 含 `triAxis` / `nextRunPlan` / `resourceMatrix`）
- `GET /api/operations/pointers`
- `POST /api/operations/candidates/:candidateId/feedback`

Artifacts:

- Store: `.data/competitor-monitor/runs/{runId}/`
- HTML: `reports/competitor-monitor/{reportDate}/{runId}/index.html`
