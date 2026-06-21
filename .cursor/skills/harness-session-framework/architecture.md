# Architecture Details



## Design Philosophy



The harness framework follows three principles:



1. **Deterministic Boundaries**: Session start/end are explicit events with structured outputs

2. **Minimal Overhead**: Hot state is git-tracked markdown/JSON; runtime is git-ignored

3. **Git-Native**: Long-term history lives in git; harness provides session-scoped context



## State tiers



```

┌─────────────────────────────────────┐

│  HOT: openspec/changes/ (default)   │

│  or AGENT_TASK_PROTOCOL intent      │

│  - Active tasks (checkboxes)        │

│  - Proposal why / blockers          │

└─────────────────────────────────────┘

           ↓ (on demand Read)

┌─────────────────────────────────────┐

│  WARM: docs/features/...            │

│  - Phase checklists, backlogs       │

│  - Not injected at sessionStart     │

└─────────────────────────────────────┘

           ↓ (on handoff / stop)

┌─────────────────────────────────────┐

│  COLD: HANDOFF.json                 │

│  - last_agent_turn, next_suggested  │

│  - git_digest on disk only          │

└─────────────────────────────────────┘

           ↓ (runtime, git-ignored)

┌─────────────────────────────────────┐

│  .data/harness-runtime.json        │

│  - tool success/failure events      │

└─────────────────────────────────────┘

```



## Dual-track hooks



```

Track A (hooks/)          Track B (harness/hooks/)

  afterFileEdit             sessionStart

  prompt-auto-commit        prompt-session-end

  agent-stop-auto-commit    agent-stop (+ followups)

                            postToolUse*

                            beforeShellExecution

```



See [references/dual-track-hooks.md](references/dual-track-hooks.md).



## State Transitions



### Normal Flow



```

User: "开始新功能 X" / openspec new change

  ↓

sessionStart hook

  - OpenSpec active changes OR harness:intent excerpt

  - Slim HANDOFF.json (omit git_digest on inject)

  - Optional runtime tail (HARNESS_SESSION_START_RUNTIME=1)

  - Agent runs git status -sb when needed (not injected)

  ↓

[Assistant provides briefing]

  ↓

[Tool operations...]

  ↓

postToolUse/postToolUseFailure hooks

  - Append to harness-runtime.json

  ↓

stop hook (each assistant turn ends)

  - merge HANDOFF.last_agent_turn

  - optional: followup_message (code review OR doc sync, one max)

  ↓

User: "完成了" (SESSION_END_PHRASES)

  ↓

beforeSubmitPrompt hook (session-end word detected)

  ↓

npm run harness:end (or auto-triggered)

  - Write HANDOFF.json

  - Legacy: update AGENT_TASK_PROTOCOL harness:auto

  - OpenSpec: progress already in tasks.md

  ↓

Git commit (user or Track A auto-commit)

  ↓

post-commit hook (when protocol sync enabled)

  - Append commit line to protocol

```



### Stop followup flow



```

stop hook: status=completed, loop_count=0

  ↓

HARNESS_STOP_CODE_REVIEW=1 && uncommitted source diff?

  yes → followup_message (progressive code review)

  no  ↓

HARNESS_STOP_DOC_SYNC=1 && domain source changed without docs?

  yes → followup_message (doc sync reminder)

  no  → {}

```



See [references/stop-followups.md](references/stop-followups.md).



### Frustration Flow (if HARNESS_AUTO_MODE_SWITCH=1)



```

[Repeated tool failures...]

  ↓

stop hook detects frustration pattern

  ↓

followup_message (cognitive mode switch)

  ↓

(no code review / doc sync followup this turn)

```



## Data Formats



### HANDOFF.json



```json

{

  "version": 1,

  "schema": "project-handoff",

  "handoff_tier": "fast",

  "updated_at_local": "2026-05-11 10:45",

  "files_touched": ["..."],

  "next_suggested": ["OpenSpec `my-change`: next task..."],

  "git_digest_markdown": "...",

  "last_agent_turn": {

    "timestamp": "...",

    "summary": "...",

    "source": "stop_hook"

  }

}

```



`git_digest_markdown` stored on disk; stripped from sessionStart injection.



### OpenSpec tasks.md (hot state)



```markdown

## Implementation



- [x] Add API route

- [ ] Update openapi-notes.md

- [ ] Mirror FE docs

```



### AGENT_TASK_PROTOCOL.md Anchors (legacy)



```markdown

<!-- harness:intent:start -->

## Current Feature

...

<!-- harness:intent:end -->



<!-- harness:auto:start -->

...

<!-- harness:auto:end -->

```



## Security Considerations



1. **HANDOFF.json may contain user messages** — review before sharing

2. **Never commit credentials** — use harness.local.env for secrets

3. **Runtime files are git-ignored** — prevents accidental leakage of tool outputs



## Performance



- All file operations are local (no network)

- sessionStart capped at 14_000 chars

- Debouncing prevents duplicate handoffs (`HARNESS_DEBOUNCE_MS` default: 45s)


