import fs from "node:fs";
import path from "node:path";
import { remote } from "webdriverio";

const TARGET_DIR = path.resolve("data/review_compare/2026-12-09");
const HOST = process.env.MOBILE_APPIUM_HOST ?? "127.0.0.1";
const PORT = Number(process.env.MOBILE_APPIUM_PORT ?? "4723");
const PKG = process.env.MOBILE_DOUYIN_APP_PACKAGE ?? "com.ss.android.ugc.aweme";

const PRODUCTS = [
  { slug: "01_奶芙小羊抱枕", keyword: "奶芙小羊抱枕", maxShops: 1 },
  { slug: "02_睡衣派对小猪", keyword: "睡衣派对小猪毛绒玩偶", maxShops: 1 },
  { slug: "03_蓝莓小挂件", keyword: "拦霉运蓝莓毛绒挂件", maxShops: 1 },
];

const ONLY_SLUG = process.argv[2] || "";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log("[douyin-review]", ...a);

function decodeXml(s) {
  return String(s || "")
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function parseBounds(b) {
  const m = /\[(\d+),(\d+)\]\[(\d+),(\d+)\]/.exec(b || "");
  if (!m) return null;
  const x1 = Number(m[1]), y1 = Number(m[2]), x2 = Number(m[3]), y2 = Number(m[4]);
  return { x1, y1, x2, y2, cx: Math.round((x1 + x2) / 2), cy: Math.round((y1 + y2) / 2), w: x2 - x1, h: y2 - y1 };
}

function extractElements(xml) {
  const out = [];
  const re = /<[A-Za-z_][\w.]*\b([^>]*?)\/?>/g;
  let m;
  while ((m = re.exec(xml)) !== null) {
    const attrs = m[1] || "";
    const get = (k) => {
      const mm = new RegExp(`${k}="([^"]*)"`).exec(attrs);
      return mm ? decodeXml(mm[1]) : "";
    };
    const text = get("text").trim();
    const desc = get("content-desc").trim();
    const bounds = parseBounds(get("bounds"));
    const cls = get("class");
    const clickable = get("clickable") === "true";
    if (bounds && (text || desc)) {
      out.push({ text, desc, label: text || desc, bounds, cls, clickable });
    }
  }
  return out;
}

async function tap(d, x, y) {
  await d.performActions([
    {
      type: "pointer",
      id: "finger1",
      parameters: { pointerType: "touch" },
      actions: [
        { type: "pointerMove", duration: 0, x: Math.round(x), y: Math.round(y) },
        { type: "pointerDown", button: 0 },
        { type: "pause", duration: 80 },
        { type: "pointerUp", button: 0 },
      ],
    },
  ]);
  await d.releaseActions();
}

async function swipeUp(d, ratioStart = 0.78, ratioEnd = 0.25, duration = 450) {
  const { width, height } = await d.getWindowSize();
  const x = Math.round(width * 0.5);
  await d.performActions([
    {
      type: "pointer",
      id: "finger1",
      parameters: { pointerType: "touch" },
      actions: [
        { type: "pointerMove", duration: 0, x, y: Math.round(height * ratioStart) },
        { type: "pointerDown", button: 0 },
        { type: "pointerMove", duration, x, y: Math.round(height * ratioEnd) },
        { type: "pointerUp", button: 0 },
      ],
    },
  ]);
  await d.releaseActions();
}

async function clickFirst(d, selectors, label, timeout = 4000) {
  for (const sel of selectors) {
    try {
      const el = await d.$(sel);
      await el.waitForDisplayed({ timeout });
      await el.click();
      log(`点击「${label}」成功`);
      return true;
    } catch {}
  }
  return false;
}

async function dismissPopups(d) {
  const sels = [
    'android=new UiSelector().text("知道了")',
    'android=new UiSelector().text("我知道了")',
    'android=new UiSelector().text("以后再说")',
    'android=new UiSelector().text("暂不")',
    '//*[contains(@content-desc,"关闭") and @clickable="true"]',
  ];
  for (let i = 0; i < 2; i++) {
    const ok = await clickFirst(d, sels, "关闭弹窗", 700);
    if (!ok) break;
    await sleep(400);
  }
}

async function goToMallAndSearch(d, keyword) {
  const mallSels = [
    'android=new UiSelector().text("商城")',
    'android=new UiSelector().descriptionContains("商城")',
  ];
  const isMallVisible = async () => {
    for (const s of mallSels) {
      try { if (await (await d.$(s)).isDisplayed()) return true; } catch {}
    }
    return false;
  };
  for (let i = 0; i < 7 && !(await isMallVisible()); i++) {
    try { await d.back(); } catch {}
    await sleep(600);
  }
  await clickFirst(d, mallSels, "商城Tab", 4000);
  await sleep(1200);
  await dismissPopups(d);

  let clickedSearch = await clickFirst(d, [
    'android=new UiSelector().descriptionContains("搜索")',
    'android=new UiSelector().textContains("搜索")',
    '//*[contains(@content-desc,"搜索")]',
    '//*[contains(@resource-id,"search")]',
  ], "搜索框", 3000);
  if (!clickedSearch) {
    const { width, height } = await d.getWindowSize();
    log("尝试点击商城顶部搜索栏坐标…");
    await tap(d, width * 0.42, height * 0.085);
  }
  await sleep(900);

  let typed = false;
  for (let attempt = 0; attempt < 2 && !typed; attempt++) {
    try {
      const focused = await d.$('android=new UiSelector().className("android.widget.EditText").focused(true)');
      await focused.waitForDisplayed({ timeout: 2000 });
      await focused.setValue(keyword);
      typed = true;
      break;
    } catch {}
    try {
      const box = await d.$('android=new UiSelector().className("android.widget.EditText")');
      await box.waitForDisplayed({ timeout: 2500 });
      await box.click();
      await box.setValue(keyword);
      typed = true;
      break;
    } catch {
      const { width, height } = await d.getWindowSize();
      await tap(d, width * 0.42, height * 0.085);
      await sleep(800);
    }
  }
  if (!typed) {
    fs.mkdirSync("logs/mobile-crawl", { recursive: true });
    fs.writeFileSync("logs/mobile-crawl/debug_search.xml", await d.getPageSource(), "utf8");
    await saveShot(d, "logs/mobile-crawl/debug_search.png");
    throw new Error("未能打开抖音商城搜索输入框，已保存 debug_search.png/xml");
  }
  log("已输入搜索词:", keyword);
  await sleep(400);
  try {
    await d.pressKeyCode(66);
  } catch {
    await clickFirst(d, ['android=new UiSelector().text("搜索")'], "搜索按钮", 2500);
  }
  await sleep(2200);

  await clickFirst(d, [
    'android=new UiSelector().text("商品")',
    '//android.widget.TextView[@text="商品"]',
  ], "商品Tab", 3500);
  await sleep(1400);
  await dismissPopups(d);

  // Sort by 销量 so top-reviewed competitor listings appear first!
  await clickFirst(d, [
    'android=new UiSelector().text("销量")',
    '//android.widget.TextView[@text="销量"]',
  ], "销量排序", 2500);
  await sleep(1600);
  await dismissPopups(d);
}

function findProductCards(xml, screenH) {
  const els = extractElements(xml);
  const soldEls = els.filter((e) => /(?:已售|人付款|人购买)/.test(e.label));
  const cards = [];
  const seen = new Set();
  for (const el of els) {
    const t = el.label;
    if (
      t.length >= 10 &&
      t.length <= 160 &&
      el.bounds.y1 > Math.round(screenH * 0.24) &&
      el.bounds.y2 < Math.round(screenH * 0.80) &&
      !/抱抱玩具屋|广告|筛选|综合|销量|价格|商城|发现|直播中|未点赞|喜欢|评论|按钮/.test(t) &&
      !/^(?:全店)?已售|^[¥￥]\d/.test(t)
    ) {
      const key = `${Math.round(el.bounds.cx / 250)}_${Math.round(el.bounds.cy / 300)}`;
      if (!seen.has(key)) {
        seen.add(key);
        // Check if there's an 已售 label in the same column below this title
        const nearbySold = soldEls.find(
          (s) => Math.abs(s.bounds.cx - el.bounds.cx) < 350 && s.bounds.y1 >= el.bounds.y1 && s.bounds.y1 - el.bounds.y2 < 320
        );
        cards.push({
          title: t.slice(0, 60),
          cx: el.bounds.cx,
          cy: el.bounds.cy,
          sold: nearbySold ? nearbySold.label : "",
        });
      }
    }
  }
  // Prefer cards that have an 已售 label
  cards.sort((a, b) => (b.sold ? 1 : 0) - (a.sold ? 1 : 0));
  return cards;
}

function extractProductMeta(xml) {
  const els = extractElements(xml);
  let price = "";
  let shop = "";
  for (const el of els) {
    const t = el.label;
    if (!price) {
      const pm = /(?:券后价|到手价|活动价|秒杀价)?\s*[¥￥]\s*(\d+(?:\.\d{1,2})?)/.exec(t);
      if (pm) price = `¥${pm[1]}`;
    }
    if (!shop && /(?:旗舰店|专卖店|玩具|百货|商行|优选|官方店|礼品|毛绒|玩偶|小铺|家居|文创)/.test(t) && t.length <= 28 && !/[¥￥]/.test(t)) {
      shop = t;
    }
  }
  return { price: price || "抖音商城在售价", shop: shop || "抖音商城同行店" };
}

function extractReviewSnippets(xml) {
  const els = extractElements(xml);
  const texts = [];
  const seen = new Set();
  for (const el of els) {
    const t = el.label.replace(/\s+/g, " ").trim();
    if (
      t.length >= 8 &&
      t.length <= 220 &&
      !/^(商品评价|全部|有图|追评|好评|中评|差评|默认排序|最新|问大家|客服|店铺|购物车|立即购买|领券购买|查看全部|返回|分享|更多)/.test(t) &&
      !/^\d+%好评|^已购|^规格：?$|^共\d+条/.test(t)
    ) {
      if (!seen.has(t)) {
        seen.add(t);
        texts.push(t);
      }
    }
  }
  return texts.slice(0, 4).join(" | ");
}

async function saveShot(d, filePath) {
  const b64 = await d.takeScreenshot();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, Buffer.from(b64, "base64"));
}

