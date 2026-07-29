/**
 * Live probe: product detail → scroll to shop → enter store → share → parse shop id from redirect.
 * Writes redacted evidence under .data/shop-share-probe/ (no full clipboard / Location).
 */
import { remote } from "webdriverio";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import {
  mobileAppiumHostname,
  mobileAppiumPath,
  mobileAppiumPort,
  mobileDeviceUdid,
  mobileDouyinPackage,
} from "../src/mobile/config.ts";
import { extractProductCards } from "../src/mobile/parse-products.ts";
import { titleSimilarity } from "../src/features/competitor-monitor/adapters/douyin-app/variant-match.ts";
import {
  decodeClipboardPayload,
  extractShortUrlFromClipboard,
  fetchFirstHopLocation,
} from "../src/features/competitor-monitor/adapters/douyin-app/identity.ts";

const outDir = ".data/shop-share-probe";
mkdirSync(outDir, { recursive: true });
const title = "暗黑兔兔玩偶毛绒包挂件恶霸";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function clickFirst(driver, sels) {
  for (const s of sels) {
    try {
      const el = await driver.$(s);
      if (await el.isDisplayed()) {
        await el.click();
        return true;
      }
    } catch {
      /* next */
    }
  }
  return false;
}

async function first(driver, sels) {
  for (const s of sels) {
    try {
      const el = await driver.$(s);
      if (await el.isDisplayed()) return el;
    } catch {
      /* next */
    }
  }
  return null;
}

async function snap(driver, name) {
  writeFileSync(join(outDir, `${name}.png`), Buffer.from(await driver.takeScreenshot(), "base64"));
  writeFileSync(join(outDir, `${name}.xml`), await driver.getPageSource());
  console.log("snap", name, await driver.getCurrentActivity());
}

async function tap(driver, x, y) {
  await driver
    .action("pointer", { parameters: { pointerType: "touch" } })
    .move({ x, y })
    .down()
    .pause(80)
    .up()
    .perform();
}

async function scrollUp(driver, from = 0.72, to = 0.45) {
  const { width, height } = await driver.getWindowRect();
  const x = Math.round(width / 2);
  await driver
    .action("pointer", { parameters: { pointerType: "touch" } })
    .move({ x, y: Math.round(height * from) })
    .down()
    .pause(60)
    .move({ x, y: Math.round(height * to), duration: 400 })
    .up()
    .perform();
  await sleep(800);
}

function redactLocation(loc) {
  if (!loc) return null;
  try {
    const u = new URL(loc);
    const keys = [...u.searchParams.keys()];
    const interesting = keys.filter((k) => /shop|store|seller|author|uid|sec/i.test(k));
    const params = {};
    for (const k of interesting) {
      const v = u.searchParams.get(k) ?? "";
      params[k] = /^\d+$/.test(v) ? v : v.length > 24 ? `${v.slice(0, 12)}…(${v.length})` : v;
    }
    const pathIds = [...u.pathname.matchAll(/(\d{8,})/g)].map((m) => m[1]);
    return {
      host: u.host,
      path: u.pathname.slice(0, 100),
      interestingParams: params,
      pathIds: pathIds.slice(0, 5),
      allKeys: keys.slice(0, 50),
    };
  } catch {
    return { rawLen: loc.length, preview: loc.slice(0, 120) };
  }
}

function collectShopCandidates(location) {
  const out = [];
  if (!location) return out;
  try {
    const u = new URL(location);
    const consider = (k, v) => {
      if (!v) return;
      if (!/shop|store|seller|sec_uid|uid|author/i.test(k)) return;
      out.push({
        key: k,
        valuePreview: /^\d+$/.test(v) ? v : `${v.slice(0, 16)}…len${v.length}`,
      });
    };
    for (const [k, v] of u.searchParams) {
      consider(k, v);
      try {
        const nested = new URL(decodeURIComponent(v));
        for (const [nk, nv] of nested.searchParams) consider(`${k}.${nk}`, nv);
      } catch {
        /* ignore */
      }
      try {
        const obj = JSON.parse(decodeURIComponent(v));
        if (obj && typeof obj === "object") {
          for (const [nk, nv] of Object.entries(obj)) {
            if (typeof nv === "string" || typeof nv === "number") consider(`${k}.${nk}`, String(nv));
          }
        }
      } catch {
        /* ignore */
      }
    }
  } catch {
    /* ignore */
  }
  return out;
}

