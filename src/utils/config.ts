import fs from "node:fs";
import path from "node:path";
import { config as loadEnv } from "dotenv";

loadEnv();

function truthy(v: string | undefined): boolean {
  if (!v) return false;
  return ["1", "true", "yes", "on"].includes(v.trim().toLowerCase());
}

const root = process.cwd();

export const appConfig = {
  root,
  /** 抖店后台入口，用于拼接各 feature 的路径 */
  baseUrl: (process.env.DOUDIAN_BASE_URL ?? "https://fxg.jinritemai.com").replace(/\/$/, ""),
  storageStatePath: process.env.STORAGE_STATE_PATH
    ? path.resolve(root, process.env.STORAGE_STATE_PATH)
    : path.join(root, ".data", "storage-state.json"),
  headed: truthy(process.env.PLAYWRIGHT_HEADED),
};

export function storageStateExists(): boolean {
  try {
    return fs.statSync(appConfig.storageStatePath).isFile();
  } catch {
    return false;
  }
}
