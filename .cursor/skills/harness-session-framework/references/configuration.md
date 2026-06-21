# Configuration



## File tree (default layout)



```

harness/                       # or tools/harness/ in superscope-services

├── harness.env

├── harness.local.env          # gitignored overrides

├── README.md

├── cli/end-session.mjs

├── git/                       # post-commit, commit-msg gate

├── hooks/

│   ├── session-start-context.mjs

│   ├── agent-stop.mjs

│   ├── prompt-session-end.mjs

│   ├── after-agent-response.mjs

│   ├── post-tool-runtime.mjs

│   └── post-tool-failure-runtime.mjs

├── lib/

│   ├── load-harness-env.mjs

│   ├── run-hook.mjs           # wrapper: stats + prompt audit

│   ├── openspec-session-context.mjs   # reference (OpenSpec mode)

│   ├── session-phrases.mjs            # reference (dual-track phrases)

│   ├── code-review-gate.mjs           # reference (stop followup)

│   ├── doc-sync-gate.mjs              # optional domain followup

│   ├── agent-protocol-md.mjs

│   ├── repo-layout.mjs

│   ├── protocol-sync.mjs

│   ├── runtime-state.mjs

│   ├── prompt-audit-tracker.mjs

│   └── sync-cursor-harness-skill.mjs

└── skills/

    ├── start.md

    ├── handoff.md

    └── commit.md

```



## Key variables (summary)



Full list: [env-config.md](../env-config.md).



| Variable | Default (reference) | Purpose |

|----------|---------------------|---------|

| `HARNESS_HOT_STATE` | `openspec` | Hot state: `openspec` or `protocol` |

| `HARNESS_SKIP_PROTOCOL_SYNC` | `1` | Disable protocol updates |

| `HARNESS_SKIP_HANDOFF_COMMIT` | `1` | Do not git-commit HANDOFF on handoff |

| `HARNESS_SESSION_START_RUNTIME` | `0` | Inject runtime at sessionStart |

| `HARNESS_STOP_CODE_REVIEW` | `1` (local override common) | Stop → code review followup |

| `HARNESS_STOP_DOC_SYNC` | `1` (domain-specific) | Stop → doc sync followup |

| `HARNESS_HANDOFF_FULL` | `0` | Full handoff tier |

| `HARNESS_REQUIRE_VERIFY` | `0` | Block handoff without verify evidence |

| `HARNESS_SKIP_CURSOR_SKILL_SYNC` | `0` | Disable docs/harness → skill `_synced/` |

| `HARNESS_PROMPT_AUDIT_TRACK` | `0` | Write `.data/prompt-audit/` |



## Monorepo / dual hooks rail



See [dual-track-hooks.md](dual-track-hooks.md).



| Location | Example |

|----------|---------|

| `harness/hooks/` or `tools/harness/hooks/` | Session, runtime, shell safety (Track B) |

| Repo-root `hooks/` | Domain doc generation, auto-commit (Track A) |



Register both in `.cursor/hooks.json` — do not merge paths.


