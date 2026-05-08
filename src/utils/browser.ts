import fs from "node:fs";
import path from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { appConfig, storageStateExists } from "./config.js";
import { log } from "./logger.js";

export type LaunchResult = {
  browser: Browser;
  context: BrowserContext;
  page: Page;
  close: () => Promise<void>;
};

/**
 * 启动 Chromium。若存在 STORAGE_STATE 则注入登录态。
 */
export async function launchContext(): Promise<LaunchResult> {
  const hasState = storageStateExists();
  if (hasState) {
    log.info("使用登录态文件:", appConfig.storageStatePath);
  } else {
    log.warn("未找到登录态文件，登录后可执行 save-session 保存 Cookie");
  }

  const browser = await chromium.launch({
    headless: !appConfig.headed,
    args: ["--disable-blink-features=AutomationControlled"],
  });

  const context = await browser.newContext({
    ...(hasState ? { storageState: appConfig.storageStatePath } : {}),
  });

  const page = await context.newPage();

  return {
    browser,
    context,
    page,
    close: async () => {
      await context.close();
      await browser.close();
    },
  };
}

/** 将当前上下文的 Cookie/LocalStorage 等写入配置的 storage 路径 */
export async function saveStorageState(context: BrowserContext): Promise<void> {
  const dir = path.dirname(appConfig.storageStatePath);
  fs.mkdirSync(dir, { recursive: true });
  await context.storageState({ path: appConfig.storageStatePath });
  log.info("已保存登录态:", appConfig.storageStatePath);
}
