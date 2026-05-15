/** 手机商城演示任务：浏览器 `localStorage` 历史（约定见 `docs/frontend/code/module-history.md`） */

const STORAGE_KEY = "doudian:mobile-mall-demo-history";
export const MOBILE_MALL_DEMO_HISTORY_MAX = 50;

export type MobileMallDemoHistoryItem = {
  jobId: string;
  searchQuery: string;
  startedAt: number;
  endedAt?: number;
  /** `undefined` / `null`：未结束或未知；`true` / `false`：服务端已结束 */
  endOk?: boolean | null;
};

function isItem(x: unknown): x is MobileMallDemoHistoryItem {
  if (typeof x !== "object" || x === null) return false;
  const o = x as Record<string, unknown>;
  return (
    typeof o.jobId === "string" &&
    typeof o.searchQuery === "string" &&
    typeof o.startedAt === "number"
  );
}

function readRaw(): MobileMallDemoHistoryItem[] {
  try {
    const s = localStorage.getItem(STORAGE_KEY);
    if (!s) return [];
    const j = JSON.parse(s) as unknown;
    if (!Array.isArray(j)) return [];
    return j.filter(isItem);
  } catch {
    return [];
  }
}

function write(list: MobileMallDemoHistoryItem[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, MOBILE_MALL_DEMO_HISTORY_MAX)));
}

/** 最近在前（按 startedAt 降序） */
export function loadMobileMallDemoHistory(): MobileMallDemoHistoryItem[] {
  return readRaw().sort((a, b) => b.startedAt - a.startedAt);
}

export function appendMobileMallDemoHistory(
  entry: Pick<MobileMallDemoHistoryItem, "jobId" | "searchQuery" | "startedAt"> & {
    endedAt?: number;
    endOk?: boolean | null;
  },
): MobileMallDemoHistoryItem[] {
  const next = readRaw().filter((x) => x.jobId !== entry.jobId);
  next.unshift({
    jobId: entry.jobId,
    searchQuery: entry.searchQuery,
    startedAt: entry.startedAt,
    endedAt: entry.endedAt,
    endOk: entry.endOk,
  });
  write(next);
  return loadMobileMallDemoHistory();
}

export function updateMobileMallDemoHistoryEnd(
  jobId: string,
  patch: { endedAt: number; endOk: boolean },
): MobileMallDemoHistoryItem[] {
  const list = readRaw();
  const i = list.findIndex((x) => x.jobId === jobId);
  if (i === -1) return loadMobileMallDemoHistory();
  list[i] = { ...list[i]!, ...patch };
  write(list);
  return loadMobileMallDemoHistory();
}

export function removeMobileMallDemoHistoryItem(
  jobId: string,
): MobileMallDemoHistoryItem[] {
  write(readRaw().filter((x) => x.jobId !== jobId));
  return loadMobileMallDemoHistory();
}

export function clearMobileMallDemoHistory(): MobileMallDemoHistoryItem[] {
  localStorage.removeItem(STORAGE_KEY);
  return [];
}
