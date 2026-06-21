# Stop followups (code review + doc sync)

> Reference: superscope-services `tools/harness/hooks/agent-stop.mjs`.

After each Agent turn ends (`status=completed`, `loop_count=0`), the **stop** hook may emit a `followup_message` to trigger one extra read-only turn in the **same conversation**.

## Decision chain

```
stop hook invoked
  → terminal status check (completed | error | aborted)
  → debounce fingerprint (HARNESS_AGENT_STOP_DEBOUNCE_MS)
  → runAgentStopHandoff (merge HANDOFF.last_agent_turn)
  → if completed && loop_count=0:
       1. HARNESS_STOP_CODE_REVIEW=1 → maybeBuildCodeReviewFollowup
       2. else HARNESS_STOP_DOC_SYNC=1 → maybeBuildDocSyncFollowup
  → emit at most ONE followup per turn (review takes priority)
```

## Code review gate

| Item | Detail |
|------|--------|
| Env | `HARNESS_STOP_CODE_REVIEW=1` |
| Implementation | `lib/code-review-gate.mjs` |
| Skill | `.cursor/skills/code-review/SKILL.md` |
| Standards | Progressive disclosure via `docs/code-standards/` (README → manifest → core/topics/domains) |
| Trigger condition | Uncommitted source changes under `apps/`, `packages/`, `hooks/`, `tools/`, `scripts/` (not pure `docs/`) |
| Dedup | `.data/harness-code-review-pending.json` (HEAD + file-set fingerprint) |
| Max paths | `HARNESS_CODE_REVIEW_MAX_FILES` (default 40) |

Followup instructs Agent to Read standards tiers in order, then `git diff`, output **Critical / Suggestion / Nit** — **no writes or commits**.

## Doc sync gate (domain-specific)

| Item | Detail |
|------|--------|
| Env | `HARNESS_STOP_DOC_SYNC=1` |
| Implementation | `lib/doc-sync-gate.mjs` |
| Reference domain | superscope Content Brief (`packages/common/.../content_brief/`, etc.) |
| Trigger condition | Source changed under `SOURCE_PREFIXES` but **no** edits under `docs/features/ai-content-brief/` or `openspec/` |
| Agent rule | `.cursor/rules/docs-sync-after-code.mdc` (globs on Content Brief paths) |
| Dedup | `.data/harness-doc-sync-pending.json` |
| Max paths | `HARNESS_DOC_SYNC_MAX_FILES` (default 25) |

**Other projects:** copy the gate pattern and replace `SOURCE_PREFIXES` / `DOC_PREFIXES` / checklist with your domain paths. This is **optional** — not required for a minimal harness install.

**vs Track A:** Weekly Report / Airflow hooks can **regenerate** markdown on `afterFileEdit`. Content Brief L1/openapi docs are **reminder-only** via stop followup — Agent updates docs manually.

## Configuration tips

```bash
# tools/harness/harness.local.env (superscope reference defaults)
HARNESS_STOP_CODE_REVIEW=1
HARNESS_STOP_DOC_SYNC=1
```

If followup rounds are truncated, increase `.cursor/hooks.json` → `stop` → `loop_limit` (e.g. 5).

## Disabling

```bash
HARNESS_STOP_CODE_REVIEW=0
HARNESS_STOP_DOC_SYNC=0
```

Legacy doudian harness uses optional `HARNESS_STOP_CODE_REVIEW` with older pathspec-based followup — upgrade to `code-review-gate.mjs` when porting from superscope.

See also [verification-gates.md](verification-gates.md) for pre-handoff verify (separate from stop followups).
