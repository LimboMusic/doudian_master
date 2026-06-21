/**
 * 统一触发词匹配器（双宿主共用）。
 *
 * 这是误触发风险最高的组件，必须有回归测试（见 harness/test/session-phrases.test.mjs）。
 *
 * 优先级：session-end > commit。
 *   - session-end：严格——只认「整行就是触发词（+可选标点）」，避免长句假触发。
 *   - commit：短词要求整行/词首边界；长词允许子串包含。
 */
export const COMMIT_PHRASES = ["提交", "自动提交", "git commit", "/commit", "commit"];
export const SESSION_END_PHRASES = [
  "完成",
  "完成了",
  "结束",
  "搞定",
  "收尾",
  "先这样",
  "好了",
  "done",
  "finished",
  "ok",
];

function esc(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * @param {string} text
 * @returns {'commit'|'session-end'|null}
 */
export function matchPromptIntent(text) {
  const t = String(text || "").trim();
  if (!t) return null;

  // session-end：仅短输入、且整行匹配
  if (t.length <= 48) {
    for (const p of SESSION_END_PHRASES) {
      if (new RegExp(`^${esc(p)}[，,。.!！\\s…]*$`, "iu").test(t)) return "session-end";
    }
  }

  // commit
  const lo = t.toLowerCase();
  for (const p of COMMIT_PHRASES) {
    if (p.length <= 4) {
      if (lo === p || new RegExp(`^${esc(p)}\\b`, "i").test(t)) return "commit";
    } else if (lo.includes(p.toLowerCase())) {
      return "commit";
    }
  }
  return null;
}
