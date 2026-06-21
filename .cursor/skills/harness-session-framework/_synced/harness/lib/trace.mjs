/**
 * 轻量可观测性：把 hook 关键事件追加到 .data/harness-hook-trace.jsonl（gitignore）。
 * 与 hook-usage-tracker 并存：usage-tracker 记录调用统计，trace 记录业务级决策（注入了多少、是否 followup）。
 * 通过 HARNESS_HOOK_TRACE 开关（默认开），错误绝不阻断。
 */
import { appendFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

function enabled() {
  const v = String(process.env.HARNESS_HOOK_TRACE ?? "1").trim().toLowerCase();
  return !["0", "false", "no", "off", ""].includes(v);
}

export function trace(root, event, fields = {}) {
  if (!enabled()) return;
  try {
    mkdirSync(resolve(root, ".data"), { recursive: true });
    appendFileSync(
      resolve(root, ".data/harness-hook-trace.jsonl"),
      JSON.stringify({ ts: new Date().toISOString(), event, ...fields }) + "\n",
    );
  } catch {
    /* ignore */
  }
}
