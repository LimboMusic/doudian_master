# Token budget and sessionStart injection



> Patterns validated on **superscope-services** (`tools/harness/`). Apply the same ideas to **`harness/`** at repo root.



## Problem



`sessionStart` injects `additional_context` every new Composer session. Typical waste:



| Source | Issue |

|--------|--------|

| Full `AGENT_TASK_PROTOCOL.md` | 10k–20k+ chars; duplicates disk |

| Long OpenSpec `tasks.md` bodies | Should be summarized, not pasted wholesale |

| `HANDOFF.json` + live git digest | `git_digest_markdown` duplicated |

| `git status -sb` per file | Hundreds of paths → thousands of tokens |

| Injection **order** putting git before hot state | 14k cap truncates the part agents need most |



## Target layout (reference implementation)



**OpenSpec mode (`HARNESS_HOT_STATE=openspec`):**



```

1. OpenSpec active changes summary   (tasks counts + pending lines + proposal why)

2. slim HANDOFF.json                 (strip git_digest_markdown; cap files_touched)

3. optional runtime tail             (only if HARNESS_SESSION_START_RUNTIME=1)

```



**Legacy protocol mode (`HARNESS_HOT_STATE=protocol`):**



```

1. harness:intent excerpt only       (~2–4k chars)

2. slim HANDOFF.json

3. optional runtime tail

```



**Not injected (reference):** compact git digest, full `git status -sb`. Agent runs `git status -sb` when needed.



Hard cap: `MAX_CTX = 14_000` chars in `session-start-context.mjs`.



## OpenSpec zone



Keep **only hot state** in sessionStart — checkbox counts and next pending tasks from `tasks.md`. Move to warm docs:



- BE-P0–P9 task tables

- Test matrices, bash gates

- Cross-repo checkpoint tables

- Copy-paste "next session prompt" blocks



See [hot-state-openspec.md](hot-state-openspec.md).



## Intent zone (`harness:intent`, legacy)



Keep **only hot state** between `<!-- harness:intent:start/end -->`:



- Current feature summary (one table)

- Phase checklist (compact)

- Next 3 sprint items

- Blockers / risks (≤8 rows)

- Link to long-form doc on disk



Use `extractIntentSection()` — **never** inject the full protocol file.



## HANDOFF slimming (on inject)



```javascript

// git_digest_markdown omitted from injection

handoff.files_touched = handoff.files_touched.slice(-8);

handoff.next_suggested = handoff.next_suggested.slice(0, 3);

```



Disk `HANDOFF.json` may still store digest for humans; omit it from prompt injection.



## Runtime tail



Default **off** (`HARNESS_SESSION_START_RUNTIME=0`). When enabled, inject ≤5 `recent_events` from `.data/harness-runtime.json`.



## Environment variables



| Variable | Default (reference) | Purpose |

|----------|---------------------|---------|

| `HARNESS_HOT_STATE` | `openspec` | Hot state source |

| `HARNESS_SESSION_START_RUNTIME` | `0` | Inject runtime excerpt at sessionStart |

| `HARNESS_SESSION_INCLUDE_FE` | `0` | Legacy: sibling frontend git digest (removed from sessionStart in reference) |

| `HARNESS_PROMPT_AUDIT_TRACK` | `0` | Write `.data/prompt-audit/` snapshots |

| `HARNESS_PROMPT_AUDIT_MD` | `0` | Regenerate prompt audit index markdown |



## Verification



```bash

# OpenSpec mode — check injected context size

echo '{}' | node tools/harness/hooks/session-start-context.mjs | node -e "

let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{

  const ctx=JSON.parse(d).additional_context;

  console.log('ctx chars', ctx.length, 'truncated', ctx.includes('truncated'));

});

"



# Legacy protocol mode — intent size

node -e "

const {extractIntentSection}=await import('./harness/lib/agent-protocol-md.mjs');

const fs=await import('node:fs');

const t=fs.readFileSync('AGENT_TASK_PROTOCOL.md','utf8');

console.log('intent chars', extractIntentSection(t).length);

"

```



Expected after tuning: hot state ~2–6k chars, total ctx ~4–10k, no truncation.


