#!/usr/bin/env node
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  hasValidObsidianTimestamp,
  listObsidianMarkdown,
  stampAllObsidianFiles,
} from "../lib/obsidian-timestamps.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const checkOnly = process.argv.includes("--check");

if (checkOnly) {
  const invalid = listObsidianMarkdown(repoRoot).filter((filePath) => !hasValidObsidianTimestamp(filePath));
  if (invalid.length) {
    for (const filePath of invalid) console.error(`[obsidian:timestamp] INVALID ${relative(repoRoot, filePath)}`);
    process.exitCode = 1;
  } else {
    console.log(`[obsidian:timestamp] OK (${listObsidianMarkdown(repoRoot).length} files)`);
  }
} else {
  const results = stampAllObsidianFiles(repoRoot);
  const changed = results.filter((result) => result.changed);
  console.log(`[obsidian:timestamp] stamped ${changed.length}/${results.length} files`);
}