async function openReviewsAndCapture(d, slug, shopIdx, outDir, startIdx) {
  const { width, height } = await d.getWindowSize();
  const captured = [];
  let imgIdx = startIdx;

  // Guard 1: Check if we accidentally landed in a Live Room or our own shop!
  let detailXml = await d.getPageSource();
  if (/说点什么|主播讲解中|观众头像/.test(detailXml)) {
    log("检测到进入了直播间，点击关闭退出并跳过");
    await clickFirst(d, ['//*[@content-desc="关闭"]', 'android=new UiSelector().description("关闭")'], "关闭直播间", 1500);
    await sleep(900);
    return { captured: [], nextIdx: startIdx, skippedOwn: true };
  }
  if (detailXml.includes("抱抱玩具屋")) {
    log("检测到自家店铺「抱抱玩具屋」，跳过该商品");
    await d.back();
    await sleep(900);
    return { captured: [], nextIdx: startIdx, skippedOwn: true };
  }
  const meta = extractProductMeta(detailXml);
  log(`进入同行商品详情: ${meta.shop} (${meta.price})`);

  // Swipe up to 2 times so top anchor bar (商品 | 评价 | 详情) definitely appears
  let els = [];
  let topRevTab = null;
  for (let sw = 0; sw < 2; sw++) {
    await swipeUp(d, 0.72, 0.28, 380);
    await sleep(900);
    detailXml = await d.getPageSource();
    els = extractElements(detailXml);
    topRevTab = els.find((e) => e.label === "评价" && e.bounds.y2 < Math.round(height * 0.25));
    if (topRevTab) break;
  }
  if (!topRevTab) {
    log("当前页未找到顶部「评价」锚点（非标准商品详情页），返回跳过");
    await d.back();
    await sleep(900);
    return { captured: [], nextIdx: startIdx, skippedOwn: true };
  }
  log(`点击顶部锚点「评价」@ (${topRevTab.bounds.cx}, ${topRevTab.bounds.cy})`);
  await tap(d, topRevTab.bounds.cx, topRevTab.bounds.cy);
  await sleep(1400);

  // Now the review section is right at the top of the viewport — check if it has reviews!
  detailXml = await d.getPageSource();
  if (/暂无评价/.test(detailXml)) {
    log("该商品暂无评价，返回换下一家同行");
    await d.back();
    await sleep(900);
    return { captured: [], nextIdx: startIdx, skippedOwn: true };
  }
  els = extractElements(detailXml);
  const shopAnchor = els.find((e) => /^(?:进店|店铺推荐)$/.test(e.label));
  const maxRevY = shopAnchor ? shopAnchor.bounds.y1 - 20 : Math.round(height * 0.55);

  const realShopEl = els.find(
    (e) =>
      shopAnchor &&
      Math.abs(e.bounds.cy - shopAnchor.bounds.cy) < 120 &&
      e.bounds.x2 < shopAnchor.bounds.x1 &&
      e.label.length >= 2 &&
      e.label.length <= 24 &&
      !/^\d/.test(e.label)
  );
  if (realShopEl) meta.shop = realShopEl.label;

  // Strictly click ONLY a real review header/button ABOVE 进店/店铺推荐
  const openAllBtn = els.find(
    (e) =>
      /(?:查看全部|全部评价|商品评价|买家评价|评价\s*[（(]?\d+|有图|带图|买家秀)/.test(e.label) &&
      !/好评率|店铺/.test(e.label) &&
      e.bounds.y1 >= Math.round(height * 0.14) &&
      e.bounds.y2 <= maxRevY
  );
  if (!openAllBtn) {
    log("评价区未找到有效展开入口，返回跳过");
    await d.back();
    await sleep(900);
    return { captured: [], nextIdx: startIdx, skippedOwn: true };
  }
  log(`进入完整评价页 (${meta.shop}): "${openAllBtn.label}" @ (${openAllBtn.bounds.cx}, ${openAllBtn.bounds.cy})`);
  await tap(d, openAllBtn.bounds.cx, openAllBtn.bounds.cy);
  await sleep(2500);

  // Guard 2: Only reject if we accidentally entered a live room or shop homepage
  const revPageXml = await d.getPageSource();
  if (/说点什么|主播讲解中|全部商品|商品分类/.test(revPageXml)) {
    log("误入直播间或店铺首页，退出跳过");
    if (/说点什么|主播讲解中/.test(revPageXml)) {
      await clickFirst(d, ['//*[@content-desc="关闭"]'], "关闭直播间", 1500);
    } else {
      await d.back();
    }
    await sleep(900);
    await d.back();
    await sleep(900);
    return { captured: [], nextIdx: startIdx, skippedOwn: true };
  }

  // Click 有图 / 晒图 / 图/视频 filter chip if visible
  const revEls = extractElements(revPageXml);
  const withImgBtn = revEls.find(
    (e) =>
      /(?:有图|图\/视频|带图|晒图|买家秀)/.test(e.label) &&
      e.bounds.y1 > Math.round(height * 0.06) &&
      e.bounds.y2 < Math.round(height * 0.45)
  );
  let activeFilter = "全部评价";
  if (withImgBtn) {
    log(`点击筛选标签: "${withImgBtn.label}"`);
    await tap(d, withImgBtn.bounds.cx, withImgBtn.bounds.cy);
    await sleep(1500);
    activeFilter = withImgBtn.label;
  }

  // Capture 2 clean screens per shop (avoiding duplicate noise)
  for (let p = 0; p < 2; p++) {
    const xml = await d.getPageSource();
    const snippet = extractReviewSnippets(xml);
    const fname = `dy_${String(imgIdx++).padStart(2, "0")}.png`;
    const fpath = path.join(outDir, fname);
    await saveShot(d, fpath);
    log(`已保存截屏: ${fname} | ${snippet.slice(0, 60)}`);
    captured.push({
      shop_name: meta.shop,
      item_price: meta.price,
      sku: `抖音商城同款 #${shopIdx + 1} (${activeFilter})`,
      rating_or_tag: /差评|中评/.test(activeFilter) ? "中差评/有图" : "抖音有图评价",
      content: snippet || "抖音商城同行商品有图评价截屏",
      file: fname,
    });
    if (p < 1) {
      await swipeUp(d, 0.78, 0.25, 450);
      await sleep(1200);
    }
  }

  // Also check if 差评 or 追评 chip is visible after scrolling back up? Skip extra back-scroll to stay fast.
  // Back out of reviews -> back out of product detail -> back to search results
  await d.back();
  await sleep(900);
  await d.back();
  await sleep(1000);

  return { captured, nextIdx: imgIdx };
}

async function main() {
  const existingPath = path.join(TARGET_DIR, "reviews_douyin.json");
  const allResults = fs.existsSync(existingPath)
    ? JSON.parse(fs.readFileSync(existingPath, "utf8"))
    : {};

  const d = await remote({
    hostname: HOST,
    port: PORT,
    path: "/",
    logLevel: "warn",
    connectionRetryTimeout: 120_000,
    capabilities: {
      platformName: "Android",
      "appium:automationName": "UiAutomator2",
      "appium:deviceName": "Android",
      "appium:noReset": true,
      "appium:dontStopAppOnReset": true,
      "appium:skipUnlock": true,
      "appium:skipDeviceInitialization": true,
      "appium:newCommandTimeout": 300,
    },
  });

  try {
    await d.execute("mobile: activateApp", { appId: PKG });
    await sleep(1200);
    await dismissPopups(d);
    const { height } = await d.getWindowSize();

    const list = ONLY_SLUG ? PRODUCTS.filter((p) => p.slug === ONLY_SLUG) : PRODUCTS;
    for (const prod of list) {
      log(`\n========== 开始采集: ${prod.slug} (${prod.keyword}) ==========`);
      const outDir = path.join(TARGET_DIR, prod.slug, "douyin");
      fs.mkdirSync(outDir, { recursive: true });
      await goToMallAndSearch(d, prod.keyword);

      const prodCaptures = [];
      let nextIdx = 1;
      let capturedShops = 0;
      const triedTitles = new Set();

      // Scroll through up to 3 screens of 销量-sorted results until we capture maxShops with real photo reviews
      for (let scrollRound = 0; scrollRound < 3 && capturedShops < prod.maxShops; scrollRound++) {
        if (scrollRound > 0) {
          await swipeUp(d, 0.78, 0.28, 450);
          await sleep(1200);
        }
        const searchXml = await d.getPageSource();
        const cards = findProductCards(searchXml, height).filter((c) => !triedTitles.has(c.title));
        log(`第 ${scrollRound + 1} 屏识别到 ${cards.length} 张中段候选商品卡:`, cards.map((c) => c.title.slice(0, 18)));
        for (let i = 0; i < cards.length && capturedShops < prod.maxShops; i++) {
          const card = cards[i];
          triedTitles.add(card.title);
          log(`点击候选商品: ${card.title.slice(0, 28)} [${card.sold || "无销量标"}] @ (${card.cx}, ${card.cy})`);
          await tap(d, card.cx, card.cy);
          await sleep(2200);
          const res = await openReviewsAndCapture(d, prod.slug, capturedShops, outDir, nextIdx);
          if (!res.skippedOwn && res.captured.length > 0) {
            prodCaptures.push(...res.captured);
            nextIdx = res.nextIdx;
            capturedShops++;
          }
        }
      }

      allResults[prod.slug] = prodCaptures;
      fs.writeFileSync(existingPath, JSON.stringify(allResults, null, 2), "utf8");
      log(`完成 ${prod.slug}，共保存 ${prodCaptures.length} 张抖音评价截屏`);
    }
  } finally {
    await d.deleteSession().catch(() => {});
  }
}

main().catch((e) => {
  console.error("FATAL:", e);
  process.exit(1);
});
