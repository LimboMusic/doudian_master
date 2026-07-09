/**
 * 探路脚本 2：验证以下路径
 *   搜索结果 → 点商品详情 → 找"进店铺"按钮 → 进店铺主页 → 找评论 → 看最早评论时间
 *
 * 关键修复：旧脚本用 content-desc 找商品卡片，但卡片本身 clickable=true 且无 content-desc。
 * 新方法：找所有 clickable FrameLayout，按 y 坐标过滤（跳过 y<900 的导航栏元素）。
 *
 * 用法：MOBILE_UDID=4cc03910 node scripts/probe-shop-nav.mjs 玩偶
 */
import fs from "node:fs";
import path from "node:path";
import { remote } from "webdriverio";

const QUERY = process.argv.slice(2).join(" ").trim() || "玩偶";
const HOST = process.env.MOBILE_APPIUM_HOST ?? "127.0.0.1";
const PORT = Number(process.env.MOBILE_APPIUM_PORT ?? "4723");
const UDID = (process.env.MOBILE_UDID ?? "").trim() || undefined;
const PKG = "com.ss.android.ugc.aweme";

const OUT = path.resolve(".data/probe-shop-nav");
fs.mkdirSync(OUT, { recursive: true });

const log = (...a) => console.log("[probe-shop-nav]", ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function dump(d, name) {
  const xml = await d.getPageSource();
  const p = path.join(OUT, `${name}.xml`);
  fs.writeFileSync(p, xml, "utf8");
  log(`落盘 → ${p}  (${xml.length} bytes)`);
  return xml;
}

async function tap(d, x, y, label) {
  await d.action("pointer")
    .move({ x, y })
    .down()
    .pause(80)
    .up()
    .perform();
  log(`点击(${x},${y}) 「${label}」`);
  await sleep(1500);
}

/**
 * 解析 XML，找商品卡片（4列网格，每个卡片约 w=314 h=370）：
 * - FrameLayout clickable=true
 * - h > 200（排除小芯片）、200 < w < 800（排除全屏容器 w=1440 和列表行 w=1320）
 * bounds 属性可出现在 clickable 之前或之后，需扫描整个开标签
 */
function findFirstProductCard(xml) {
  const elementPattern = /<android\.widget\.FrameLayout[^>]*>/g;
  let m;
  while ((m = elementPattern.exec(xml)) !== null) {
    const el = m[0];
    if (!el.includes('clickable="true"')) continue;
    const boundsM = el.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
    if (!boundsM) continue;
    const x1 = parseInt(boundsM[1]), y1 = parseInt(boundsM[2]);
    const x2 = parseInt(boundsM[3]), y2 = parseInt(boundsM[4]);
    const w = x2 - x1, h = y2 - y1;
    if (h > 200 && w > 200 && w < 800) {
      return { cx: Math.round((x1 + x2) / 2), cy: Math.round((y1 + y2) / 2), bounds: `[${x1},${y1}][${x2},${y2}]`, w, h };
    }
  }
  return null;
}

/** 找 content-desc 含指定关键词的元素，返回中心点 */
function findByDesc(xml, keyword) {
  const pattern = new RegExp(
    `<[^>]+content-desc="[^"]*${keyword}[^"]*"[^>]+bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"`,
    "i"
  );
  const m = xml.match(pattern);
  if (!m) return null;
  const x1 = parseInt(m[1]), y1 = parseInt(m[2]), x2 = parseInt(m[3]), y2 = parseInt(m[4]);
  return { cx: Math.round((x1 + x2) / 2), cy: Math.round((y1 + y2) / 2) };
}

/** 找 text 含关键词的元素 */
function findByText(xml, keyword) {
  const pattern = new RegExp(
    `<[^>]+text="[^"]*${keyword}[^"]*"[^>]+bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"`,
    "i"
  );
  const m = xml.match(pattern);
  if (!m) return null;
  const x1 = parseInt(m[1]), y1 = parseInt(m[2]), x2 = parseInt(m[3]), y2 = parseInt(m[4]);
  return { cx: Math.round((x1 + x2) / 2), cy: Math.round((y1 + y2) / 2) };
}

/** 提取 XML 里所有 content-desc（过滤数字滚轮） */
function extractDescs(xml) {
  const all = [];
  const pattern = /content-desc="([^"]{5,})"/g;
  let m;
  while ((m = pattern.exec(xml)) !== null) {
    const v = m[1];
    if (!/^[0-9\n]+$/.test(v)) all.push(v);
  }
  return all;
}

