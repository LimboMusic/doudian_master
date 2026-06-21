# New project setup workflow



When asked to install harness:



## 1. Gather project info



- Package manager (`npm` / `pnpm` / `yarn`)

- Existing `.cursor/hooks.json` (merge, do not overwrite domain hooks)

- `.gitignore` needs `.data/`

- Hot state mode: OpenSpec (recommended) vs legacy protocol



## 2. Copy scaffold



```bash

node .cursor/skills/harness-session-framework/scripts/install.mjs .

```



Copies live `harness/` from repo (or template) + creates hooks + initial state files.



**Install template = legacy protocol mode.** For OpenSpec, port additional files from superscope-services (see § Upgrade).



## 3. Cursor hooks



Merge `sessionStart`, `stop`, `beforeSubmitPrompt`, `afterAgentResponse`, `postToolUse`, `postToolUseFailure` via **`run-hook.mjs`**.



If the repo has domain doc sync / auto-commit, add **Track A** hooks without removing Track B — see [dual-track-hooks.md](dual-track-hooks.md).



## 4. Package scripts



```json

{

  "scripts": {

    "harness:end": "node harness/cli/end-session.mjs",

    "harness:end:full": "HARNESS_HANDOFF_FULL=1 node harness/cli/end-session.mjs",

    "post-commit:run": "node harness/git/run-post-commit.mjs",

    "setup:hooks": "git config core.hooksPath .githooks",

    "sync:harness-skill": "node harness/lib/sync-cursor-harness-skill.mjs"

  }

}

```



## 5. Initial state (choose one)



### OpenSpec (reference default)



```bash

openspec new change my-feature

# Edit openspec/changes/my-feature/proposal.md + tasks.md

```



Set `HARNESS_HOT_STATE=openspec` in `harness/harness.env`.



### Legacy protocol template



Ensure markers match `agent-protocol-md.mjs`:



- `harness:intent:start/end`

- `harness:commit-log:start/end`

- `harness:auto:start/end` (not legacy `last-handoff`)



Keep initial intent **≤30 lines**. Set `HARNESS_HOT_STATE=protocol` if not using OpenSpec.



## 6. Upgrade existing harness



Port from superscope-services `tools/harness/`:



| File | Change |

|------|--------|

| `lib/openspec-session-context.mjs` | **New** — OpenSpec hot state builder |

| `lib/session-phrases.mjs` | **New** — separate commit vs session-end phrases |

| `lib/code-review-gate.mjs` | **New** — progressive disclosure stop followup |

| `lib/doc-sync-gate.mjs` | **Optional** — domain-specific doc reminder |

| `hooks/session-start-context.mjs` | OpenSpec-first; no git digest; `MAX_CTX=14_000`; runtime optional |

| `hooks/agent-stop.mjs` | Chain code-review then doc-sync followups |

| `lib/session-end-core.mjs` | OpenSpec-aware `next_suggested` |

| `harness.env` | `HARNESS_HOT_STATE=openspec`; skip protocol sync defaults |



See [token-budget.md](token-budget.md), [hot-state-openspec.md](hot-state-openspec.md), [stop-followups.md](stop-followups.md).



**doudian_master status:** live `harness/` not yet upgraded — skill prose reflects target state; `_synced/` reflects current doudian code.



## 7. Report to user



- Harness path (`harness/` or `tools/harness/`)

- Hot state mode (OpenSpec vs protocol)

- `npm run setup:hooks`

- `npm run harness:end` smoke test

- Customize `harness/harness.env`

- Optional: `HARNESS_STOP_CODE_REVIEW=1` in `harness.local.env`


