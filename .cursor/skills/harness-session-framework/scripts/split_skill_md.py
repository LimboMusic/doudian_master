#!/usr/bin/env python3
"""
Split a monolithic harness-session-framework SKILL.md into references/*.md
and regenerate a thin entry-point SKILL.md with an index.

Usage (from skill directory):
  python scripts/split_skill_md.py
  python scripts/split_skill_md.py --dry-run
  python scripts/split_skill_md.py --input SKILL.draft.md --max-lines 200

Sections are split on top-level ``## `` headings (not ``### ``).
Skips ``## Additional Resources`` (links belong in the thin SKILL index).
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

FRONTMATTER_RE = re.compile(r"^---\r?\n.*?\r?\n---\r?\n", re.DOTALL)
H2_HEADING_RE = re.compile(r"^## (.+)$")


def slugify(title: str) -> str:
    slug = title.lower().strip()
    slug = re.sub(r"[^\w\s-]", "", slug)
    slug = re.sub(r"[\s_]+", "-", slug)
    return slug or "section"


def parse_sections(body: str) -> tuple[str, list[tuple[str, str]]]:
    chunks = re.split(r"(?=^## )", body, flags=re.MULTILINE)
    intro = chunks[0].strip() if chunks else ""
    sections: list[tuple[str, str]] = []
    for chunk in chunks[1:]:
        lines = chunk.splitlines()
        if not lines or not lines[0].startswith("## "):
            continue
        title = lines[0][3:].strip()
        content = "\n".join(lines[1:]).strip()
        sections.append((title, content))
    return intro, sections


def compose_skill(
    frontmatter: str,
    intro: str,
    links: list[tuple[str, str]],
    utilities: str,
) -> str:
    out: list[str] = [frontmatter.rstrip(), "", "# Agent Session Harness Framework", ""]
    if intro:
        out.extend([intro, ""])
    out.append("## Reference index")
    out.append("")
    for title, href in links:
        out.append(f"- [{title}]({href})")
    out.extend(["", "## Additional references", ""])
    out.extend(
        [
            "- [Architecture](architecture.md)",
            "- [Hook reference](hooks.md)",
            "- [Environment variables](env-config.md)",
            "- [Examples](examples.md)",
            "- [Token budget / sessionStart injection](references/token-budget.md)",
        ]
    )
    if utilities.strip():
        out.extend(["", "## Utilities", "", utilities.strip(), ""])
    return "\n".join(out).rstrip() + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--skill-dir",
        type=Path,
        default=Path(__file__).resolve().parents[1],
        help="Skill root (default: parent of scripts/)",
    )
    parser.add_argument(
        "--input",
        type=Path,
        default=None,
        help="Monolithic markdown (default: SKILL.draft.md or SKILL.md)",
    )
    parser.add_argument(
        "--output-skill",
        type=Path,
        default=None,
        help="Thin SKILL output (default: <skill-dir>/SKILL.md)",
    )
    parser.add_argument(
        "--refs-dir",
        type=Path,
        default=None,
        help="References directory (default: <skill-dir>/references)",
    )
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument(
        "--max-lines",
        type=int,
        default=200,
        help="Warn if generated SKILL.md exceeds this many lines",
    )
    args = parser.parse_args()

    skill_dir: Path = args.skill_dir
    refs_dir = args.refs_dir or skill_dir / "references"
    output_skill = args.output_skill or skill_dir / "SKILL.md"

    draft = args.input
    if draft is None:
        for candidate in (skill_dir / "SKILL.draft.md", skill_dir / "SKILL.md"):
            if candidate.is_file():
                draft = candidate
                break
    if draft is None or not draft.is_file():
        print("error: no input file (SKILL.draft.md or SKILL.md)", file=sys.stderr)
        return 1

    raw = draft.read_text(encoding="utf-8")
    fm_match = FRONTMATTER_RE.match(raw)
    frontmatter = fm_match.group(0) if fm_match else ""
    body = raw[fm_match.end() :] if fm_match else raw

    intro, sections = parse_sections(body)
    links: list[tuple[str, str]] = []

    for title, content in sections:
        if title.strip().lower() == "additional resources":
            continue
        slug = slugify(title)
        ref_rel = f"references/{slug}.md"
        ref_path = refs_dir / f"{slug}.md"
        ref_body = f"# {title}\n\n{content}\n"
        links.append((title, ref_rel))
        if args.dry_run:
            print(f"would write {ref_path} ({len(ref_body)} chars)")
        else:
            refs_dir.mkdir(parents=True, exist_ok=True)
            ref_path.write_text(ref_body, encoding="utf-8")
            print(f"wrote {ref_path}")

    utilities = "\n".join(
        [
            "- **Install harness:** `node scripts/install.mjs [target-dir]`",
            "- **Split SKILL:** `python scripts/split_skill_md.py`",
            "- **Sync repo mirror:** `npm run sync:harness-skill` (when harness lives in repo)",
        ]
    )
    composed = compose_skill(frontmatter, intro, links, utilities)

    if args.dry_run:
        print(f"would write {output_skill} ({len(composed.splitlines())} lines)")
    else:
        output_skill.write_text(composed, encoding="utf-8")
        line_count = len(composed.splitlines())
        print(f"wrote {output_skill} ({line_count} lines)")
        if line_count > args.max_lines:
            print(
                f"warning: SKILL.md has {line_count} lines (target ≤ {args.max_lines})",
                file=sys.stderr,
            )

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