/** 提取所有 text 属性 */
function extractTexts(xml) {
  const all = [];
  const pattern = /\btext="([^"]{2,})"/g;
  let m;
  while ((m = pattern.exec(xml)) !== null) {
    if (!/^[0-9\n]+$/.test(m[1])) all.push(m[1]);
  }
  return [...new Set(all)];
}

async function clickOptional(d, sels, label, timeout = 3000) {
  for (const s of sels) {
    try {
      const el = await d.$(s);
      await el.waitForDisplayed({ timeout });
      await el.click();
      log(`点击「${label}」: ${s.slice(0, 60)}`);
      return true;
    } catch {}
  }
  log(`未找到「${label}」`);
  return false;
}

async function main() {
  log(`搜索词="${QUERY}"  产物目录=${OUT}  UDID=${UDID ?? "auto"}`);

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
      "appium:newCommandTimeout": 300,
      "appium:disableWindowAnimation": true,
      ...(UDID ? { "appium:udid": UDID } : {}),
    },
  });

  const { width, height } = await d.getWindowRect();
  log(`屏幕尺寸: ${width}x${height}`);

  try {
    // === 阶段一：搜索到结果页 ===
    log("=== 阶段一：打开搜索结果 ===");

    // 强制停止再启动（避免停在全屏视频）
    try { await d.execute("mobile: terminateApp", { appId: PKG }); } catch {}
    await sleep(800);
    await d.execute("mobile: activateApp", { appId: PKG });
    await sleep(2000);
    await dump(d, "01-app-open");

    // 进商城 Tab
    await clickOptional(d, [
      'android=new UiSelector().text("商城")',
      'android=new UiSelector().descriptionContains("商城")',
    ], "商城Tab", 5000);
    await sleep(1500);

    // 点搜索入口
    await clickOptional(d, [
      'android=new UiSelector().descriptionContains("搜索")',
      'android=new UiSelector().textContains("搜索")',
    ], "搜索入口", 5000);
    await sleep(800);

    // 输入关键词
    try {
      const el = await d.$('android=new UiSelector().className("android.widget.EditText")');
      await el.waitForDisplayed({ timeout: 3000 });
      await el.setValue(QUERY);
      log("输入关键词 OK");
    } catch { log("警告：输入关键词失败"); }
    await sleep(400);

    // 提交搜索
    try { await d.pressKeyCode(66); } catch {
      await clickOptional(d, ['android=new UiSelector().text("搜索")'], "搜索按钮", 2000);
    }
    await sleep(3000);
    let xml = await dump(d, "02-search-result");

    // 切换到商品 Tab（如果存在）
    await clickOptional(d, [
      'android=new UiSelector().text("商品")',
      'android=new UiSelector().text("综合")',
    ], "商品Tab", 2000);
    await sleep(1500);
    xml = await dump(d, "03-product-tab");

    // === 阶段二：点击第一个商品卡片 ===
    log("=== 阶段二：点击第一个商品卡片 ===");
    log("提取到的 content-desc（前10条）:", extractDescs(xml).slice(0, 10));

    const card = findFirstProductCard(xml, 900);
    if (card) {
      log(`找到商品卡片：bounds=${card.bounds}，点击中心点(${card.cx},${card.cy})`);
      await tap(d, card.cx, card.cy, "第一个商品卡片");
    } else {
      log("未找到商品卡片，尝试点击屏幕中央...");
      await tap(d, Math.round(width / 2), Math.round(height * 0.55), "屏幕中央");
    }
    await sleep(2500);
    xml = await dump(d, "04-product-detail");

    // 分析详情页
    log("详情页 content-desc（前20）:", extractDescs(xml).slice(0, 20));
    log("详情页 text（前20）:", extractTexts(xml).slice(0, 20));

    // === 阶段三：找进店铺按钮 ===
    log("=== 阶段三：进店铺 ===");
    const shopKeywords = ["进店", "店铺", "关注店铺", "查看店铺"];
    let shopBtnFound = false;

    for (const kw of shopKeywords) {
      const pt = findByDesc(xml, kw) || findByText(xml, kw);
      if (pt) {
        log(`找到店铺按钮关键词="${kw}"，坐标(${pt.cx},${pt.cy})`);
        await tap(d, pt.cx, pt.cy, kw);
        shopBtnFound = true;
        break;
      }
    }

    if (!shopBtnFound) {
      // 尝试通过 UiSelector 点击
      shopBtnFound = await clickOptional(d, [
        'android=new UiSelector().descriptionContains("进店")',
        'android=new UiSelector().textContains("进店")',
        'android=new UiSelector().descriptionContains("店铺")',
        'android=new UiSelector().textContains("店铺")',
      ], "进店铺", 3000);
    }

    if (!shopBtnFound) {
      log("未找到进店铺按钮，可能需要向上滑动查找店铺信息区域");
      // 轻微向上滑动找店铺名
      await d.action("pointer")
        .move({ x: width / 2, y: height * 0.6 })
        .down().pause(80)
        .move({ x: width / 2, y: height * 0.3, duration: 400 })
        .up().perform();
      await sleep(1000);
      xml = await dump(d, "04b-detail-scrolled");
      log("滑动后 text:", extractTexts(xml).slice(0, 30));
    }

    await sleep(2000);
    xml = await dump(d, "05-shop-page");
    log("店铺页 content-desc（前15）:", extractDescs(xml).slice(0, 15));
    log("店铺页 text（前15）:", extractTexts(xml).slice(0, 15));

    // === 阶段四：找评论入口 ===
    log("=== 阶段四：进评论列表 ===");

    // 先返回商品详情（如果刚才确实进了店铺）
    const commentKeywords = ["评论", "评价", "买家秀"];
    let commentFound = false;

    for (const kw of commentKeywords) {
      const pt = findByDesc(xml, kw) || findByText(xml, kw);
      if (pt) {
        log(`找到评论入口关键词="${kw}"，坐标(${pt.cx},${pt.cy})`);
        await tap(d, pt.cx, pt.cy, kw);
        commentFound = true;
        break;
      }
    }

    if (!commentFound) {
      commentFound = await clickOptional(d, [
        'android=new UiSelector().textContains("评论")',
        'android=new UiSelector().descriptionContains("评论")',
        'android=new UiSelector().textContains("评价")',
      ], "评论入口", 3000);
    }

    await sleep(2000);
    xml = await dump(d, "06-comment-list");
    log("评论页 content-desc（前20）:", extractDescs(xml).slice(0, 20));
    log("评论页 text（前20）:", extractTexts(xml).slice(0, 20));

    // 找时间字段（常见格式：2024-01-15 / 1月15日 / 2024年1月）
    const timeDescs = extractDescs(xml).filter((v) =>
      /\d{4}[-年]\d{1,2}/.test(v) || /\d{1,2}月\d{1,2}日/.test(v) || /\d+天前|\d+小时前/.test(v)
    );
    const timeTexts = extractTexts(xml).filter((v) =>
      /\d{4}[-年]\d{1,2}/.test(v) || /\d{1,2}月\d{1,2}日/.test(v) || /\d+天前|\d+小时前/.test(v)
    );
    log("评论时间字段（desc）:", timeDescs.slice(0, 10));
    log("评论时间字段（text）:", timeTexts.slice(0, 10));

    // 尝试按"最早"排序（找"从旧到新"等按钮）
    const sortKeywords = ["从旧到新", "时间", "最早", "排序"];
    for (const kw of sortKeywords) {
      const pt = findByDesc(xml, kw) || findByText(xml, kw);
      if (pt) {
        log(`找到排序按钮="${kw}"，坐标(${pt.cx},${pt.cy})`);
        await tap(d, pt.cx, pt.cy, kw);
        break;
      }
    }
    await sleep(1500);
    await dump(d, "07-comment-sorted");

    log("=== 探路完成 ===");
    log("产物：", fs.readdirSync(OUT).join(", "));

  } finally {
    try { await d.deleteSession(); } catch {}
  }
}

main().catch((e) => {
  console.error("[probe-shop-nav] 失败:", e?.message || e);
  process.exit(1);
});
