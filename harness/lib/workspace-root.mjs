import { existsSync } from "node:fs";
import { join } from "node:path";

function isGitRoot(dir) {
  try {
    return existsSync(join(dir, ".git"));
  } catch {
    return false;
  }
}

function norm(p) {
  return String(p || "")
    .replace(/\\/g, "/")
    .replace(/\/+$/, "");
}

/**
 * 多根工作区：优先选「当前 cwd 所在」的 git 根，否则第一个含 .git 的根，否则 roots[0]，否则 cwd。
 */
export function pickWorkspaceRoot(workspaceRoots, cwd = process.cwd()) {
  const roots = Array.isArray(workspaceRoots) ? workspaceRoots.filter(Boolean) : [];
  const c = norm(cwd);
  const gitRoots = roots.filter((r) => isGitRoot(r));
  const candidates = gitRoots.length ? gitRoots : roots;

  for (const r of candidates) {
    const n = norm(r);
    if (!n) continue;
    if (c === n || c.startsWith(`${n}/`)) return r;
  }
  if (candidates[0]) return candidates[0];
  if (roots[0]) return roots[0];
  return cwd;
}
