---
updated_at: "2026-12-02 20:42 +08:00"
---

# Obsidian KB agent rules

- Every Markdown file in this vault must contain YAML frontmatter with `updated_at`.
- Use the exact format `YYYY-MM-DD HH:mm +08:00`, precise to the minute, in the machine-local Asia/Shanghai timezone.
- When creating or changing a note, update `updated_at` in the same change.
- After copying a file from `_Templates/`, replace the template timestamp immediately.

## E-Commerce Journal Rules (`Journal/`)

- `Journal/` records the owner's real e-commerce journey: daily experiences, confusions, product/supplier cases, solutions, and decisions for future retrospective analysis.
- Use one file per day: `Journal/YYYY-MM-DD.md` (template: `_Templates/Journal-Entry.md`). Append to the same day's file if multiple conversations happen on the same date.
- Always keep `tags` and `topics` in frontmatter accurate so future agents can aggregate and analyze patterns across weeks/months.
- Update the index table in `Journal/README.md` whenever a new daily journal file is created.
