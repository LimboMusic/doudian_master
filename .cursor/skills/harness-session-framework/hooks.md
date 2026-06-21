# Hook Reference



## Hook Inventory



| Hook | Trigger | Script | Key Behavior |

|------|---------|--------|--------------|

| `sessionStart` | New Composer/Agent session | `session-start-context.mjs` | Inject OpenSpec summary **or** legacy `harness:intent` → slim HANDOFF → optional runtime |

| `stop` | Assistant stops (error/complete) | `agent-stop.mjs` | Merge `HANDOFF.last_agent_turn`; optional `followup_message` (code review / doc sync) |

| `beforeSubmitPrompt` | User sends message | `prompt-session-end.mjs` | Detect session-end words; legacy protocol update words |

| `afterAgentResponse` | Assistant reply | `after-agent-response.mjs` | Optional `<agent_protocol_intent>` sync (legacy, usually disabled) |

| `postToolUse` | Tool succeeds | `post-tool-runtime.mjs` | Append success event to runtime |

| `postToolUseFailure` | Tool fails | `post-tool-failure-runtime.mjs` | Append failure event; increment counter |

| Git `commit-msg` | `git commit` | `.githooks/commit-msg` → `harness/git/check-commit-msg-stop-hook.mjs` | Optional: block trivial stop-hook handoff-only commits |



Track A hooks (repo-root `hooks/`) are separate — see [references/dual-track-hooks.md](references/dual-track-hooks.md).



## Detailed Hook Behaviors



### sessionStart



**Trigger:** New Cursor Agent session begins



**Injection order** (superscope-services reference; port to `harness/hooks/session-start-context.mjs`):



1. Load harness env; resolve repo root

2. **OpenSpec active changes** (`HARNESS_HOT_STATE=openspec`) via `buildOpenSpecHotStateMarkdown()` **or** legacy `extractIntentSection(AGENT_TASK_PROTOCOL.md)`

3. **Slim `HANDOFF.json`** — omit `git_digest_markdown`; cap `files_touched` (8) and `next_suggested` (3)

4. **Optional runtime excerpt** — ≤5 `recent_events` only if `HARNESS_SESSION_START_RUNTIME=1`



**Caps:** `MAX_CTX = 14_000` chars total.



**Do not inject:** git digest, full protocol, full `git status -sb`. Prompt Agent to run `git status -sb` when needed.



See [references/token-budget.md](references/token-budget.md) and [references/hot-state-openspec.md](references/hot-state-openspec.md).



### stop



**Trigger:** Assistant turn ends (`completed`, `error`, or `aborted`).



**Script:** `harness/hooks/agent-stop.mjs` → `runAgentStopHandoff` in `harness/lib/session-end-core.mjs`.



**Actions (order matters):**

1. Load environment (`load-harness-env`).

2. **Cognitive mode:** If `HARNESS_AUTO_MODE_SWITCH=1` yields a `followup_message`, emit it and **return** (no handoff write this turn).

3. **Debounce:** Fingerprint dedup within `HARNESS_AGENT_STOP_DEBOUNCE_MS` (default 12s).

4. **Handoff merge:** `mergeHandoffLastAgentTurn` — writes `HANDOFF.last_agent_turn`.

5. Record fingerprint for debounce.

6. **Optional followups** (completed, loop_count=0):

   - `HARNESS_STOP_CODE_REVIEW=1` → progressive code review followup

   - else `HARNESS_STOP_DOC_SYNC=1` → domain doc sync followup

   - **At most one** followup per turn



See [references/stop-followups.md](references/stop-followups.md).



**Output:** Updated `HANDOFF.json`; optional `followup_message`.



### Git `commit-msg` hook (repository, not Cursor)



**Purpose:** Reduce git history noise from legacy stop-hook auto-commits.



**Behavior:** Rejects trivial handoff-only commits when churn ≤ `HARNESS_STOP_HOOK_COMMIT_MAX_CHURN` (default 120).



**Bypass:** `HARNESS_ALLOW_STOP_HOOK_COMMIT=1`. Requires `npm run setup:hooks`.



Reference default: `HARNESS_SKIP_HANDOFF_COMMIT=1` — no handoff git commits.



### beforeSubmitPrompt



**Trigger:** User submits a message



**Actions:**

1. Debounce check

2. Detect **session-end** words (`SESSION_END_PHRASES`): `完成`, `收尾`, `done`, etc.

3. Detect **legacy protocol** words: `更新协议`, `/protocol` (when `HARNESS_SKIP_PROTOCOL_USER_INTENT=0`)

4. Session-end → run handoff / `harness:end`

5. Protocol word → update `AGENT_TASK_PROTOCOL.md` intent (legacy mode)



**Note:** Explicit **commit** phrases (`提交`, `commit`) are handled by Track A `prompt-auto-commit.mjs`, not this hook.



**Blocking:** If `HARNESS_REQUIRE_VERIFY=1` and no valid verification → `{continue: false}`.



### postToolUse / postToolUseFailure



Append events to `.data/harness-runtime.json` for debugging and optional sessionStart excerpt.



## Utility Hooks



| Hook | Script | Purpose |

|------|--------|---------|

| `beforeShellExecution` | `before-shell-safety.mjs` | Shell audit |

| `afterFileEdit` | `after-file-sync-harness-skill.mjs` | Mirror to skill `_synced/` |

| `afterFileEdit` | domain sync scripts | Track A doc regen |



## Hook Configuration



### Loop Limits



```json

{

  "hooks": {

    "stop": {

      "command": "...",

      "loop_limit": 5

    }

  }

}

```



Increase if code-review followup rounds are truncated.



### Debouncing



| Variable | Default | Purpose |

|----------|---------|---------|

| `HARNESS_DEBOUNCE_SHORT_MS` | 8000 | Quick successive events |

| `HARNESS_DEBOUNCE_MS` | 45000 | End-session detection |

| `HARNESS_AGENT_STOP_DEBOUNCE_MS` | 12000 | Stop hook fingerprint dedup |



## Hook Wrapper



```json

{

  "command": "node harness/lib/run-hook.mjs sessionStart harness/hooks/session-start-context.mjs"

}

```



The wrapper times execution, records usage to `.data/hook-usage.json`, optional Markdown report.


