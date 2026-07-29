/**
 * Resource preflight matrix: Compass / Appium / Xiaofeng Edge / login / time window.
 * Checks only — never closes or takes over user sessions.
 */

import fs from "node:fs";
import type { ResourceMatrix, ResourceMatrixEntry } from "./domain/index.js";
import { QUALITY_CONTRACT_SCHEMA_VERSION } from "./domain/index.js";
import { isAfterStepCutoff } from "../../operations/runtime/time.js";
import type { DataSourceStatus } from "../../operations/types.js";

export type ResourcePreflightInput = {
  now?: Date;
  /** Skip cutoff (fixture / test). */
  ignoreCutoff?: boolean;
  compass?: { status: DataSourceStatus; reasonCode?: string; detailZh?: string };
  appium?: { status: DataSourceStatus; reasonCode?: string; detailZh?: string };
  xiaofengEdge?: { status: DataSourceStatus; reasonCode?: string; detailZh?: string };
  loginState?: { status: DataSourceStatus; reasonCode?: string; detailZh?: string };
};

function entry(
  id: ResourceMatrixEntry["id"],
  status: DataSourceStatus,
  checkedAt: string,
  extra?: { reasonCode?: string; detailZh?: string },
): ResourceMatrixEntry {
  return {
    id,
    status,
    checkedAt,
    reasonCode: extra?.reasonCode,
    detailZh: extra?.detailZh,
  };
}

/**
 * Build resource matrix and source-level degrade map.
 * - Compass unavailable → blockDeepDive
 * - Appium unavailable → degrade douyin-app, continue other sources
 * - Xiaofeng unavailable → degrade xiaofeng, continue other sources
 * - After 17:00 → blockNewSteps
 */
export function buildResourceMatrix(input: ResourcePreflightInput = {}): ResourceMatrix {
  const now = input.now ?? new Date();
  const checkedAt = now.toISOString();
  const afterCutoff = !input.ignoreCutoff && isAfterStepCutoff(now);

  const compass = input.compass ?? {
    status: "available" as const,
    reasonCode: "assumed_available",
    detailZh: "未注入 Compass 预检结果时默认 available（由 compass_preflight Step 覆盖）",
  };
  const appium = input.appium ?? {
    status: "available" as const,
    reasonCode: "assumed_available",
    detailZh: "未注入 Appium 探测时默认 available",
  };
  const xiaofeng = input.xiaofengEdge ?? {
    status: "available" as const,
    reasonCode: "assumed_available",
    detailZh: "未注入晓风 Edge 探测时默认 available",
  };
  const login = input.loginState ?? {
    status: "available" as const,
    reasonCode: "assumed_available",
    detailZh: "未注入登录态探测时默认 available",
  };

  const entries: ResourceMatrixEntry[] = [
    entry("compass", compass.status, checkedAt, compass),
    entry("appium", appium.status, checkedAt, appium),
    entry("xiaofeng_edge", xiaofeng.status, checkedAt, xiaofeng),
    entry("login_state", login.status, checkedAt, login),
    entry(
      "time_window",
      afterCutoff ? "unavailable" : "available",
      checkedAt,
      afterCutoff
        ? { reasonCode: "after_cutoff", detailZh: "上海时区 17:00 后不得启动新原子 Step" }
        : { reasonCode: "within_window", detailZh: "仍在当日运行窗口内" },
    ),
  ];

  const sourceDegrades: Record<string, DataSourceStatus> = {
    compass: compass.status,
    "douyin-app": appium.status === "unavailable" ? "unavailable" : appium.status,
    xiaofeng: xiaofeng.status === "unavailable" ? "unavailable" : xiaofeng.status,
  };

  const blockDeepDive = compass.status === "unavailable" || afterCutoff;
  const blockNewSteps = afterCutoff;

  return {
    schemaVersion: QUALITY_CONTRACT_SCHEMA_VERSION,
    checkedAt,
    entries,
    sourceDegrades,
    blockDeepDive,
    blockNewSteps,
  };
}

/** Probe Appium reachability without mutating device state. */
export async function probeAppiumAvailability(opts?: {
  baseUrl?: string;
  timeoutMs?: number;
}): Promise<{ status: DataSourceStatus; reasonCode: string; detailZh: string }> {
  const base = (opts?.baseUrl ?? process.env.APPIUM_SERVER_URL ?? "http://127.0.0.1:4723").replace(
    /\/$/,
    "",
  );
  const timeoutMs = opts?.timeoutMs ?? 2_000;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${base}/status`, { signal: ctrl.signal });
    if (!res.ok) {
      return {
        status: "unavailable",
        reasonCode: "appium_http_error",
        detailZh: `Appium /status HTTP ${res.status}`,
      };
    }
    return {
      status: "available",
      reasonCode: "appium_ok",
      detailZh: "Appium /status 可达",
    };
  } catch (e) {
    return {
      status: "unavailable",
      reasonCode: "appium_unreachable",
      detailZh: e instanceof Error ? e.message : "Appium 不可达",
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Check Edge profile dir presence without launching or locking the browser. */
export function probeXiaofengEdgeProfile(opts?: {
  userDataDir?: string;
}): { status: DataSourceStatus; reasonCode: string; detailZh: string } {
  const dir =
    opts?.userDataDir ??
    process.env.XIAOFENG_EDGE_USER_DATA_DIR ??
    process.env.EDGE_USER_DATA_DIR ??
    "";
  if (!dir.trim()) {
    return {
      status: "degraded",
      reasonCode: "edge_profile_unset",
      detailZh: "未配置晓风 Edge profile 路径（不接管会话）",
    };
  }
  try {
    if (!fs.existsSync(dir)) {
      return {
        status: "unavailable",
        reasonCode: "edge_profile_missing",
        detailZh: "Edge profile 目录不存在",
      };
    }
    return {
      status: "available",
      reasonCode: "edge_profile_present",
      detailZh: "Edge profile 目录存在（未启动浏览器）",
    };
  } catch (e) {
    return {
      status: "degraded",
      reasonCode: "edge_profile_check_failed",
      detailZh: e instanceof Error ? e.message : "profile 检查失败",
    };
  }
}

/** storage-state presence check only. */
export function probeLoginStateFile(opts?: {
  storageStatePath?: string;
}): { status: DataSourceStatus; reasonCode: string; detailZh: string } {
  const p =
    opts?.storageStatePath ?? process.env.STORAGE_STATE_PATH ?? ".data/storage-state.json";
  try {
    if (!fs.existsSync(p)) {
      return {
        status: "unavailable",
        reasonCode: "storage_state_missing",
        detailZh: "登录态文件不存在",
      };
    }
    const st = fs.statSync(p);
    if (!st.size) {
      return {
        status: "unavailable",
        reasonCode: "storage_state_empty",
        detailZh: "登录态文件为空",
      };
    }
    return {
      status: "available",
      reasonCode: "storage_state_present",
      detailZh: "登录态文件存在且非空",
    };
  } catch (e) {
    return {
      status: "degraded",
      reasonCode: "storage_state_check_failed",
      detailZh: e instanceof Error ? e.message : "登录态检查失败",
    };
  }
}
