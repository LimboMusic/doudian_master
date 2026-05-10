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
  /** 飞鸽客服 IM 站点（与后台域名不同，storageState 需含对应 Cookie） */
  imBaseUrl: (process.env.DOUDIAN_IM_BASE_URL ?? "https://im.jinritemai.com").replace(/\/$/, ""),
  /** Playwright storageState；晓风 zztool 与 fxg 不同域时可改用单独文件，例如 STORAGE_STATE_PATH=.data/storage-state-xf.json */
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
