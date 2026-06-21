# Repo mirror (`_synced/`)



Authoritative harness docs live under **`docs/`** and **`harness/`** at the repository root. They are **copied** into **`.cursor/skills/harness-session-framework/_synced/`** so the Agent can read them from the skill folder.



| Action | Command / trigger |

|--------|-------------------|

| Manual sync | `npm run sync:harness-skill` → `harness/lib/sync-cursor-harness-skill.mjs` |

| Auto sync | `afterFileEdit` → `after-file-sync-harness-skill.mjs` on saves under `docs/` or `harness/` |

| Disable auto | `HARNESS_SKIP_CURSOR_SKILL_SYNC=1` |



**Do not edit `_synced/` by hand** — the next sync overwrites it.



## Precedence when content drifts



| Source | Role |

|--------|------|

| **This skill's references** (`references/*.md`, `SKILL.md`) | Framework prose — aligned with superscope-services reference |

| **Live repo** (`harness/`, `docs/harness/`) | Ground truth for **local** implementation |

| **`_synced/`** | Snapshot of local repo at last sync — **may lag** behind skill prose or superscope reference |



When implementing harness behavior:



1. Read this skill's references for target patterns

2. Read live `harness/` for what is actually installed

3. Use `_synced/` only if (1) and (2) are unavailable



**doudian_master:** `_synced/` reflects legacy protocol-mode harness until `npm run sync:harness-skill` runs after a code upgrade.



## Layout variants



| Repo | Harness path | Notes |

|------|--------------|-------|

| doudian_master | `harness/` | Default for this skill + `install.mjs` |

| superscope-services | `tools/harness/` | OpenSpec hot state; extra repo-root `hooks/` for Track A |



Both use **`harness/lib/run-hook.mjs`** wrapper in `.cursor/hooks.json` for usage stats + prompt audit.


