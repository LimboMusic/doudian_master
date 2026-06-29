import fs from "node:fs";
import path from "node:path";
import { appConfig } from "../../utils/index.js";

export type DraftState = {
  done: string[];
  retries: Record<string, number>;
  failed: string[];
};

const EMPTY_STATE: DraftState = { done: [], retries: {}, failed: [] };

export function getStatePath(): string {
  return path.join(appConfig.root, ".data", "edit-draft-state.json");
}

export function loadState(): DraftState {
  const filePath = getStatePath();
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<DraftState>;
    return {
      done: Array.isArray(parsed.done) ? parsed.done : [],
      retries: parsed.retries && typeof parsed.retries === "object" ? parsed.retries : {},
      failed: Array.isArray(parsed.failed) ? parsed.failed : [],
    };
  } catch {
    return { ...EMPTY_STATE, retries: {}, done: [], failed: [] };
  }
}

export function saveState(state: DraftState): void {
  const filePath = getStatePath();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(state, null, 2), "utf8");
}

export function markDone(id: string): void {
  const state = loadState();
  if (!state.done.includes(id)) state.done.push(id);
  delete state.retries[id];
  saveState(state);
}

export function recordFailure(
  id: string,
  maxRetries: number,
): { status: "retry" | "failed"; retryCount: number } {
  const state = loadState();
  const nextCount = (state.retries[id] ?? 0) + 1;
  if (nextCount >= maxRetries) {
    delete state.retries[id];
    if (!state.failed.includes(id)) state.failed.push(id);
    saveState(state);
    return { status: "failed", retryCount: nextCount };
  }
  state.retries[id] = nextCount;
  saveState(state);
  return { status: "retry", retryCount: nextCount };
}

export function resetId(id: string): void {
  const state = loadState();
  state.failed = state.failed.filter((x) => x !== id);
  delete state.retries[id];
  saveState(state);
}

export function getPendingIds(draftIds: string[], state: DraftState): string[] {
  const doneSet = new Set(state.done);
  const failedSet = new Set(state.failed);
  return draftIds.filter((id) => !doneSet.has(id) && !failedSet.has(id));
}
