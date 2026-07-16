import {
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { extname, isAbsolute, relative, resolve } from "node:path";

const TIMESTAMP_PATTERN = /^updated_at: "\d{4}-\d{2}-\d{2} \d{2}:\d{2} \+08:00"$/m;

/** @param {Date} now */
export function formatShanghaiMinute(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const value = (type) => parts.find((part) => part.type === type)?.value || "";
  return `${value("year")}-${value("month")}-${value("day")} ${value("hour")}:${value("minute")} +08:00`;
}

function normalizePath(path) {
  return String(path || "").replace(/\\/g, "/");
}

export function isObsidianMarkdown(repoRoot, filePath) {
  const vaultRoot = resolve(repoRoot, "obsidian-kb");
  const absolutePath = isAbsolute(filePath) ? resolve(filePath) : resolve(repoRoot, filePath);
  const rel = normalizePath(relative(vaultRoot, absolutePath));
  return Boolean(rel && rel !== ".." && !rel.startsWith("../") && extname(absolutePath).toLowerCase() === ".md");
}

export function applyTimestampToMarkdown(source, timestamp) {
  const bom = source.startsWith("\uFEFF") ? "\uFEFF" : "";
  const content = bom ? source.slice(1) : source;
  const newline = content.includes("\r\n") ? "\r\n" : "\n";
  const timestampLine = `updated_at: "${timestamp}"`;

  if (content.startsWith(`---${newline}`)) {
    const frontmatterStart = 3 + newline.length;
    const endMarker = `${newline}---${newline}`;
    const endIndex = content.indexOf(endMarker, frontmatterStart);
    if (endIndex !== -1) {
      const frontmatter = content.slice(frontmatterStart, endIndex);
      const nextFrontmatter = /^updated_at:.*$/m.test(frontmatter)
        ? frontmatter.replace(/^updated_at:.*$/m, timestampLine)
        : `${timestampLine}${newline}${frontmatter}`;
      return `${bom}---${newline}${nextFrontmatter}${content.slice(endIndex)}`;
    }
  }

  return `${bom}---${newline}${timestampLine}${newline}---${newline}${newline}${content}`;
}

export function stampObsidianFile(repoRoot, filePath, now = new Date()) {
  const absolutePath = isAbsolute(filePath) ? resolve(filePath) : resolve(repoRoot, filePath);
  if (!isObsidianMarkdown(repoRoot, absolutePath) || !existsSync(absolutePath)) {
    return { changed: false, filePath: absolutePath, skipped: true };
  }
  if (!statSync(absolutePath).isFile()) {
    return { changed: false, filePath: absolutePath, skipped: true };
  }

  const before = readFileSync(absolutePath, "utf8");
  const timestamp = formatShanghaiMinute(now);
  const after = applyTimestampToMarkdown(before, timestamp);
  if (after === before) return { changed: false, filePath: absolutePath, timestamp };

  writeFileSync(absolutePath, after, "utf8");
  return { changed: true, filePath: absolutePath, timestamp };
}

function walkMarkdown(dir, output) {
  if (!existsSync(dir)) return output;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".obsidian") continue;
    const absolutePath = resolve(dir, entry.name);
    if (entry.isDirectory()) walkMarkdown(absolutePath, output);
    else if (entry.isFile() && entry.name.toLowerCase().endsWith(".md")) output.push(absolutePath);
  }
  return output;
}

export function listObsidianMarkdown(repoRoot) {
  return walkMarkdown(resolve(repoRoot, "obsidian-kb"), []).sort();
}

export function hasValidObsidianTimestamp(filePath) {
  if (!existsSync(filePath)) return false;
  const source = readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
  const newline = source.includes("\r\n") ? "\r\n" : "\n";
  if (!source.startsWith(`---${newline}`)) return false;
  const frontmatterStart = 3 + newline.length;
  const endIndex = source.indexOf(`${newline}---`, frontmatterStart);
  if (endIndex === -1) return false;
  return TIMESTAMP_PATTERN.test(source.slice(frontmatterStart, endIndex));
}

export function stampAllObsidianFiles(repoRoot, now = new Date()) {
  return listObsidianMarkdown(repoRoot).map((filePath) => stampObsidianFile(repoRoot, filePath, now));
}
