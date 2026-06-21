# RAG boundaries

**Never index in vector/RAG (ephemeral / high-churn hot state):**

- `AGENT_TASK_PROTOCOL.md` (legacy hot state)
- `openspec/changes/*/tasks.md` as **live** progress (prefer committed `openspec/specs/` for stable specs)
- `.data/harness-runtime.json`
- `.data/harness-cognitive.json`
- `.data/prompt-audit/` (may contain prompt text)

**Safe for long-term memory:**

- Committed `docs/` feature specs
- Git commit messages
- Historical `HANDOFF.json` snapshots in git (if committed)

SessionStart injection is **not** a substitute for RAG — it is ephemeral context for the current Composer session.
