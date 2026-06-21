---
name: harness-session-framework
description: >
  Dual-track Cursor Agent session harness: OpenSpec or legacy protocol hot state,
  intent-first sessionStart injection, HANDOFF.json, dual-rail hooks (domain auto-commit
  vs Session), stop followup gates (code review + optional doc sync), run-hook wrapper,
  and optional docs/harness mirror into skill _synced/. Use when installing harness,
  tuning sessionStart token budget, wiring .cursor/hooks.json, or porting patterns
  from superscope-services tools/harness.
disable-model-invocation: true
---

# Agent Session Harness Framework

Minimal system for **session boundaries**, **handoffs**, and **deterministic hot state** in long-running Cursor Agent projects.

**When to load this skill:** setup harness, fix sessionStart bloat, merge dual-track hooks, sync `_synced/`, upgrade from legacy protocol-only behavior, or port superscope-services patterns.

## Reference index

- [OpenSpec hot state (default)](references/hot-state-openspec.md)
- [Dual-track hooks (Track A + B)](references/dual-track-hooks.md)
- [Stop followups (code review + doc sync)](references/stop-followups.md)
- [Core concepts](references/core-concepts.md)
- [Quick start](references/quick-start.md)
- [Configuration](references/configuration.md)
- [Hook integration](references/hook-integration.md)
- [Intent updates (legacy protocol mode)](references/intent-updates.md)
- [Verification gates](references/verification-gates.md)
- [RAG boundaries](references/rag-boundaries.md)
- [New project setup / upgrade](references/new-project-setup.md)
- [Token budget & sessionStart injection](references/token-budget.md)
- [Repo mirror (`_synced/`)](references/repo-mirror.md)

## Additional references

- [Architecture](architecture.md)
- [Hook reference](hooks.md)
- [Environment variables](env-config.md)
- [Examples](examples.md)

## Utilities

- **Install harness:** `node scripts/install.mjs [target-dir]`
- **Split monolithic SKILL:** `python scripts/split_skill_md.py` (reads `SKILL.draft.md` or `SKILL.md`)
- **Sync repo mirror:** `npm run sync:harness-skill` (requires `harness/` + `docs/` in repo)

## Authoritative source

**Framework prose in this skill** follows **superscope-services** as the reference implementation:

| Reference repo | Harness path |
|----------------|--------------|
| superscope-services | `tools/harness/` |
| doudian_master (local) | `harness/` |

Key reference files (superscope-services):

- `tools/harness/README.md` — hot / warm / cold state tiers
- `docs/harness/cursor-hooks.md` — dual-track hooks + env table
- `tools/harness/lib/openspec-session-context.mjs` — OpenSpec sessionStart
- `tools/harness/lib/code-review-gate.mjs` / `doc-sync-gate.mjs` — stop followups

**`_synced/`** mirrors the **local** repo's `docs/` + `harness/` and may lag behind this skill prose or superscope reference. When in doubt, prefer **this skill's references** over stale `_synced/` content.

**Note:** doudian_master's live `harness/` is now **dual-host (Cursor + Claude Code)** via `harness/lib/io.mjs`（注册见 `.cursor/hooks.json` 与 `.claude/settings.json`）。**热状态** 仍在 **legacy protocol mode**（OpenSpec 未启用）—— 该升级见 [new-project-setup.md](references/new-project-setup.md) § Upgrade。
