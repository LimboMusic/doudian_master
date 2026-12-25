// 1688 本地 Playwright 批量「以图搜款」+ 持久化登录审计脚本（零浏览器上传弹窗）
//
// 用法：
//   node tools/1688_audit.mjs --login-only                         # 仅打开窗口扫码登录并持久化 Cookie 到 data/browser_profiles/1688
//   node tools/1688_audit.mjs --img a.jpg --img b.jpg              # 默认无头静默批量以图搜款（不弹前台窗口；需可视化调试时可加 --headed）
//   node tools/1688_audit.mjs --kw "手工钩织小羊挂件 成品"          # 关键词补搜
//   node tools/1688_audit.mjs --out data/reports/1688_out.json     # 指定输出 JSON 路径
//
// 凭证：自动从项目根目录 .env 读取 1688_USERNAME / 1688_PASSWORD（绝不在日志打印密码）
// 持久化目录：data/browser_profiles/1688（首次通过滑块/短信后，后续运行免重登）

import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const ROOT = process.cwd();
const ENV_PATH = path.join(ROOT, ".env");
const PROFILE_DIR = path.join(ROOT, "data", "browser_profiles", "1688");
fs.mkdirSync(PROFILE_DIR, { recursive: true });

function loadEnv(filePath) {
  const env = {};
  if (!fs.existsSync(filePath)) return env;
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const idx = t.indexOf("=");
    if (idx === -1) continue;
    const k = t.slice(0, idx).trim();
    let v = t.slice(idx + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    env[k] = v;
  }
  return env;
}

function parseArgs(argv) {
  const opts = { loginOnly: false, headed: false, images: [], keywords: [], out: "" };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--login-only") opts.loginOnly = true;
    else if (a === "--headed") opts.headed = true;
    else if (a === "--img" && argv[i + 1]) opts.images.push(path.resolve(argv[++i]));
    else if (a === "--kw" && argv[i + 1]) opts.keywords.push(argv[++i]);
    else if (a === "--out" && argv[i + 1]) opts.out = path.resolve(argv[++i]);
  }
  return opts;
}

const env = loadEnv(ENV_PATH);
const USER = env["1688_USERNAME"] || "";
const PASS = env["1688_PASSWORD"] || "";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function isLoggedIn(context) {
  const cookies = await context.cookies(["https://www.1688.com", "https://detail.1688.com"]);
  return cookies.some(
    (c) => (c.name === "__cn_logon__" && c.value === "true") || (c.name === "lid" && Boolean(c.value))
  );
}

async function ensureLogin(context, page, isHeadless = false) {
  if (await isLoggedIn(context)) {
    console.log("[1688] 检测到持久化登录态，跳过登录");
    return true;
  }

  if (isHeadless) {
    console.log("[1688] 无头模式下检测到未登录态，请先运行 `node tools/1688_audit.mjs --login-only` 扫码登录一次。");
    return false;
  }

  console.log("[1688] 未登录，已打开登录页——请直接点击右上角「扫码登录」（手机1688/淘宝/支付宝扫码，不触发密码滑块风控）...");
  await page.goto("https://login.1688.com/member/signin.htm", { waitUntil: "domcontentloaded", timeout: 30000 });
  await sleep(2000);

  // 等待最多 120s 完成登录（含人工过滑块/短信）
  for (let i = 0; i < 60; i++) {
    await sleep(2000);
    if (await isLoggedIn(context)) {
      console.log("[1688] 登录成功并已持久化到", PROFILE_DIR);
      return true;
    }
    const url = page.url();
    if (url.includes("work.1688.com") || url.includes("www.1688.com") || url.includes("member.1688.com")) {
      await sleep(1500);
      if (await isLoggedIn(context)) {
        console.log("[1688] 登录成功，当前 URL:", url);
        return true;
      }
    }
  }
  console.log("[1688] 等待登录超时，当前 URL:", page.url());
  return false;
}

async function extractCards(targetPage, limit = 6) {
  return await targetPage.evaluate((maxItems) => {
    const out = [];
    const seen = new Set();
    const links = Array.from(document.querySelectorAll('a[href*="detail.1688.com/offer/"]'));
    for (const a of links) {
      const m = a.href.match(/offer\/(\d+)\.html/);
      if (!m) continue;
      const offerId = m[1];
      if (seen.has(offerId)) continue;
      const card = a.closest('[class*="offer"], [class*="card"], [class*="item"], li, div') || a.parentElement;
      const text = (card?.innerText || a.innerText || "").replace(/\s+/g, " ").trim();
      if (!text || text.length < 4) continue;
      seen.add(offerId);
      out.push({
        offerId,
        url: `https://detail.1688.com/offer/${offerId}.html`,
        snippet: text.slice(0, 260),
      });
      if (out.length >= maxItems) break;
    }
    return out;
  }, limit);
}