const driver = await remote({
  hostname: mobileAppiumHostname(),
  port: mobileAppiumPort(),
  path: mobileAppiumPath(),
  logLevel: "warn",
  capabilities: {
    platformName: "Android",
    "appium:automationName": "UiAutomator2",
    "appium:deviceName": "Android",
    "appium:appPackage": mobileDouyinPackage(),
    "appium:noReset": true,
    "appium:dontStopAppOnReset": true,
    "appium:newCommandTimeout": 300,
    ...(mobileDeviceUdid() ? { "appium:udid": mobileDeviceUdid() } : {}),
  },
});

try {
  await driver.execute("mobile: activateApp", { appId: mobileDouyinPackage() });
  await sleep(2000);
  await clickFirst(driver, [
    'android=new UiSelector().text("商城")',
    'android=new UiSelector().descriptionContains("商城")',
  ]);
  await sleep(1000);
  await clickFirst(driver, [
    'android=new UiSelector().descriptionContains("搜索")',
    'android=new UiSelector().textContains("搜索")',
  ]);
  await sleep(800);
  const input = await first(driver, [
    'android=new UiSelector().resourceId("com.ss.android.ugc.aweme:id/et_search_kw")',
    'android=new UiSelector().className("android.widget.EditText")',
  ]);
  if (!input) throw new Error("no input");
  await input.setValue(title);
  await driver.pressKeyCode(66);
  await sleep(2500);
  await clickFirst(driver, ['android=new UiSelector().text("商品")']);
  await sleep(1500);

  const cards = extractProductCards(await driver.getPageSource(), { maxCards: 8 })
    .map((c) => ({ ...c, sim: titleSimilarity(title, c.title ?? "") }))
    .sort((a, b) => b.sim - a.sim);
  console.log(
    "cards",
    cards.slice(0, 4).map((c) => ({ sim: c.sim, t: (c.title || "").slice(0, 28), x: c.x, y: c.y })),
  );
  const best = cards.find((c) => c.sim >= 0.45) ?? cards[0];
  if (!best) throw new Error("no card");
  await tap(driver, best.x, best.y);
  await sleep(2500);
  await snap(driver, "01-detail");

  for (let i = 0; i < 5; i += 1) {
    const xml = await driver.getPageSource();
    if (/进店|进店逛逛/.test(xml)) {
      console.log("shop affordance visible after scrolls", i);
      break;
    }
    await scrollUp(driver, 0.75, 0.5);
  }
  await snap(driver, "02-detail-scrolled");

  const xml2 = await driver.getPageSource();
  writeFileSync(
    join(outDir, "02-shopish.txt"),
    [...xml2.matchAll(/(?:text|content-desc)="([^"]{0,40})"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/g)]
      .map((m) => `${m[1].replace(/[\u200b-\u200d]/g, "").slice(0, 30)} @${m[2]},${m[3]}`)
      .filter((s) => /进店|店|粉丝|人逛过|关注/.test(s))
      .slice(0, 50)
      .join("\n"),
  );

  // Click bottom-bar 进店 (house icon + text), not a guessed avatar coordinate.
  const enterHit = [...xml2.matchAll(
    /(?:text|content-desc)="进店"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"|bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"[^>]*(?:text|content-desc)="进店"/g,
  )][0];
  let entered = false;
  if (enterHit) {
    const x1 = Number(enterHit[1] ?? enterHit[5]);
    const y1 = Number(enterHit[2] ?? enterHit[6]);
    const x2 = Number(enterHit[3] ?? enterHit[7]);
    const y2 = Number(enterHit[4] ?? enterHit[8]);
    const cx = Math.round((x1 + x2) / 2);
    const cy = Math.round((y1 + y2) / 2);
    console.log("tap 进店 center", { cx, cy, bounds: `[${x1},${y1}][${x2},${y2}]` });
    await tap(driver, cx, cy);
    await sleep(2500);
  } else {
    await clickFirst(driver, [
      'android=new UiSelector().text("进店")',
      'android=new UiSelector().text("进店逛逛")',
      'android=new UiSelector().descriptionContains("进店")',
    ]);
    await sleep(2500);
  }
  for (let i = 0; i < 10; i += 1) {
    const act = await driver.getCurrentActivity();
    entered = /ECStore|StoreActivity|shop|Shop/i.test(act);
    if (entered) break;
    await sleep(400);
  }
  console.log("entered store?", entered, await driver.getCurrentActivity());
  await snap(driver, "03-store");

  if (!entered) {
    // Fallback: scroll mid-page for shop card / avatar then tap
    for (let i = 0; i < 6; i += 1) await scrollUp(driver, 0.7, 0.45);
    await snap(driver, "03b-detail-more-scroll");
    const xml3 = await driver.getPageSource();
    writeFileSync(
      join(outDir, "03b-shopish.txt"),
      [...xml3.matchAll(/(?:text|content-desc)="([^"]{0,50})"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/g)]
        .map((m) => `${m[1].replace(/[\u200b-\u200d]/g, "").slice(0, 40)} @${m[2]},${m[3]}`)
        .filter((s) => /进店|旗舰店|专营店|百货|人逛过|粉丝|关注/.test(s))
        .slice(0, 60)
        .join("\n"),
    );
    await clickFirst(driver, [
      'android=new UiSelector().text("进店")',
      'android=new UiSelector().textContains("进店")',
      'android=new UiSelector().descriptionContains("进店")',
    ]);
    await sleep(2500);
    entered = /ECStore|StoreActivity|shop|Shop/i.test(await driver.getCurrentActivity());
    await snap(driver, "03c-store-retry");
    console.log("retry entered?", entered, await driver.getCurrentActivity());
  }

  // Clear clipboard noise by writing empty if possible — otherwise detect change only.
  const clipBefore = decodeClipboardPayload(await driver.getClipboard().catch(() => ""));
  console.log("clipBefore hasShort", /v\.douyin\.com/i.test(clipBefore));

  let shareOpened = await clickFirst(driver, [
    'android=new UiSelector().descriptionContains("分享")',
    'android=new UiSelector().text("分享")',
    'android=new UiSelector().descriptionContains("更多")',
    'android=new UiSelector().text("更多")',
  ]);
  if (!shareOpened) {
    const { width, height } = await driver.getWindowRect();
    await tap(driver, Math.round(width * 0.93), Math.round(height * 0.07));
    await sleep(800);
  }
  await snap(driver, "04-share-sheet");
  writeFileSync(
    join(outDir, "04-share-labels.txt"),
    [...(await driver.getPageSource()).matchAll(/(?:text|content-desc)="([^"]{1,40})"/g)]
      .map((m) => m[1].replace(/[\u200b-\u200d]/g, ""))
      .filter((t) => /分享|复制|链接|微信|朋友|店铺/.test(t))
      .slice(0, 40)
      .join("\n"),
  );

  let copied = await clickFirst(driver, [
    'android=new UiSelector().text("复制链接")',
    'android=new UiSelector().description("复制链接")',
    'android=new UiSelector().textContains("复制链接")',
  ]);
  if (!copied) {
    await clickFirst(driver, [
      'android=new UiSelector().text("分享")',
      'android=new UiSelector().description("分享")',
    ]);
    await sleep(600);
    await snap(driver, "04b-after-share-btn");
    copied = await clickFirst(driver, [
      'android=new UiSelector().text("复制链接")',
      'android=new UiSelector().textContains("复制链接")',
    ]);
  }
  console.log("copied", copied);
  await sleep(900);
  await snap(driver, "05-after-copy");

  const clipAfter = decodeClipboardPayload(await driver.getClipboard().catch(() => ""));
  const changed = Boolean(clipAfter && clipAfter !== clipBefore);
  const hasShort = /v\.douyin\.com/i.test(clipAfter);
  console.log("clipboard changed", changed, "hasShortUrl", hasShort);

  let location = null;
  let shortUrlHost = null;
  if (hasShort && (changed || entered)) {
    const shortUrl = extractShortUrlFromClipboard(clipAfter);
    shortUrlHost = shortUrl.replace(/https:\/\/v\.douyin\.com\//i, "v.douyin.com/").slice(0, 48);
    location = await fetchFirstHopLocation(shortUrl);
  }

  const payload = {
    entered,
    activity: await driver.getCurrentActivity(),
    clipboardChanged: changed,
    hasShort,
    shortUrlHost,
    locationRedacted: redactLocation(location),
    shopCandidates: collectShopCandidates(location),
  };
  writeFileSync(join(outDir, "result.json"), JSON.stringify(payload, null, 2));
  console.log(JSON.stringify(payload, null, 2));
} finally {
  await driver.deleteSession().catch(() => {});
}
