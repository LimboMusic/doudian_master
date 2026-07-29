/**
 * Probe shop identity signals embedded in product-share first-hop Location.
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
import { collectShareLinkLiveFromDriver } from "../src/features/competitor-monitor/adapters/douyin-app/share-collect.ts";
import { fetchFirstHopLocation } from "../src/features/competitor-monitor/adapters/douyin-app/identity.ts";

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

async function tap(driver, x, y) {
  await driver
    .action("pointer", { parameters: { pointerType: "touch" } })
    .move({ x, y })
    .down()
    .pause(80)
    .up()
    .perform();
}

function extractShopSignals(location) {
  const signals = [];
  const add = (source, key, value) => {
    if (value == null || value === "") return;
    const v = String(value);
    if (!/shop|store|seller|author|sec_uid|secuid|mall|uid/i.test(key) && source === "walk") {
      return;
    }
    signals.push({
      source,
      key,
      kind: /^\d{6,}$/.test(v) ? "numeric" : /^MS4wLjABAAAA/i.test(v) ? "sec_uid" : "other",
      preview: /^\d+$/.test(v) ? v : `${v.slice(0, 18)}…len${v.length}`,
    });
  };
  const walk = (obj, prefix, depth = 0) => {
    if (!obj || depth > 8) return;
    if (typeof obj !== "object") return;
    for (const [k, v] of Object.entries(obj)) {
      const path = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === "object") walk(v, path, depth + 1);
      else add("walk", path, v);
    }
  };
  try {
    const u = new URL(location);
    for (const [k, v] of u.searchParams) {
      if (/shop|store|seller|author|sec|mall|uid/i.test(k)) add("query", k, v);
      try {
        walk(JSON.parse(decodeURIComponent(v)), k);
      } catch {
        /* ignore */
      }
      try {
        const nested = new URL(decodeURIComponent(v));
        for (const [nk, nv] of nested.searchParams) {
          if (/shop|store|seller|author|sec|mall|uid/i.test(nk)) add("nestedQuery", `${k}.${nk}`, nv);
          try {
            walk(JSON.parse(decodeURIComponent(nv)), `${k}.${nk}`);
          } catch {
            /* ignore */
          }
        }
      } catch {
        /* ignore */
      }
    }
  } catch {
    /* ignore */
  }
  return signals;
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
  await sleep(1500);
  for (let i = 0; i < 5; i += 1) {
    const a = await driver.getCurrentActivity();
    if (!/ECStore|Store|ProductDetail|detail/i.test(a)) break;
    await driver.pressKeyCode(4);
    await sleep(600);
  }
  await clickFirst(driver, [
    'android=new UiSelector().text("商城")',
    'android=new UiSelector().descriptionContains("商城")',
  ]);
  await sleep(800);
  await clickFirst(driver, [
    'android=new UiSelector().descriptionContains("搜索")',
    'android=new UiSelector().textContains("搜索")',
  ]);
  await sleep(700);
  const input = await first(driver, [
    'android=new UiSelector().resourceId("com.ss.android.ugc.aweme:id/et_search_kw")',
    'android=new UiSelector().className("android.widget.EditText")',
  ]);
  if (!input) throw new Error("no input");
  await input.setValue(title);
  await driver.pressKeyCode(66);
  await sleep(2200);
  await clickFirst(driver, ['android=new UiSelector().text("商品")']);
  await sleep(1200);
  const cards = extractProductCards(await driver.getPageSource(), { maxCards: 6 })
    .map((c) => ({ ...c, sim: titleSimilarity(title, c.title || "") }))
    .sort((a, b) => b.sim - a.sim);
  const best = cards.find((c) => c.sim >= 0.45) ?? cards[0];
  if (!best) throw new Error("no card");
  await tap(driver, best.x, best.y);
  await sleep(2500);

  const identity = await collectShareLinkLiveFromDriver(driver, {
    candidateId: "cand-probe-shop",
    expectedTitle: title,
    mode: "live",
  });
  console.log("identity", identity.identityStatus, identity.productId, identity.shareCode);

  const loc = identity.shareUrl ? await fetchFirstHopLocation(identity.shareUrl) : null;
  const signals = loc ? extractShopSignals(loc) : [];
  const uniq = [];
  const seen = new Set();
  for (const s of signals) {
    const k = `${s.key}:${s.preview}`;
    if (seen.has(k)) continue;
    seen.add(k);
    uniq.push(s);
  }
  const payload = {
    identityStatus: identity.identityStatus,
    productId: identity.productId,
    matchedIdFields: identity.matchedIdFields,
    hostPath: loc ? new URL(loc).host + new URL(loc).pathname.slice(0, 80) : null,
    signals: uniq,
  };
  writeFileSync(join(outDir, "product-share-shop-signals.json"), JSON.stringify(payload, null, 2));
  console.log(JSON.stringify(payload, null, 2));
} finally {
  await driver.deleteSession().catch(() => {});
}