async function imageSearch(context, page, imgPath) {
  if (!fs.existsSync(imgPath)) {
    throw new Error(`图片不存在: ${imgPath}`);
  }
  console.log(`[1688] 以图搜款: ${path.basename(imgPath)}`);
  await page.goto("https://www.1688.com/", { waitUntil: "domcontentloaded", timeout: 30000 });
  await sleep(2500);

  // 精准捕获 air.1688.com 以图搜款 mtop JSONP (getOfferList / yoloCropRegion) 返回的真实同款 offerId
  const apiOffers = [];
  const apiSeen = new Set();
  const attachSniffer = (target) => {
    target.on("response", async (res) => {
      try {
        const u = res.url();
        if (!u.includes("mtop.relationrecommend.wirelessrecommend.recommend") && !u.includes("getOfferList")) return;
        const txt = await res.text();
        if (!txt.includes("yoloCropRegion") && !txt.includes('"OFFER"')) return;
        // 剥离 JSONP 外壳解析 JSON
        const start = txt.indexOf("(");
        const end = txt.lastIndexOf(")");
        if (start !== -1 && end > start) {
          const parsed = JSON.parse(txt.slice(start + 1, end));
          const items =
            parsed?.data?.data?.OFFER?.items ||
            parsed?.data?.data?.offerList ||
            [];
          for (const it of items) {
            const id = String(it.id || it.offerId || it.offer_id || "");
            if (!/^\d{10,15}$/.test(id) || apiSeen.has(id)) continue;
            apiSeen.add(id);
            apiOffers.push({
              offerId: id,
              url: `https://detail.1688.com/offer/${id}.html`,
              snippet: `${it.subject || it.title || ""} | ¥${it.price || it.displayPrice || ""} | ${it.company?.name || it.companyName || ""}`.trim(),
            });
          }
        }
        // 正则兜底（若字段结构变动）
        if (apiOffers.length === 0) {
          for (const m of txt.matchAll(/"(?:offerId|id)"\s*:\s*"?(\d{11,14})"?/g)) {
            const id = m[1];
            if (!apiSeen.has(id)) {
              apiSeen.add(id);
              apiOffers.push({
                offerId: id,
                url: `https://detail.1688.com/offer/${id}.html`,
                snippet: "(air.1688.com 以图搜款接口捕获)",
              });
            }
          }
        }
      } catch {}
    });
  };
  const onNewPage = (np) => attachSniffer(np);
  context.on("page", onNewPage);

  // 定位 1688 首页「以图搜款」文件上传框（accept=".jpg,.jpeg,.png,.bmp,.webp"）
  let resultPage = page;
  const fileInput = page.locator('input[type="file"][accept*=".jpg"], input[type="file"][accept*="image"]').first();
  await fileInput.waitFor({ state: "attached", timeout: 10000 });
  const pagesBefore = new Set(context.pages());
  await fileInput.setInputFiles(imgPath);

  // 等待「已上传1张图」出现，然后点击该浮层内的第二个「搜索」按钮（不是左侧文字搜索按钮）
  const uploadedBadge = page.locator("text=已上传").first();
  await uploadedBadge.waitFor({ state: "visible", timeout: 8000 }).catch(() => {});
  await sleep(1000);

  const imgSearchBtn = uploadedBadge.locator("..").getByText("搜索", { exact: true }).first();
  if (await imgSearchBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
    await imgSearchBtn.click({ force: true });
  } else {
    const exactSearches = page.getByText("搜索", { exact: true });
    const cnt = await exactSearches.count();
    await (cnt >= 2 ? exactSearches.nth(1) : exactSearches.last()).click({ force: true }).catch(() => {});
  }

  // 等待新标签页（air.1688.com / pc-image-search）打开或当前页跳转（最多 15s）
  for (let i = 0; i < 30; i++) {
    await sleep(500);
    const newPages = context.pages().filter((p) => !pagesBefore.has(p));
    if (newPages.length > 0) {
      resultPage = newPages[newPages.length - 1];
      break;
    }
    if (/imageSearch|pc-image-search|air\.1688\.com/.test(page.url())) {
      resultPage = page;
      break;
    }
  }

  await resultPage.waitForLoadState("domcontentloaded", { timeout: 25000 }).catch(() => {});
  await sleep(5500);
  context.off("page", onNewPage);

  let items = apiOffers.slice(0, 6);
  if (items.length === 0) {
    items = await extractCards(resultPage, 6);
  }
  const searchUrl = resultPage.url();
  console.log(`[1688] 以图搜款完成: ${searchUrl.slice(0, 90)} -> 命中 ${items.length} 条`);
  if (resultPage !== page) await resultPage.close().catch(() => {});
  return { searchUrl, items };
}

