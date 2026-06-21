# Hook integration



## `.cursor/hooks.json` pattern



Always wrap Track B harness hooks with **`run-hook.mjs`** for usage tracking and prompt audit:



```json

{

  "version": 1,

  "hooks": {

    "sessionStart": [{

      "command": "node --import ./harness/lib/load-harness-env.mjs ./harness/lib/run-hook.mjs sessionStart ./harness/hooks/session-start-context.mjs",

      "timeout": 30

    }],

    "stop": [{

      "command": "node --import ./harness/lib/load-harness-env.mjs ./harness/lib/run-hook.mjs stop ./harness/hooks/agent-stop.mjs",

      "timeout": 120,

      "loop_limit": 5

    }],

    "beforeSubmitPrompt": [{

      "command": "node --import ./harness/lib/load-harness-env.mjs ./harness/lib/run-hook.mjs beforeSubmitPrompt ./harness/hooks/prompt-session-end.mjs",

      "timeout": 120

    }],

    "afterAgentResponse": [{

      "command": "node --import ./harness/lib/load-harness-env.mjs ./harness/lib/run-hook.mjs afterAgentResponse ./harness/hooks/after-agent-response.mjs",

      "timeout": 30

    }],

    "postToolUse": [{

      "command": "node --import ./harness/lib/load-harness-env.mjs ./harness/lib/run-hook.mjs postToolUse ./harness/hooks/post-tool-runtime.mjs",

      "timeout": 15

    }],

    "postToolUseFailure": [{

      "command": "node --import ./harness/lib/load-harness-env.mjs ./harness/lib/run-hook.mjs postToolUseFailure ./harness/hooks/post-tool-failure-runtime.mjs",

      "timeout": 15

    }]

  }

}

```



For **superscope-services**, prefix paths with `tools/` (e.g. `./tools/harness/...`) and merge Track A hooks — see [dual-track-hooks.md](dual-track-hooks.md).



## sessionStart (hot-state-first)



Recommended injection order in `session-start-context.mjs` (reference):



1. **OpenSpec active changes** (`HARNESS_HOT_STATE=openspec`) **or** `extractIntentSection(AGENT_TASK_PROTOCOL.md)` (legacy)

2. Slim `HANDOFF.json` (no `git_digest_markdown`; cap `files_touched` / `next_suggested`)

3. Optional runtime tail (≤5 events, only if `HARNESS_SESSION_START_RUNTIME=1`)



**Not injected:** git digest, full protocol file, full `git status -sb`. Prompt Agent to run `git status -sb` when needed.



Cap total output at **`MAX_CTX = 14_000`** chars.



## stop hook



After handoff merge, optional `followup_message` from code-review or doc-sync gates — see [stop-followups.md](stop-followups.md).



## Optional hooks



| Hook | Script | Purpose |

|------|--------|---------|

| `beforeShellExecution` | `before-shell-safety.mjs` | Audit shell commands |

| `preToolUse` | `pre-tool-safety.mjs` | Shell tool gate |

| `afterFileEdit` | `after-file-sync-harness-skill.mjs` | Mirror docs/harness → skill |

| `afterFileEdit` | domain-specific sync scripts | OpenAPI / feature docs (Track A) |



Details: [hooks.md](../hooks.md).


