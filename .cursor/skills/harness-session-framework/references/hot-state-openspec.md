# OpenSpec hot state (default)

> Reference implementation: **superscope-services** `tools/harness/` with `HARNESS_HOT_STATE=openspec`.

## Mode switch

| `HARNESS_HOT_STATE` | Hot state source | When to use |
|---------------------|------------------|-------------|
| **`openspec`** (default in reference) | `openspec/changes/<name>/` | Active feature work tracked via OpenSpec changes |
| **`protocol`** (legacy) | `AGENT_TASK_PROTOCOL.md` → `harness:intent` | Projects without OpenSpec; doudian_master until upgraded |

Set in `harness/harness.env` or `tools/harness/harness.env`.

## Change layout

```
openspec/
├── config.yaml              # repo boundaries, task rules
├── changes/
│   └── <change-name>/
│       ├── .openspec.yaml   # marks active change
│       ├── proposal.md      # why / scope
│       ├── design.md        # optional
│       └── tasks.md         # checkbox progress (hot state)
└── specs/                   # canonical specs (post-archive)
```

## sessionStart injection

When `HARNESS_HOT_STATE=openspec`, `session-start-context.mjs` calls `buildOpenSpecHotStateMarkdown()` (`openspec-session-context.mjs`):

1. List active changes (directories under `openspec/changes/` with `.openspec.yaml`, excluding `archive/`)
2. For each change inject:
   - **tasks:** `done/total` checkbox counts
   - **why:** excerpt from `proposal.md` (## 为什么 section)
   - **Next tasks:** up to 6 pending `- [ ]` lines from `tasks.md`
3. Link to full artifacts on disk (`proposal.md`, `design.md`, `tasks.md`)

**Do not** inject long task tables, test matrices, or copy-paste prompts — those belong in **warm** docs under `docs/features/...` (Read on demand).

## Warm / cold tiers (reference)

| Tier | Location | Git | sessionStart |
|------|----------|-----|--------------|
| **Hot** | `openspec/changes/<name>/tasks.md` | yes | injected (summary) |
| **Warm** | `docs/features/.../implementation-phase-checklist.md`, backlog, session-changelog | yes | link only |
| **Cold** | `HANDOFF.json`, `harness:auto` | HANDOFF gitignored | slim summary |

Hard cap: `MAX_CTX = 14_000` chars in `session-start-context.mjs`.

## Handoff integration

When OpenSpec mode is active, `session-end-core.mjs`:

- Builds `next_suggested` from pending OpenSpec tasks (`buildNextSuggestedFromOpenSpec`)
- Does **not** commit or require `AGENT_TASK_PROTOCOL.md` in handoff candidates

Task progress lives in **`tasks.md` checkboxes** — not in protocol intent blocks.

## Apply workflow

```text
/opsx:apply <change>
openspec instructions apply --change <name>
openspec list
```

Agent should Read `openspec/changes/<name>/proposal.md` + `tasks.md` for full context after sessionStart summary.

## Upgrading from protocol mode

Port these files from superscope-services `tools/harness/`:

| File | Purpose |
|------|---------|
| `lib/openspec-session-context.mjs` | OpenSpec listing + markdown builder |
| `hooks/session-start-context.mjs` | OpenSpec-first injection order |
| `lib/session-end-core.mjs` | OpenSpec-aware `next_suggested` + handoff |

Set `HARNESS_HOT_STATE=openspec` and disable protocol sync (`HARNESS_SKIP_PROTOCOL_*=1`) when fully migrated.

See [new-project-setup.md](new-project-setup.md) § Upgrade.