async function keywordSearch(context, page, query) {
  console.log(`[1688] 关键词搜索: ${query}`);
  await page.goto("https://www.1688.com/", { waitUntil: "domcontentloaded", timeout: 30000 });
  await sleep(2000);
  const input = page.locator('#alisearch-input, input[placeholder*="搜索"], input[name="keywords"]').first();
  await input.waitFor({ state: "visible", timeout: 8000 });
  await input.click();
  await input.fill(query);
  await sleep(300);

  const [newPage] = await Promise.all([
    context.waitForEvent("page", { timeout: 6000 }).catch(() => null),
    input.press("Enter"),
  ]);
  const targetPage = newPage || page;
  await targetPage.waitForLoadState("domcontentloaded", { timeout: 20000 }).catch(() => {});
  await sleep(3500);
  const items = await extractCards(targetPage, 6);
  const searchUrl = targetPage.url();
  if (newPage && newPage !== page) await newPage.close().catch(() => {});
  return { searchUrl, items };
}

async function inspectOffer(page, offerUrl) {
  await page.goto(offerUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
  await sleep(3000);
  return await page.evaluate(() => {
    const title = document.querySelector("h1, .title-text, [class*='title']")?.innerText?.trim() || document.title;
    const body = (document.body?.innerText || "").replace(/\s+/g, " ");
    const priceMatches = body.match(/¥\s*\d+(?:\.\d{1,2})?/g)?.slice(0, 14) || [];
    const shipMatch = body.match(/(?:运费|快递|包邮|送至)[^。；\n]{0,45}/g)?.slice(0, 6) || [];
    const shopMatch =
      body
        .match(/[\u4e00-\u9fa5A-Za-z0-9]{2,20}(?:毛绒玩具|玩具厂|玩具店|商行|工艺品|有限公司|贸易|针织|编织|手作)[\u4e00-\u9fa5A-Za-z0-9]{0,10}/g)
        ?.slice(0, 4) || [];
    const metrics = body.match(/(?:回头率|揽收|履约|好评率|品退|复购|综合服务)[^。；\n]{0,22}/g)?.slice(0, 8) || [];
    const needLogin = body.includes("登录查看全部规格") || body.includes("Session过期");
    return { title: title.slice(0, 120), needLogin, priceMatches, shipMatch, shopMatch, metrics };
  });
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const useHeadless = !opts.loginOnly && !opts.headed;
  const context = await chromium.launchPersistentContext(PROFILE_DIR, {
    channel: "chrome",
    headless: useHeadless,
    viewport: { width: 1366, height: 860 },
  });
  try {
    const page = context.pages()[0] || (await context.newPage());

    const loggedIn = await ensureLogin(context, page, useHeadless);
    if (opts.loginOnly) {
      console.log("[1688] --login-only 完成，loggedIn =", loggedIn);
      return;
    }

    const results = [];
    for (const img of opts.images) {
      try {
        const { searchUrl, items } = await imageSearch(context, page, img);
        const inspected = [];
        for (const h of items.slice(0, 3)) {
          inspected.push({ ...h, detail: await inspectOffer(page, h.url) });
        }
        results.push({ mode: "image", input: img, searchUrl, hitsCount: items.length, inspected });
      } catch (e) {
        results.push({ mode: "image", input: img, error: e.message });
      }
    }

    for (const kw of opts.keywords) {
      try {
        const { searchUrl, items } = await keywordSearch(context, page, kw);
        const inspected = [];
        for (const h of items.slice(0, 3)) {
          inspected.push({ ...h, detail: await inspectOffer(page, h.url) });
        }
        results.push({ mode: "keyword", input: kw, searchUrl, hitsCount: items.length, inspected });
      } catch (e) {
        results.push({ mode: "keyword", input: kw, error: e.message });
      }
    }

    const outPath = opts.out || path.join(ROOT, "data", "reports", "1688_audit_latest.json");
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify({ generatedAt: new Date().toISOString(), loggedIn, results }, null, 2), "utf8");
    console.log("[1688] 全部完成，已写入:", outPath);
  } finally {
    await context.close();
  }
}

main().catch((e) => {
  console.error("[1688] 运行失败:", e);
  process.exit(1);
});
