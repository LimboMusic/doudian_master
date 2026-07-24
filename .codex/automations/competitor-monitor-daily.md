# Codex / local automation — competitor-monitor-daily

> Gate D prerequisite: Gate A–C, Web/Skill, and `npm run test` / `test:competitor-monitor` must pass.
> Default is **disabled** (`COMPETITOR_MONITOR_SCHEDULE_ENABLED` unset). Do not enable until a 3-day live soak is stable.

## Schedule (Asia/Shanghai)

| Time | Behavior |
|------|----------|
| 10:00 | Preferred start / same-day resume |
| 10:00–17:00 | Allowed to start or resume |
| ≥17:00 | No new Steps; partial/missed; wait next day |

## Runner

```bash
# Dry-run (default)
node scripts/competitor-monitor-daily-schedule.mjs

# Enable once gates pass
COMPETITOR_MONITOR_SCHEDULE_ENABLED=1 node scripts/competitor-monitor-daily-schedule.mjs
```

Wire via Windows Task Scheduler or Codex automation pointing at the same script. Do not close the user's system Edge; Xiaofeng steps must degrade to partial when profile is busy.

## Scenario checklist (9.2)

| Scenario | Expected |
|----------|----------|
| Missed 10:00, recover before 17:00 | start/resume same-day Run |
| Recover after 17:00 | no new start; record missed/partial |
| Login / credential expired | preflight fails → partial, no fake growth |
| Device offline | Douyin step degraded → partial |
| System Edge busy | Xiaofeng unavailable → partial, no Edge kill |

## Soak (9.3–9.4)

- Run 3 consecutive real days; verify formal snapshots, Top 5 no padding, pointers, locks.
- If unstable: leave `COMPETITOR_MONITOR_SCHEDULE_ENABLED` unset and keep manual/Skill entry.
