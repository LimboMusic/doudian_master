/** Asia/Shanghai calendar helpers for reportDate and run windows. */

const TZ = "Asia/Shanghai";

export function shanghaiDateParts(d = new Date()): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = Object.fromEntries(
    fmt.formatToParts(d).filter((p) => p.type !== "literal").map((p) => [p.type, p.value]),
  );
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

/** YYYY-MM-DD in Asia/Shanghai */
export function shanghaiReportDate(d = new Date()): string {
  const p = shanghaiDateParts(d);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

export function shanghaiHourMinute(d = new Date()): { hour: number; minute: number } {
  const p = shanghaiDateParts(d);
  return { hour: p.hour, minute: p.minute };
}

/** True if local Shanghai time is at or after 17:00 (no new steps). */
export function isAfterStepCutoff(d = new Date()): boolean {
  const { hour } = shanghaiHourMinute(d);
  return hour >= 17;
}

/** Format for CSV / display: YYYY-MM-DD HH:mm:ss Asia/Shanghai */
export function formatShanghaiDateTime(d = new Date()): string {
  const p = shanghaiDateParts(d);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")} ${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}:${String(p.second).padStart(2, "0")}`;
}

export function formatShanghaiCompact(d = new Date()): string {
  const p = shanghaiDateParts(d);
  return `${p.year}${String(p.month).padStart(2, "0")}${String(p.day).padStart(2, "0")}-${String(p.hour).padStart(2, "0")}${String(p.minute).padStart(2, "0")}${String(p.second).padStart(2, "0")}`;
}

/** Local calendar day difference |d2 - d1| using YYYY-MM-DD strings */
export function localDateDiffDays(a: string, b: string): number {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  const t1 = Date.UTC(ay!, am! - 1, ad!);
  const t2 = Date.UTC(by!, bm! - 1, bd!);
  return Math.round(Math.abs(t2 - t1) / 86_400_000);
}

/**
 * Formal snapshot spacing: adjacent formal days must differ by 1 local day
 * and wall-clock gap between captures should fall in 18–30 hours when both timestamps exist.
 * Comparability also requires matching schema/window (checked by caller).
 */
export function isFormalIntervalOk(
  prevCapturedAt: string,
  nextCapturedAt: string,
  prevReportDate: string,
  nextReportDate: string,
): boolean {
  const dayDiff = localDateDiffDays(prevReportDate, nextReportDate);
  if (dayDiff !== 1) return false;
  const ms = Math.abs(Date.parse(nextCapturedAt) - Date.parse(prevCapturedAt));
  if (!Number.isFinite(ms)) return false;
  const hours = ms / 3_600_000;
  return hours >= 18 && hours <= 30;
}
