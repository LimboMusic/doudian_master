import fs from "node:fs";
import path from "node:path";
import { remote } from "webdriverio";
import type { Browser } from "webdriverio";
import {
  mobileAppiumHostname,
  mobileAppiumPath,
  mobileAppiumPort,
  mobileDeviceUdid,
  mobileDouyinActivity,
  mobileDouyinPackage,
  mobileParseScrollPasses,
  mobileScreenshotIntervalMs,
  mobileScreenshotQuality,
  mobileStepHierarchyLogLines,
  mobileStepSaveListRegion,
} from "./config.js";
import { appendImportantLogcat } from "./device-logs.js";
import {
  swipeResultsUp,
  tryClickListRowFallback,
  xpathSafeFragment,
} from "./list-fallback.js";
import {
  buildStepPageHierarchyMeta,
  capturePageDiagnostics,
  extractListRegionSnippet,
  probeClickSelectors,
  saveStepListRegionArtifact,
  saveStepPageMetaArtifact,
  summarizePageXml,
} from "./page-diagnostics.js";
import { extractProductCardCenters, parseProductsFromPageSource } from "./parse-products.js";
import type {
  MobileProductItem,
  MobileStepId,
  MobileStepStateMap,
  MobileStreamPayload,
} from "./types.js";
import { MOBILE_MALL_DEMO_STEP_DEFS } from "./types.js";

const TASK_CANCELLED_MSG = "任务已取消";

export type MallDemoFlowOptions = {
  repoRoot: string;
  jobId: string;
  artifactDir: string;
  searchQuery: string;
  shouldStop: () => boolean;
  onPayload: (p: MobileStreamPayload) => void;
};

function initSteps(): MobileStepStateMap {
  const m: MobileStepStateMap = {};
  for (const s of MOBILE_MALL_DEMO_STEP_DEFS) {
    m[s.id] = { id: s.id, label: s.label, status: "pending" };
  }
  return m;
}

function parseStackLocation(stack?: string): string | undefined {
  if (!stack) return undefined;
  const m = stack.match(/src[/\\]mobile[/\\][^\s).]+\.ts:\d+/);
  return m?.[0];
}

function logLine(
  onPayload: (p: MobileStreamPayload) => void,
  text: string,
): void {
  onPayload({ type: "log", text: text.endsWith("\n") ? text : `${text}\n` });
}

function throwIfStop(shouldStop: () => boolean): void {
  if (shouldStop()) throw new Error(TASK_CANCELLED_MSG);
}

/** 可被「请求停止」打断的等待（d.pause 本身不检查取消） */
async function interruptiblePause(
  driver: Browser,
  ms: number,
  shouldStop: () => boolean,
): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    throwIfStop(shouldStop);
    await driver.pause(Math.min(200, Math.max(0, end - Date.now())));
  }
}

/** 分段等待控件出现，避免长时间 waitForDisplayed 阻塞取消 */
async function waitDisplayedWithCancel(
  el: Awaited<ReturnType<Browser["$"]>>,
  driver: Browser,
  timeoutMs: number,
  shouldStop: () => boolean,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    throwIfStop(shouldStop);
    try {
      if (await el.isDisplayed()) return;
    } catch {
      /* stale / not yet */
    }
    await driver.pause(200);
  }
  throw new Error("element still not displayed after timeout");
}

type ScreenshotLoop = {
  stop: () => void;
  pause: () => void;
  resume: () => void;
  captureOnce: () => Promise<void>;
};

/** 串行截屏：不重叠请求；步骤执行期间 pause，避免拖垮 Appium 命令队列 */
function startScreenshotLoop(
  getSession: () => Browser | undefined,
  onFrame: (b64: string) => void,
  shouldStop: () => boolean,
): ScreenshotLoop {
  let cancelled = false;
  let pauseDepth = 0;
  let inFlight = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const schedule = (delayMs: number) => {
    if (cancelled) return;
    timer = setTimeout(() => void tick(), delayMs);
  };

  const tick = async () => {
    if (cancelled) return;
    timer = null;
    if (pauseDepth > 0 || shouldStop()) {
      schedule(400);
      return;
    }
    const session = getSession();
    if (!session || inFlight) {
      schedule(mobileScreenshotIntervalMs());
      return;
    }
    inFlight = true;
    try {
      const b64 = await session.takeScreenshot();
      onFrame(b64);
    } catch {
      /* ignore */
    } finally {
      inFlight = false;
      if (!cancelled) schedule(mobileScreenshotIntervalMs());
    }
  };

  schedule(0);

  return {
    stop: () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    },
    pause: () => {
      pauseDepth += 1;
    },
    resume: () => {
      pauseDepth = Math.max(0, pauseDepth - 1);
    },
    captureOnce: async () => {
      const session = getSession();
      if (!session || inFlight) return;
      inFlight = true;
      try {
        const b64 = await session.takeScreenshot();
        onFrame(b64);
      } catch {
        /* ignore */
      } finally {
        inFlight = false;
      }
    },
  };
}

