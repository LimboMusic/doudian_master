import fs from "node:fs";
import path from "node:path";

const IMPORTANT_LINE =
  /\[HTTP\]|Appium\]|AndroidUiautomator2|queue items|ECONNREFUSED|EADDRINUSE|WebDriverError|SessionNotCreated|SessionNotFound|NoSuchElement|timeout|Timeout|Exception|Error:|Failed|WARN|Could not/i;

const SKIP_LINE =
  /iVBORw0KGgo|getScreenshot\(\) result|Got response with status 200: \{"sessionId"|Responding to client with driver\.getScreenshot/i;

export function mobileAppiumProcessLogPath(repoRoot: string): string {
  return path.join(repoRoot, ".data", "mobile-appium-process.log");
}

function stripAnsi(s: string): string {
  return s.replace(/\x1b\[[0-9;]*m/g, "");
}

function shouldForwardAppiumLine(line: string): boolean {
  const t = line.trim();
  if (!t || t.length > 1200) return false;
  if (SKIP_LINE.test(t)) return false;
  return IMPORTANT_LINE.test(t);
}

/** 尾随 mobile-dev 写入的 Appium 进程日志，转发给当前手机任务 SSE */
export function createMobileAppiumLogTailer(repoRoot: string) {
  const logPath = mobileAppiumProcessLogPath(repoRoot);
  let offset = 0;
  let timer: ReturnType<typeof setInterval> | null = null;
  let onLine: ((text: string) => void) | null = null;
  let partial = "";

  const poll = () => {
    if (!onLine) return;
    try {
      if (!fs.existsSync(logPath)) return;
      const stat = fs.statSync(logPath);
      if (stat.size < offset) offset = 0;
      if (stat.size <= offset) return;
      const len = stat.size - offset;
      const buf = Buffer.alloc(len);
      const fd = fs.openSync(logPath, "r");
      fs.readSync(fd, buf, 0, len, offset);
      fs.closeSync(fd);
      offset = stat.size;
      partial += buf.toString("utf8");
      const lines = partial.split(/\r?\n/);
      partial = lines.pop() ?? "";
      for (const raw of lines) {
        const clean = stripAnsi(raw).trim();
        if (!shouldForwardAppiumLine(clean)) continue;
        onLine(`[appium] ${clean}\n`);
      }
    } catch {
      /* ignore read races */
    }
  };

  return {
    start(emit: (text: string) => void) {
      onLine = emit;
      partial = "";
      try {
        offset = fs.existsSync(logPath) ? fs.statSync(logPath).size : 0;
      } catch {
        offset = 0;
      }
      if (timer) clearInterval(timer);
      timer = setInterval(poll, 500);
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = null;
      onLine = null;
      partial = "";
    },
  };
}
