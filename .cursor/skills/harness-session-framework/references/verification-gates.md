# Verification gates



Enable with `HARNESS_REQUIRE_VERIFY=1`:



1. Set `HARNESS_VERIFY_CMD` (e.g. `npm run build`)

2. Command must produce `.data/harness-verify.json` with workspace signature

3. `beforeSubmitPrompt` / `harness:end` may return `{continue: false}` if verify missing or stale



Related:



| Variable | Purpose |

|----------|---------|

| `HARNESS_AFTER_EDIT_VERIFY` | Run verify after file edits |

| `HARNESS_VERIFY_MAX_AGE_MS` | Staleness window (default 10 min) |

| `HARNESS_VERIFY_PATHSPECS` | Paths in workspace signature |



**Separate from stop followups:** post-turn code review (`HARNESS_STOP_CODE_REVIEW`) runs after Agent completes a turn without blocking handoff — see [stop-followups.md](stop-followups.md).



See [env-config.md](../env-config.md).


