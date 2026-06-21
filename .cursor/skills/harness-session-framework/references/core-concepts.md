# Core concepts



## Hot / warm / cold state



| Tier | Location | Git | sessionStart |

|------|----------|-----|--------------|

| **Hot** | `openspec/changes/<name>/` (default) or `AGENT_TASK_PROTOCOL.md` `harness:intent` (legacy) | yes | injected summary |

| **Warm** | `docs/features/.../` checklists, backlogs, session-changelog | yes | link only — Read on demand |

| **Cold** | `HANDOFF.json`, `harness:auto`, `.data/harness-runtime.json` | HANDOFF + `.data/` gitignored | slim summary |



**Do not** put long task tables in sessionStart injection (14k char cap). Progress = OpenSpec `tasks.md` checkboxes or slim protocol intent.



See [hot-state-openspec.md](hot-state-openspec.md) and [token-budget.md](token-budget.md).



## Dual-track handoff



| Track | File | Purpose |

|-------|------|---------|

| **Hot state** | OpenSpec changes **or** protocol intent | Goals, active tasks, blockers |

| **Field** | `.data/harness-runtime.json` | Tool success/failure trail (git-ignored) |

| **Machine summary** | `HANDOFF.json` | Structured handoff, `next_suggested`, optional domain blocks |



## Session lifecycle



```

sessionStart (OpenSpec or protocol excerpt + slim HANDOFF)

  → [tool ops] → postToolUse / postToolUseFailure

  → afterAgentResponse (optional protocol intent sync — legacy mode only)

  → stop (HANDOFF.last_agent_turn + optional followup_message)

  → beforeSubmitPrompt (收尾词 / legacy 更新协议)

  → harness:end (full handoff)

```



**Stop vs full handoff:** `stop` merges `last_agent_turn` only. Full handoff + `next_suggested` on session-end phrases or `npm run harness:end`.



**Stop followups:** optional code review or doc-sync `followup_message` — at most one per turn. See [stop-followups.md](stop-followups.md).



## Hot state modes



| Mode | Env | Update method |

|------|-----|---------------|

| **OpenSpec** (reference default) | `HARNESS_HOT_STATE=openspec` | Edit `openspec/changes/<name>/tasks.md`; apply via `/opsx:apply` |

| **Protocol** (legacy) | `HARNESS_HOT_STATE=protocol` | User `/protocol` commands or `<agent_protocol_intent>` block |



doudian_master live harness is still on **protocol mode** until upgraded.



## Protocol anchors (legacy only)



When `HARNESS_HOT_STATE=protocol`, `AGENT_TASK_PROTOCOL.md` uses HTML comment markers (`agent-protocol-md.mjs`):



| Marker | Purpose |

|--------|---------|

| `harness:intent:start/end` | Hot state — **only this block** goes to sessionStart |

| `harness:commit-log:start/end` | Auto commit one-liners |

| `harness:commit-detail:start/end` | Optional `git show --stat` blocks |

| `harness:auto:start/end` | Last `harness:end` summary |



Long phase tables belong in **`docs/`**, not inside intent. See [intent-updates.md](intent-updates.md).



## Dual-track hooks



Session harness (Track B) vs domain auto-commit (Track A) — see [dual-track-hooks.md](dual-track-hooks.md).


