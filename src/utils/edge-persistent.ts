import fs from "node:fs";
import path from "node:path";
import { chromium, type BrowserContext, type Page } from "playwright";

export type LaunchEdgePersistentResult = {
  context: BrowserContext;
  page: Page;
  close: () => Promise<void>;
};

function resolveUserDataDir(): string {
  const raw = (process.env.EDGE_USER_DATA_DIR ?? "").trim();
  if (!raw) {
    return path.join(process.cwd(), ".data", "edge-profile");
  }
  return path.isAbsolute(raw) ? raw : path.resolve(process.cwd(), raw);
}

/** 供 CLI 日志打印：返回最终使用的 persistent profile 目录（已 resolve）。 */
export function getEdgeUserDataDir(): string {
  return resolveUserDataDir();
}

function enhanceLaunchError(err: unknown, userDataDir: string): Error {
  const msg = err instanceof Error ? err.message : String(err);
  const lowered = msg.toLowerCase();
  const looksLikeProfileLock =
    lowered.includes("already in use") ||
    (lowered.includes("profile") && lowered.includes("in use")) ||
    lowered.includes("singleton") ||
    (lowered.includes("cannot create") && lowered.includes("user data"));

  const hint =
    "若你把 EDGE_USER_DATA_DIR 指向正在使用的 Edge profile，或 Edge 正在占用该目录：请先关闭 Edge，或改用独立目录（推荐 `.data/edge-profile`）。";

  if (looksLikeProfileLock) {
    return new Error(
      `[save-session=edge] 启动 Edge persistent profile 失败（疑似 profile 被占用）：${msg}\n` +
        `- EDGE_USER_DATA_DIR: ${userDataDir}\n` +
        `- ${hint}`,
    );
  }

  return new Error(
    `[save-session=edge] 启动 Edge persistent profile 失败：${msg}\n` + `- EDGE_USER_DATA_DIR: ${userDataDir}\n` + `- ${hint}`,
  );
}

/**
 * 使用 Edge 的 persistent profile 启动浏览器上下文（复用长期登录态）。
 *
 * 注意：该模式默认 **强制 headed**（headless=false），便于首次手动登录与排查。
 */
export async function launchEdgePersistentContext(): Promise<LaunchEdgePersistentResult> {
  const userDataDir = resolveUserDataDir();
  fs.mkdirSync(userDataDir, { recursive: true });

  let context: BrowserContext;
  try {
    context = await chromium.launchPersistentContext(userDataDir, {
      channel: "msedge",
      headless: false,
      args: ["--disable-blink-features=AutomationControlled"],
    });
  } catch (e) {
    throw enhanceLaunchError(e, userDataDir);
  }

  const page = context.pages()[0] ?? (await context.newPage());

  return {
    context,
    page,
    close: async () => {
      await context.close();
    },
  };
}
