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

Web API (same store):

- `POST /api/operations/runs`
- `GET /api/operations/runs/:runId`
- `GET /api/operations/pointers`
- `POST /api/operations/candidates/:candidateId/feedback`

Artifacts:

- Store: `.data/competitor-monitor/runs/{runId}/`
- HTML: `reports/competitor-monitor/{reportDate}/{runId}/index.html`
