---
updated_at: "2026-07-17 00:21 +08:00"
---

# Obsidian KB agent rules

- Every Markdown file in this vault must contain YAML frontmatter with `updated_at`.
- Use the exact format `YYYY-MM-DD HH:mm +08:00`, precise to the minute, in the machine-local Asia/Shanghai timezone.
- When creating or changing a note, update `updated_at` in the same change.
- After copying a file from `_Templates/`, replace the template timestamp immediately.
- The repository hook normally maintains this field automatically; run `npm run obsidian:timestamp` to repair all notes and `npm run obsidian:timestamp:check` to validate them.