async function applySessionPerformanceSettings(driver: Browser): Promise<void> {
  try {
    await driver.updateSettings({
      compressScreenshots: true,
      screenshotQuality: mobileScreenshotQuality(),
      waitForIdleTimeout: 1000,
      waitForSelectorTimeout: 4000,
    });
  } catch {
    /* 旧版 driver 可能不支持部分 settings */
  }
}

async function tryClickOne(
  driver: Browser,
  selectors: string[],
  log: (t: string) => void,
  label: string,
  shouldStop: () => boolean,
  timeoutMs = 4000,
): Promise<void> {
  const errors: string[] = [];
  for (const sel of selectors) {
    throwIfStop(shouldStop);
    try {
      const el = await driver.$(sel);
      await waitDisplayedWithCancel(el, driver, timeoutMs, shouldStop);
      await el.click();
      log(
        `[mobile] 已点击 (${label}): ${sel.slice(0, 80)}${sel.length > 80 ? "…" : ""}\n`,
      );
      return;
    } catch (e) {
      if (e instanceof Error && e.message === TASK_CANCELLED_MSG) throw e;
      errors.push(`${sel}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  throw new Error(
    `${label} 失败，已尝试 ${selectors.length} 个选择器：\n${errors.join("\n")}`,
  );
}

/** 尝试命中首个可选控件（不要求必中）；用于关闭登录提示、运营弹窗等 */
async function tryClickOptional(
  driver: Browser,
  selectors: string[],
  log: (t: string) => void,
  hint: string,
  shouldStop: () => boolean,
  timeoutPerSelMs = 900,
): Promise<boolean> {
  for (const sel of selectors) {
    throwIfStop(shouldStop);
    try {
      const el = await driver.$(sel);
      await waitDisplayedWithCancel(
        el,
        driver,
        timeoutPerSelMs,
        shouldStop,
      );
      await el.click();
      log(
        `[mobile] 已点 (${hint}): ${sel.slice(0, 72)}${sel.length > 72 ? "…" : ""}\n`,
      );
      return true;
    } catch {
      /* next selector */
    }
  }
  return false;
}

/** 搜索结果点「商品」Tab 后常见遮罩：新手提示、活动浮层等（可多轮） */
async function tryDismissMallSearchPopups(
  driver: Browser,
  log: (t: string) => void,
  shouldStop: () => boolean,
): Promise<void> {
  const dismissSelectors = [
    'android=new UiSelector().text("知道了")',
    'android=new UiSelector().text("我知道了")',
    'android=new UiSelector().textContains("知道了")',
    'android=new UiSelector().text("关闭")',
    'android=new UiSelector().descriptionContains("关闭")',
    '//*[@text="关闭"]',
    '//*[(@clickable="true") and (contains(@text,"暂不") or contains(@text,"跳过"))]',
    'android=new UiSelector().textContains("不感兴趣")',
    'android=new UiSelector().text("以后再说")',
    'android=new UiSelector().textContains("下次")',
    '//*[contains(@content-desc,"关闭") and @clickable="true"]',
  ];
  for (let round = 0; round < 2; round++) {
    throwIfStop(shouldStop);
    const hit = await tryClickOptional(
      driver,
      dismissSelectors,
      log,
      "关弹窗",
      shouldStop,
      800,
    );
    if (!hit) break;
    await interruptiblePause(driver, 500, shouldStop);
  }
}

async function activateDouyin(
  driver: Browser,
  pkg: string,
  activity: string | undefined,
): Promise<void> {
  try {
    await driver.execute("mobile: activateApp", { appId: pkg });
    return;
  } catch {
    /* fall through */
  }
  if (activity) {
    await driver.execute("mobile: startActivity", {
      component: `${pkg}/${activity}`,
    });
    return;
  }
  await driver.execute("mobile: activateApp", { appId: pkg });
}

export async function runDouyinMallDemoFlow(
  opts: MallDemoFlowOptions,
): Promise<void> {
  const { artifactDir, jobId, onPayload, repoRoot, searchQuery, shouldStop } =
    opts;
  const steps = initSteps();
  const emitSteps = () => onPayload({ type: "step", steps: { ...steps } });

  const setStep = (
    id: MobileStepId,
    status: "pending" | "running" | "done" | "error",
  ) => {
    if (steps[id]) steps[id] = { ...steps[id]!, status };
    emitSteps();
  };

  const log = (t: string) => logLine(onPayload, t);

  let session: Browser | undefined;
  const screenshotLoopRef: { current: ScreenshotLoop | null } = { current: null };

  const failWithArtifacts = async (
    err: unknown,
    stepId: MobileStepId,
    extra?: {
      elementPreview?: string;
      pageSourceRelPath?: string;
      listRegionRelPath?: string;
    },
  ): Promise<{
    message: string;
    stack?: string;
    screenshotRelPath?: string;
    screenshotPngBase64?: string;
    pageSourceRelPath?: string;
    elementPreview?: string;
    listRegionRelPath?: string;
  }> => {
    const message = err instanceof Error ? err.message : String(err);
    const stack = err instanceof Error ? err.stack : undefined;
    let screenshotRelPath: string | undefined;
    let screenshotPngBase64: string | undefined;
    let pageSourceRelPath = extra?.pageSourceRelPath;
    let elementPreview = extra?.elementPreview;
    let listRegionRelPath = extra?.listRegionRelPath;
    if (session) {
      try {
        const b64 = await session.takeScreenshot();
        screenshotPngBase64 = b64;
        const rel = path.join(
          ".data",
          "mobile-job-artifacts",
          jobId,
          `error-${stepId}.png`,
        );
        const abs = path.join(
          repoRoot,
          ".data",
          "mobile-job-artifacts",
          jobId,
          `error-${stepId}.png`,
        );
        fs.mkdirSync(path.dirname(abs), { recursive: true });
        fs.writeFileSync(abs, Buffer.from(b64, "base64"));
        screenshotRelPath = rel.split(path.sep).join("/");
      } catch {
        /* ignore */
      }
      if (!pageSourceRelPath || !elementPreview) {
        try {
          const probes = await probeClickSelectors(session);
          const diag = await capturePageDiagnostics(
            session,
            repoRoot,
            jobId,
            stepId,
            { probes, parsedProducts: [] },
          );
          pageSourceRelPath ??= diag.pageSourceRelPath;
          elementPreview ??= diag.elementPreview;
          listRegionRelPath ??= diag.listRegionRelPath;
        } catch {
          /* ignore */
        }
      }
    }
    return {
      message,
      stack,
      screenshotRelPath,
      screenshotPngBase64,
      pageSourceRelPath,
      elementPreview,
      listRegionRelPath,
    };
  };

  const run = async (
    id: MobileStepId,
    fn: () => Promise<void>,
  ): Promise<void> => {
    if (shouldStop()) throw new Error("任务已取消");
    setStep(id, "running");
    screenshotLoopRef.current?.pause();
    try {
      await fn();
      setStep(id, "done");
      if (session) {
        try {
          const xml = await session.getPageSource();
          fs.mkdirSync(artifactDir, { recursive: true });
          const fileName = `step-${id}.xml`;
          const abs = path.join(artifactDir, fileName);
          fs.writeFileSync(abs, xml, "utf8");
          const rel = path
            .join(".data", "mobile-job-artifacts", jobId, fileName)
            .split(path.sep)
            .join("/");
          const hier = buildStepPageHierarchyMeta(xml);
          const metaRel = saveStepPageMetaArtifact(repoRoot, jobId, id, {
            xmlRelativePath: rel,
            hierarchy: hier,
          });
          log(
            `[mobile] 本步页面 hierarchy: 全量 XML → ${rel}（UTF-8 约 ${hier.byteLength} 字节，<node> 约 ${hier.nodeCount} 个）\n`,
          );
          log(
            `[mobile] 本步元数据 → ${metaRel}（列表区域锚点: ${hier.listAnchor}，起始偏移约 ${hier.listStartOffset}）\n`,
          );
          if (mobileStepSaveListRegion()) {
            const lr = extractListRegionSnippet(xml, 200_000);
            const lrRel = saveStepListRegionArtifact(
              repoRoot,
              jobId,
              id,
              lr.snippet,
            );
            log(`[mobile] 本步列表区域片段 → ${lrRel}\n`);
          }
          const sumLines = mobileStepHierarchyLogLines();
          log(
            `[mobile] 本步控件摘要（SSE 展示前 ${sumLines} 条；可调 MOBILE_STEP_HIERARCHY_LOG_LINES）:\n${summarizePageXml(xml, sumLines)}\n`,
          );
        } catch (e) {
          log(
            `[mobile] 保存本步 XML 失败 (${id}): ${e instanceof Error ? e.message : String(e)}\n`,
          );
        }
      }
      await screenshotLoopRef.current?.captureOnce();
    } catch (e) {
      if (e instanceof Error && e.message === TASK_CANCELLED_MSG) {
        throw e;
      }
      setStep(id, "error");
      if (session) {
        await appendImportantLogcat(session, log, `步骤 ${id} 失败`);
      }
      throw e;
    } finally {
      screenshotLoopRef.current?.resume();
    }
  };

  emitSteps();
  log(`[mobile] job=${jobId} 搜索词=${JSON.stringify(searchQuery)}\n`);

  try {
    await run("connect", async () => {
      if (shouldStop()) throw new Error("任务已取消");
      const caps: Record<string, unknown> = {
        platformName: "Android",
        "appium:automationName": "UiAutomator2",
        "appium:deviceName": "Android",
        "appium:noReset": true,
        "appium:dontStopAppOnReset": true,
        "appium:newCommandTimeout": 300,
        "appium:disableWindowAnimation": true,
      };
      const udid = mobileDeviceUdid();
      if (udid) caps["appium:udid"] = udid;
      const act = mobileDouyinActivity();
      const pkg = mobileDouyinPackage();
      if (act) {
        caps["appium:appPackage"] = pkg;
        caps["appium:appActivity"] = act;
      }

      log(
        `[mobile] 连接 Appium http://${mobileAppiumHostname()}:${mobileAppiumPort()}${mobileAppiumPath()} udid=${udid ?? "(默认)"}\n`,
      );
      session = await remote({
        hostname: mobileAppiumHostname(),
        port: mobileAppiumPort(),
        path: mobileAppiumPath(),
        logLevel: "warn",
        connectionRetryTimeout: 120_000,
        capabilities: caps,
      });
      await applySessionPerformanceSettings(session);

      screenshotLoopRef.current = startScreenshotLoop(
        () => session,
        (b64) => onPayload({ type: "frame", pngBase64: b64 }),
        shouldStop,
      );
      await appendImportantLogcat(session, log, "Appium 会话已建立");
    });

    if (!session) throw new Error("Appium 会话未创建");

    const d = session;

    await run("activate_app", async () => {
      const pkg = mobileDouyinPackage();
      const act = mobileDouyinActivity();
      log(`[mobile] activateApp ${pkg}${act ? ` / ${act}` : ""}\n`);
      await activateDouyin(d, pkg, act);
      await interruptiblePause(d, 1200, shouldStop);
    });

    await run("mall_tab", async () => {
      // 如果 app 上次停在搜索结果页，底部导航栏不显示，需先返回主页
      // 连按几次 back 直到底部「商城」Tab 出现，或达到上限
      const mallTabSelectors = [
        'android=new UiSelector().text("商城")',
        'android=new UiSelector().textContains("商城")',
        'android=new UiSelector().descriptionContains("商城")',
        '//*[@text="商城"]',
      ];
      const isMallTabVisible = async (): Promise<boolean> => {
        for (const sel of mallTabSelectors) {
          try {
            const el = await d.$(sel);
            if (await el.isDisplayed()) return true;
          } catch { /* not found */ }
        }
        return false;
      };
      if (!(await isMallTabVisible())) {
        log("[mobile] 底部商城Tab不可见（可能停留在子页面），尝试连按返回键回到主页…\n");
        for (let i = 0; i < 5; i++) {
          throwIfStop(shouldStop);
          try { await d.back(); } catch { /* ignore */ }
          await interruptiblePause(d, 600, shouldStop);
          if (await isMallTabVisible()) {
            log(`[mobile] 第 ${i + 1} 次返回后商城Tab已出现\n`);
            break;
          }
        }
      }
      await tryClickOne(d, mallTabSelectors, log, "商城Tab", shouldStop);
      await interruptiblePause(d, 600, shouldStop);
    });

    await run("open_search", async () => {
      await tryClickOne(
        d,
        [
          'android=new UiSelector().descriptionContains("搜索")',
          'android=new UiSelector().textContains("搜索")',
          '//*[contains(@content-desc,"搜索")]',
          '//*[contains(@text,"搜索")]',
        ],
        log,
        "搜索入口",
        shouldStop,
      );
      await interruptiblePause(d, 500, shouldStop);
    });

    await run("input_query", async () => {
      const primary = d.$(
        'android=new UiSelector().className("android.widget.EditText").focused(true)',
      );
      let typed = false;
      try {
        await waitDisplayedWithCancel(primary, d, 3000, shouldStop);
        await primary.setValue(searchQuery);
        typed = true;
        log(`[mobile] 已在聚焦 EditText 输入: ${searchQuery}\n`);
      } catch (e) {
        if (e instanceof Error && e.message === TASK_CANCELLED_MSG) throw e;
        /* fall through */
      }
      if (!typed) {
        throwIfStop(shouldStop);
        const one = d.$(
          'android=new UiSelector().className("android.widget.EditText")',
        );
        await waitDisplayedWithCancel(one, d, 4000, shouldStop);
        await one.click();
        await one.setValue(searchQuery);
        typed = true;
        log(`[mobile] 已在主搜索框输入: ${searchQuery}\n`);
      }
      await interruptiblePause(d, 300, shouldStop);
    });

    await run("submit_search", async () => {
      try {
        await d.pressKeyCode(66);
        log("[mobile] 已发送 KEYCODE_ENTER(66)\n");
      } catch (e) {
        log(`[mobile] pressKeyCode 失败，尝试点击「搜索」按钮: ${e}\n`);
        await tryClickOne(
          d,
          [
            'android=new UiSelector().text("搜索")',
            'android=new UiSelector().descriptionContains("搜索")',
            '//*[@text="搜索"]',
          ],
          log,
          "搜索按钮",
          shouldStop,
        );
      }
      await interruptiblePause(d, 1500, shouldStop);
    });

    await run("wait_results", async () => {
      await interruptiblePause(d, 1000, shouldStop);
    });

    await run("search_product_tab", async () => {
      await tryClickOne(
        d,
        [
          'android=new UiSelector().text("商品")',
          'android=new UiSelector().textMatches("^商品$")',
          '//android.widget.TextView[@text="商品"]',
          '//*[@text="商品" and @clickable="true"]',
          '//*[@text="商品" and @focused="false"]',
          'android=new UiSelector().descriptionContains("商品")',
        ],
        log,
        "搜索结果-商品Tab",
        shouldStop,
      );
      await interruptiblePause(d, 800, shouldStop);
      await tryDismissMallSearchPopups(d, log, shouldStop);
      await interruptiblePause(d, 400, shouldStop);
    });

    let listItems: MobileProductItem[] = [];
    await run("parse_products", async () => {
      try {
        await d.updateSettings({ ignoreUnimportantViews: true });
      } catch {
        /* ignore */
      }
      // 抖音结果是双列瀑布流，单屏控件树只含 ~3 张卡（其余被 RecyclerView 回收），
      // 必须边下滑边累积去重，否则永远只解析到 3 条。
      const passes = mobileParseScrollPasses();
      const seenKeys = new Set<string>();
      const acc: MobileProductItem[] = [];
      const mergeFromCurrentScreen = async (): Promise<number> => {
        throwIfStop(shouldStop);
        const xml = await d.getPageSource();
        let added = 0;
        for (const p of parseProductsFromPageSource(xml)) {
          const key = p.title ?? p.price ?? "";
          if (!key || seenKeys.has(key)) continue;
          seenKeys.add(key);
          acc.push(p);
          added++;
        }
        return added;
      };

      for (let i = 0; i <= passes; i++) {
        const added = await mergeFromCurrentScreen();
        log(
          `[mobile] 解析第 ${i + 1}/${passes + 1} 屏：本屏新增 ${added} 条，累计 ${acc.length} 条\n`,
        );
        onPayload({ type: "products", items: [...acc] });
        if (i < passes) {
          await swipeResultsUp(d);
          await interruptiblePause(d, 900, shouldStop);
        }
      }
      listItems = acc;
      log(`[mobile] 滚动累积共解析到 ${listItems.length} 条商品线索\n`);
    });

    await run("random_click", async () => {
      throwIfStop(shouldStop);
      await tryDismissMallSearchPopups(d, log, shouldStop);
      await interruptiblePause(d, 400, shouldStop);

      const clickXpaths = [
        // 抖音 38.x：通过商品标题 content-desc 找到卡片（最可靠）
        '//androidx.recyclerview.widget.RecyclerView[@resource-id="com.ss.android.ugc.aweme:id/e-k"]//android.view.ViewGroup[@focusable="true" and string-length(@content-desc)>8][1]',
        // 兜底 text 含价格符号（旧版抖音 / 部分页面）
        '//*[contains(@text,"¥")]',
        '//*[contains(@text,"￥")]',
        '//*[contains(@content-desc,"¥")]',
        '//*[contains(@content-desc,"￥")]',
        '//*[contains(@text,"元")]',
        '//*[contains(@text,"人付款")]',
        '//*[contains(@text,"已售")]',
        '//*[contains(@content-desc,"人付款")]',
      ];

      const tryAllPriceXpaths = async (): Promise<boolean> => {
        for (const xpath of clickXpaths) {
          throwIfStop(shouldStop);
          try {
            const chain = d.$$(xpath);
            const n = await chain.length;
            if (n === 0) continue;
            await chain[0]!.click();
            log(`[mobile] 点击第一个匹配 (${xpath})，共 ${n} 个候选\n`);
            return true;
          } catch {
            /* next */
          }
        }
        return false;
      };

      const afterFirstCardClick = async () => {
        log("[mobile] 已进入首卡，尝试上滑屏幕/列表 2 次…\n");
        await interruptiblePause(d, 600, shouldStop);
        for (let i = 0; i < 2; i++) {
          throwIfStop(shouldStop);
          await swipeResultsUp(d);
          await interruptiblePause(d, 500, shouldStop);
        }
      };

      if (await tryAllPriceXpaths()) {
        await afterFirstCardClick();
        return;
      }

      for (const item of listItems) {
        const needleRaw = item.price?.trim();
        if (!needleRaw) continue;
        const needle = xpathSafeFragment(needleRaw);
        try {
          const elByFull = d.$(`//*[contains(@text,"${needle}")]`);
          if (await elByFull.isDisplayed()) {
            await elByFull.click();
            log(`[mobile] 按解析价格点击首个匹配(全文): ${needleRaw}\n`);
            await afterFirstCardClick();
            return;
          }
        } catch {
          /* next */
        }
        const digits = needleRaw.replace(/[^\d.]/g, "");
        if (digits.length >= 1) {
          try {
            const safeDig = xpathSafeFragment(digits);
            const elDig = d.$(`//*[contains(@text,"${safeDig}")]`);
            if (await elDig.isDisplayed()) {
              await elDig.click();
              log(`[mobile] 按首个数字片段点击: ${digits}\n`);
              await afterFirstCardClick();
              return;
            }
          } catch {
            /* next */
          }
        }
      }

      try {
        await d.updateSettings({ ignoreUnimportantViews: false });
        await interruptiblePause(d, 500, shouldStop);
      } catch {
        /* ignore */
      }
      if (await tryAllPriceXpaths()) {
        await afterFirstCardClick();
        return;
      }

      for (let s = 0; s < 2; s++) {
        throwIfStop(shouldStop);
        await swipeResultsUp(d);
        await interruptiblePause(d, 700, shouldStop);
        if (await tryAllPriceXpaths()) {
          await afterFirstCardClick();
          return;
        }
      }

      if (await tryClickListRowFallback(d, log)) {
        await afterFirstCardClick();
        return;
      }

      // 坐标兜底：从 pageSource 提取商品卡 FrameLayout 的中心坐标，直接 tap
      // 适用于抖音 38.x 商品卡 clickable=false 但坐标可点击的情况
      try {
        const xmlForTap = await d.getPageSource();
        const centers = extractProductCardCenters(xmlForTap);
        if (centers.length > 0) {
          const card = centers[0]!;
          log(`[mobile] 坐标兜底 tap 第一张商品卡: bounds=${card.bounds} center=(${card.x},${card.y})\n`);
          await d.touchAction({ action: "tap", x: card.x, y: card.y });
          await afterFirstCardClick();
          return;
        }
      } catch (tapErr) {
        log(`[mobile] 坐标兜底 tap 失败: ${tapErr instanceof Error ? tapErr.message : String(tapErr)}\n`);
      }

      const probes = await probeClickSelectors(d);
      const diag = await capturePageDiagnostics(d, repoRoot, jobId, "random_click", {
        probes,
        parsedProducts: listItems,
      });
      log(
        `[mobile] 诊断: 全页 ${diag.pageSourceRelPath} · 列表片段 ${diag.listRegionRelPath ?? "—"}\n`,
      );
      log(`${diag.elementPreview}\n`);
      const err = new Error(
        "当前屏未点到商品（已尝试价格 XPath / 上滑刷新 / RecyclerView 兜底）。请用 error-random_click.xml 在 Appium Inspector 中校准列表。",
      );
      throw Object.assign(err, {
        pageSourceRelPath: diag.pageSourceRelPath,
        listRegionRelPath: diag.listRegionRelPath,
        elementPreview: diag.elementPreview,
      });
    });

    await run("parse_after_click", async () => {
      throwIfStop(shouldStop);
      const xml2 = await d.getPageSource();
      const after = parseProductsFromPageSource(xml2);
      // 点击后多在商品详情页，解析结果较少；合并进列表累积结果而非覆盖，
      // 否则 UI 表格会从几十条掉回个位数。
      const merged = [...listItems];
      const seen = new Set(listItems.map((p) => p.title ?? p.price ?? ""));
      for (const p of after) {
        const key = p.title ?? p.price ?? "";
        if (!key || seen.has(key)) continue;
        seen.add(key);
        merged.push(p);
      }
      onPayload({ type: "products", items: merged });
      log(
        `[mobile] 点击后解析 ${after.length} 条，合并后共 ${merged.length} 条\n`,
      );
    });

    onPayload({ type: "end", ok: true });
    log("[mobile] 流程正常结束\n");
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg === TASK_CANCELLED_MSG) {
      log("[mobile] 已按请求停止\n");
      onPayload({ type: "end", ok: false });
      return;
    }
    const stepId = (MOBILE_MALL_DEMO_STEP_DEFS.find(
      (s) => steps[s.id]?.status === "error",
    )?.id ??
      MOBILE_MALL_DEMO_STEP_DEFS.find((s) => steps[s.id]?.status === "running")
        ?.id ??
      "connect") as MobileStepId;
    const errExtra =
      err && typeof err === "object"
        ? {
            elementPreview:
              "elementPreview" in err &&
              typeof (err as { elementPreview?: unknown }).elementPreview ===
                "string"
                ? (err as { elementPreview: string }).elementPreview
                : undefined,
            pageSourceRelPath:
              "pageSourceRelPath" in err &&
              typeof (err as { pageSourceRelPath?: unknown })
                .pageSourceRelPath === "string"
                ? (err as { pageSourceRelPath: string }).pageSourceRelPath
                : undefined,
            listRegionRelPath:
              "listRegionRelPath" in err &&
              typeof (err as { listRegionRelPath?: unknown })
                .listRegionRelPath === "string"
                ? (err as { listRegionRelPath: string }).listRegionRelPath
                : undefined,
          }
        : undefined;
    const art = await failWithArtifacts(err, stepId, errExtra);
    onPayload({
      type: "error",
      message: art.message,
      stack: art.stack,
      stepId,
      screenshotRelPath: art.screenshotRelPath,
      screenshotPngBase64: art.screenshotPngBase64,
      pageSourceRelPath: art.pageSourceRelPath,
      elementPreview: art.elementPreview,
      listRegionRelPath: art.listRegionRelPath,
      locationHint: parseStackLocation(art.stack),
    });
    if (art.elementPreview) {
      log(`[mobile] 报错诊断:\n${art.elementPreview}\n`);
    }
    onPayload({ type: "end", ok: false });
    log(`[mobile] 失败: ${art.message}\n`);
  } finally {
    screenshotLoopRef.current?.stop();
    screenshotLoopRef.current = null;
    if (session) {
      try {
        await session.deleteSession();
      } catch {
        /* ignore */
      }
      session = undefined;
    }
  }
}
