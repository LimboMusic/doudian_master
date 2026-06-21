# Environment Configuration Reference



## Configuration Hierarchy



```

1. Operating system / Cursor global env (highest priority)

2. Process.env already set

3. harness/harness.local.env (personal overrides)

4. harness/harness.env (team defaults)

5. Hardcoded defaults in scripts (lowest priority)

```



## Hot state



| Variable | Default (reference) | Description |

|------------|---------|-------------|

| `HARNESS_HOT_STATE` | `openspec` | `openspec` = `openspec/changes/` hot state; `protocol` = legacy `AGENT_TASK_PROTOCOL.md` |



## Protocol synchronization (legacy)



Reference superscope defaults **disable** protocol sync when using OpenSpec:



| Variable | Default (reference) | Description |

|------------|---------|-------------|

| `HARNESS_SKIP_PROTOCOL_SYNC` | `1` | Disable all protocol file updates on handoff |

| `HARNESS_SKIP_PROTOCOL_INTENT_SYNC` | `1` | Disable `<agent_protocol_intent>` parsing |

| `HARNESS_SKIP_PROTOCOL_USER_INTENT` | `1` | Disable user command parsing (`/protocol`) |

| `HARNESS_SKIP_COMMIT_PROTOCOL_LOG` | `1` | Disable commit line appending |

| `HARNESS_SKIP_COMMIT_PROTOCOL_DETAIL` | `1` | Disable commit detail (git show) appending |

| `HARNESS_COMMIT_PROTOCOL_PATCH` | `0` | Include full unified diff in commit detail |



doudian_master live `harness.env` may still use `HARNESS_SKIP_PROTOCOL_SYNC=0` until upgraded.



## Handoff tier



| Variable | Default (reference) | Description |

|------------|---------|-------------|

| `HARNESS_HANDOFF_FULL` | `0` | Default to full handoff (with git digest analysis) |

| `HARNESS_SKIP_HANDOFF_COMMIT` | `1` | Do not git-commit HANDOFF on handoff/stop |



## sessionStart injection



| Variable | Default (reference) | Description |

|------------|---------|-------------|

| `HARNESS_SESSION_START_RUNTIME` | `0` | Inject `.data/harness-runtime.json` excerpt at sessionStart |

| `HARNESS_SESSION_INCLUDE_FE` | `0` | Legacy: sibling frontend git digest (removed from sessionStart in reference) |



## Stop followups



| Variable | Default (reference) | Description |

|------------|---------|-------------|

| `HARNESS_STOP_CODE_REVIEW` | `0` in harness.env; `1` common in harness.local.env | Code review followup after completed turn |

| `HARNESS_CODE_REVIEW_MAX_FILES` | `40` | Max changed paths listed in review followup |

| `HARNESS_STOP_DOC_SYNC` | `0` in harness.env; `1` in superscope team env | Doc sync followup (domain-specific gate) |

| `HARNESS_DOC_SYNC_MAX_FILES` | `25` | Max source paths listed in doc sync followup |



See [references/stop-followups.md](references/stop-followups.md).



## Todo list



| Variable | Default | Description |

|------------|---------|-------------|

| `HARNESS_SKIP_TODOLIST_AUTO_ADD` | `0` | Disable auto-inserting todo items from intent |



## Verification gates



| Variable | Default | Description |

|------------|---------|-------------|

| `HARNESS_REQUIRE_VERIFY` | `0` | Require verification before handoff |

| `HARNESS_AFTER_EDIT_VERIFY` | `0` | Auto-verify after each file edit |

| `HARNESS_VERIFY_CMD` | - | Command to run for verification (e.g., `npm run build`) |

| `HARNESS_VERIFY_PATHSPECS` | `src package.json tsconfig.json` | Files/directories in workspace signature |

| `HARNESS_VERIFY_MAX_AGE_MS` | 600000 (10min) | Maximum age for valid verification |



## Hook usage tracking



| Variable | Default (reference) | Description |

|------------|---------|-------------|

| `HARNESS_HOOK_USAGE_TRACK` | `1` | Enable hook usage tracking |

| `HARNESS_HOOK_USAGE_MD` | `0` | Generate Markdown report |

| `HARNESS_HOOK_USAGE_MD_PATH` | `docs/generated/hook-usage-report.md` | Path for Markdown report |



