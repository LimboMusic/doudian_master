import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import test from "node:test";
import {
  formatShanghaiMinute,
  hasValidObsidianTimestamp,
  stampObsidianFile,
} from "../lib/obsidian-timestamps.mjs";

function fixture(name, content) {
  const root = mkdtempSync(resolve(tmpdir(), "obsidian-timestamp-"));
  const filePath = resolve(root, "obsidian-kb", name);
  mkdirSync(resolve(filePath, ".."), { recursive: true });
  writeFileSync(filePath, content, "utf8");
  return { root, filePath };
}

test("formats timestamps in Asia/Shanghai to the minute", () => {
  assert.equal(formatShanghaiMinute(new Date("2026-07-16T16:18:59.000Z")), "2026-07-17 00:18 +08:00");
});

test("adds frontmatter when a note has none", () => {
  const { root, filePath } = fixture("Note.md", "# Note\n");
  const result = stampObsidianFile(root, filePath, new Date("2026-07-16T16:18:00.000Z"));
  assert.equal(result.changed, true);
  assert.equal(
    readFileSync(filePath, "utf8"),
    '---\nupdated_at: "2026-07-17 00:18 +08:00"\n---\n\n# Note\n',
  );
  assert.equal(hasValidObsidianTimestamp(filePath), true);
});

test("replaces only updated_at in existing frontmatter", () => {
  const { root, filePath } = fixture(
    "Note.md",
    '---\r\ntags: [test]\r\nupdated_at: "2026-07-17 00:13 +08:00"\r\n---\r\n\r\n# Note\r\n',
  );
  stampObsidianFile(root, filePath, new Date("2026-07-16T16:19:00.000Z"));
  assert.equal(
    readFileSync(filePath, "utf8"),
    '---\r\ntags: [test]\r\nupdated_at: "2026-07-17 00:19 +08:00"\r\n---\r\n\r\n# Note\r\n',
  );
});

test("does not touch markdown outside obsidian-kb", () => {
  const root = mkdtempSync(resolve(tmpdir(), "obsidian-timestamp-"));
  const filePath = resolve(root, "README.md");
  writeFileSync(filePath, "# Root\n", "utf8");
  const result = stampObsidianFile(root, filePath, new Date());
  assert.equal(result.skipped, true);
  assert.equal(readFileSync(filePath, "utf8"), "# Root\n");
});

test("validation rejects updated_at outside YAML frontmatter", () => {
  const { filePath } = fixture("Note.md", '# Note\n\nupdated_at: "2026-07-17 00:18 +08:00"\n');
  assert.equal(hasValidObsidianTimestamp(filePath), false);
});
