# Quick start



## Install (new project)



Ask the Agent:



```text

为这个项目安装 harness-session-framework

setup harness framework

```



Or run:



```bash

node .cursor/skills/harness-session-framework/scripts/install.mjs /path/to/project

npm run setup:hooks   # core.hooksPath=.githooks

```



**Note:** `install.mjs` scaffolds **legacy protocol mode** by default. For OpenSpec hot state, see [new-project-setup.md](new-project-setup.md) § Upgrade and port from superscope-services `tools/harness/`.



## Essential repo-root files



| File | Purpose |

|------|---------|

| `harness/harness.env` | Team `HARNESS_*` defaults |

| `openspec/changes/` | Hot state (OpenSpec mode — reference default) |

| `AGENT_TASK_PROTOCOL.md` | Hot state (legacy protocol mode) |

| `HANDOFF.json` | Machine handoff (gitignored in reference) |

| `.data/` | Runtime + audit (gitignored) |



## Daily workflow



**Start:** New Composer session → sessionStart injects OpenSpec summary (or protocol intent) + slim HANDOFF. Run `git status -sb` when you need git context.



**During:** Hooks append to `.data/harness-runtime.json`. Update tasks via OpenSpec `tasks.md` or legacy `/protocol` / `<agent_protocol_intent>`.



**End:**



```bash

npm run harness:end          # fast (default)

npm run harness:end:full     # HARNESS_HANDOFF_FULL=1

```



Or session-end phrases: `完成`, `收尾`, `done` (Track B — not the same as commit triggers).



**Commit (Track A, if configured):** explicit phrases `提交`, `commit` — see [dual-track-hooks.md](dual-track-hooks.md).



**After commit:** post-commit hook appends protocol commit log (when protocol sync enabled).



## OpenSpec project checklist



1. `openspec/changes/<active>/tasks.md` — checkbox progress

2. `/opsx:apply <change>` or implement tasks manually

3. Warm docs under `docs/features/...` — Read on demand, not injected

4. `HANDOFF.json` — local summary only



## Agent briefing (manual start)



If hooks are disabled, Agent should Read in parallel:



1. `openspec/changes/<active>/tasks.md` **or** `AGENT_TASK_PROTOCOL.md` `harness:intent` only

2. `HANDOFF.json`

3. `git status -sb` + `git log -3 --oneline`



Keep briefing ≤12 lines unless user asks for detail.