## Prompt audit



| Variable | Default (reference) | Description |

|------------|---------|-------------|

| `HARNESS_PROMPT_AUDIT_TRACK` | `0` | Write `.data/prompt-audit/` run snapshots |

| `HARNESS_PROMPT_AUDIT_MD` | `0` | Regenerate prompt audit index markdown |

| `HARNESS_PROMPT_AUDIT_MD_PATH` | `docs/generated/prompt-audit-index.md` | Index output path |



Enable locally: `HARNESS_PROMPT_AUDIT_TRACK=1` + `HARNESS_PROMPT_AUDIT_MD=1` in `harness.local.env`.



## Cursor skill mirror



| Variable | Default | Description |

|------------|---------|-------------|

| `HARNESS_SKIP_CURSOR_SKILL_SYNC` | `0` | Disable mirroring `docs/` + `harness/` into skill `_synced/` |



## Cognitive mode switching



| Variable | Default | Description |

|------------|---------|-------------|

| `HARNESS_AUTO_MODE_SWITCH` | `0` | Enable automatic mode switching on frustration |

| `HARNESS_FRUSTRATION_WINDOW_MS` | 1200000 (20min) | Time window for failure counting |

| `HARNESS_FRUSTRATION_MIN_HITS` | `2` | Failures needed to trigger frustration |

| `HARNESS_FRUSTRATION_MAX_FOLLOWUPS` | `1` | Maximum followup messages per session |



## Debouncing



| Variable | Default | Description |

|------------|---------|-------------|

| `HARNESS_DEBOUNCE_SHORT_MS` | 8000 | Short debounce for quick events |

| `HARNESS_DEBOUNCE_MS` | 45000 | Standard debounce for end-session |

| `HARNESS_AGENT_STOP_DEBOUNCE_MS` | 12000 | Stop hook fingerprint dedup window |



## Git commit-msg gate



| Variable | Default | Description |

|------------|---------|-------------|

| `HARNESS_STOP_HOOK_COMMIT_MAX_CHURN` | 120 | Allow stop-hook commit if churn exceeds threshold |

| `HARNESS_ALLOW_STOP_HOOK_COMMIT` | unset | Set `1` to disable gate for that commit |



## CLI / debugging



| Variable | Default | Description |

|------------|---------|-------------|

| `HARNESS_ROOT` | (auto-detect) | Force repository root |

| `HARNESS_CONVERSATION_ID` | - | Override conversation ID |

| `HARNESS_GENERATION_ID` | - | Override generation ID |

| `HARNESS_FORCE_END` | `0` | Force end session without checks |

| `HARNESS_FORCE_STOP` | `0` | Force stop without debounce |

| `HARNESS_DEBUG_ENV` | `0` | Print environment loading debug info |



## Sample harness.env (reference / OpenSpec slim-down)



```bash

# Hot state

HARNESS_HOT_STATE=openspec



# Protocol sync off (OpenSpec mode)

HARNESS_SKIP_PROTOCOL_SYNC=1

HARNESS_SKIP_PROTOCOL_INTENT_SYNC=1

HARNESS_SKIP_PROTOCOL_USER_INTENT=1

HARNESS_SKIP_COMMIT_PROTOCOL_LOG=1

HARNESS_SKIP_COMMIT_PROTOCOL_DETAIL=1



# Handoff

HARNESS_SKIP_HANDOFF_COMMIT=1

HARNESS_HANDOFF_FULL=0



# sessionStart

HARNESS_SESSION_START_RUNTIME=0

HARNESS_SESSION_INCLUDE_FE=0



# Tracking / audit (off by default)

HARNESS_HOOK_USAGE_MD=0

HARNESS_PROMPT_AUDIT_TRACK=0

HARNESS_PROMPT_AUDIT_MD=0



# Stop followups (enable in harness.local.env)

# HARNESS_STOP_CODE_REVIEW=1

# HARNESS_STOP_DOC_SYNC=1

```



## Sample harness.local.env



```bash

# Personal overrides (git-ignored)



HARNESS_STOP_CODE_REVIEW=1

HARNESS_PROMPT_AUDIT_TRACK=1

HARNESS_PROMPT_AUDIT_MD=1



# Stricter verification locally

# HARNESS_REQUIRE_VERIFY=1

# HARNESS_VERIFY_CMD=npm run build

```


