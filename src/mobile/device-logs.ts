import type { Browser } from "webdriverio";

const LOGCAT_KEY =
  /appium|uiautomator|WebDriver|UiAutomator|crash|FATAL|AndroidRuntime|Exception|Error/i;

type LogEntry = { level?: string; message?: string };

/** 拉取最近 logcat 中与自动化相关条目，写入控制台日志 */
export async function appendImportantLogcat(
  driver: Browser,
  log: (text: string) => void,
  label: string,
): Promise<void> {
  try {
    const raw = (await driver.getLogs("logcat")) as LogEntry[];
    if (!Array.isArray(raw) || raw.length === 0) return;
    const picked = raw
      .filter((e) => {
        const msg = String(e.message ?? "");
        return LOGCAT_KEY.test(msg);
      })
      .slice(-8);
    if (picked.length === 0) return;
    log(`[logcat] ${label}（${picked.length} 条）\n`);
    for (const e of picked) {
      const msg = String(e.message ?? "").replace(/\r?\n/g, " ").trim();
      const short = msg.length > 240 ? `${msg.slice(0, 240)}…` : msg;
      const lvl = e.level ?? "?";
      log(`[logcat] ${lvl} ${short}\n`);
    }
  } catch {
    /* 部分设备/会话不支持 getLogs */
  }
}
