import { appConfig, launchContext, log, saveStorageState } from "./utils/index.js";
import { getFeature, listFeatures } from "./features/index.js";

function printHelp(): void {
  const ids = listFeatures()
    .map((f) => `  ${f.id.padEnd(16)} ${f.displayName}`)
    .join("\n");
  log.info(`用法:
  npm run dev -- --feature=<id>     执行某个页面功能
  npm run dev -- --list             列出全部功能
  npm run dev -- --save-session     打开浏览器，在终端按 Enter 后保存登录态
  调试可加 headed：PLAYWRIGHT_HEADED=1 npm run dev -- ...

已注册功能:
${ids}`);
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  if (argv.includes("--help") || argv.includes("-h")) {
    printHelp();
    return;
  }
  if (argv.includes("--list")) {
    for (const f of listFeatures()) {
      log.info(`${f.id}\t${f.displayName}`);
    }
    return;
  }

  const saveSession = argv.includes("--save-session");
  const featureArg = argv.find((a) => a.startsWith("--feature="));
  const featureId = featureArg?.split("=", 2)[1];

  if (!featureId && !saveSession) {
    printHelp();
    process.exitCode = 1;
    return;
  }

  const { context, page, close } = await launchContext();

  try {
    if (saveSession) {
      const origin = appConfig.baseUrl.replace(/\/$/, "");
      const landing = `${origin}/`;
      log.info("[save-session] 正在打开抖店入口（可改 DOUDIAN_BASE_URL）:", landing);
      try {
        await page.goto(landing, { waitUntil: "load", timeout: 120_000 });
        try {
          await page.waitForLoadState("networkidle", { timeout: 25_000 });
        } catch {
          /* 忽略：站点可能长期有连接 */
        }
      } catch (e) {
        log.warn("[save-session] 自动打开失败，请手动在地址栏输入:", landing, e);
      }
      log.info("请在浏览器中完成登录，完成后在本终端按 Enter 保存登录态…");
      await new Promise<void>((resolve) => {
        process.stdin.once("data", () => resolve());
      });
      await saveStorageState(context);
      return;
    }

    const feature = getFeature(featureId!);
    if (!feature) {
      log.error("未知功能:", featureId);
      process.exitCode = 1;
      return;
    }

    await feature.run({ page, baseUrl: appConfig.baseUrl, browserContext: context });
    log.info("完成:", feature.displayName);
  } finally {
    await close();
  }
}

main().catch((err) => {
  log.error(err);
  process.exitCode = 1;
});
