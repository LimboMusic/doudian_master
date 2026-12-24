#!/usr/bin/env node
/**
 * 抱抱玩具屋 - 动销台账双端采集脚本（本地 Playwright 独立 Edge Profile，不依赖内置浏览器）
 *
 * 用法：
 *   1) 首次保存飞书登录态（仅需一次，会弹出可见 Edge 窗口扫码/登录）：
 *      node tools/dongxiao-log/collect_dongxiao_data.mjs --login-feishu
 *   2) 日常无头采集（适合定时任务/后台会话，不卡内置浏览器）：
 *      node tools/dongxiao-log/collect_dongxiao_data.mjs --date 2026-12-22 --tracked-ids 6920815811292834885,... --out <json_path>
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT_DIR = 'd:/Desktop/FMajor/抖店/doudian_master';
const require = createRequire(`${ROOT_DIR}/package.json`);
require('dotenv').config({ path: path.resolve(ROOT_DIR, '.env') });
const { chromium } = require('playwright');

function getTodayStr() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function parseArgs() {
  const args = process.argv.slice(2);
  let date = getTodayStr();
  let out = path.resolve(ROOT_DIR, `data/reports/dongxiao_collected_${date}.json`);
  let trackedIds = [];
  let loginFeishu = false;
  let skipFeishu = false;
  let headed = false;

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--date' && args[i + 1]) {
      date = args[++i];
    } else if (a === '--out' && args[i + 1]) {
      out = path.resolve(args[++i]);
    } else if (a === '--tracked-ids' && args[i + 1]) {
      trackedIds = args[++i]
        .split(',')
        .map((s) => s.trim())
        .filter((s) => /^\d{15,22}$/.test(s));
    } else if (a === '--login-feishu') {
      loginFeishu = true;
      headed = true;
    } else if (a === '--skip-feishu') {
      skipFeishu = true;
    } else if (a === '--headed') {
      headed = true;
    }
  }
  return { date, out, trackedIds, loginFeishu, skipFeishu, headed };
}

function isFeishuLoginUrl(url) {
  return (
    url.includes('accounts.doubao.com') ||
    url.includes('/accounts/') ||
    url.includes('passport') ||
    url.includes('/login') ||
    !url.includes('feishu.cn')
  );
}

async function runFeishuLoginFlow(page) {
  console.log('Opening Feishu in visible Edge window for one-time login...');
  await page.goto('https://fqacf6r7ojb.feishu.cn/next/messenger/', {
    waitUntil: 'domcontentloaded',
    timeout: 30000,
  }).catch(() => {});

  const deadline = Date.now() + 180000;
  while (Date.now() < deadline) {
    const url = page.url();
    if (!isFeishuLoginUrl(url) && url.includes('fqacf6r7ojb.feishu.cn')) {
      await page.waitForTimeout(3000);
      console.log('Feishu login detected and persisted to data/browser_profile! URL:', page.url());
      return true;
    }
    await page.waitForTimeout(2000);
  }
  throw new Error('Timed out waiting for Feishu login (180s).');
}

async function collectFeishu(page) {
  await page.goto('https://fqacf6r7ojb.feishu.cn/next/messenger/', {
    waitUntil: 'domcontentloaded',
    timeout: 30000,
  }).catch(() => {});
  await page.waitForTimeout(6000);

  const url = page.url();
  if (isFeishuLoginUrl(url)) {
    return {
      loggedIn: false,
      url,
      note: '飞书尚未在本地 Playwright 配置中登录。请运行一次 `node tools/dongxiao-log/collect_dongxiao_data.mjs --login-feishu` 扫码保存登录态，之后定时任务即可全自动无头采集。',
      chats: [],
    };
  }

  // Extract visible sidebar chat items (Feishu uses .a11y_feed_card_item)
  const sidebarItems = await page.evaluate(() => {
    const candidates = Array.from(
      document.querySelectorAll('.a11y_feed_card_item, [data-feed-id], [class*="feed-item"], [class*="chat-item"], [role="listitem"]')
    );
    const items = [];
    const seen = new Set();
    candidates.forEach((el, idx) => {
      const text = (el.innerText || '').replace(/\s+/g, ' ').trim();
      if (!text || text.length < 2 || seen.has(text)) return;
      seen.add(text);
      const timeMatch = text.match(/\b(\d{1,2}:\d{2})\b/);
      const isYesterday = text.includes('昨天');
      items.push({
        idx,
        feedId: el.getAttribute('data-feed-id') || '',
        preview: text.slice(0, 200),
        hasTodayTime: Boolean(timeMatch),
        isYesterday,
        timeStr: timeMatch ? timeMatch[1] : (isYesterday ? '昨天' : ''),
      });
    });
    return items.slice(0, 40);
  });

  // For up to 20 chats with today's HH:MM or 昨天 timestamp, click and read visible messages
  const chats = [];
  const todayItems = sidebarItems.filter((x) => x.hasTodayTime || x.isYesterday).slice(0, 20);
  const allCards = page.locator('.a11y_feed_card_item, [data-feed-id], [class*="feed-item"], [class*="chat-item"], [role="listitem"]');
  for (const item of todayItems) {
    try {
      const target = item.feedId ? page.locator(`[data-feed-id="${item.feedId}"]`).first() : allCards.nth(item.idx);
      await target.click({ timeout: 3000 });
      await page.waitForTimeout(1800);
      const msgData = await page.evaluate(() => {
        const header =
          document.querySelector('[class*="chat-header"], [class*="chatHeader"], [class*="header-title"], header')?.innerText?.replace(/\s+/g, ' ').trim() || '';
        const body =
          document.querySelector('[class*="message-list"], [class*="messageList"], [class*="chat-content"], main')?.innerText || document.body?.innerText || '';
        const orderIds = Array.from(new Set(body.match(/\b69\d{17}\b/g) || []));
        return {
          header: header.slice(0, 100),
          orderIds,
          recentText: body.replace(/\s+/g, ' ').slice(-2500),
        };
      });
      chats.push({
        ...item,
        ...msgData,
      });
    } catch {
      // Skip if chat item cannot be clicked
    }
  }

  return {
    loggedIn: true,
    url,
    sidebarCount: sidebarItems.length,
    todayChatCount: todayItems.length,
    chats,
  };
}

async function ensureDoudianLogin(page) {
  await page.goto('https://fxg.jinritemai.com/ffa/morder/order/list', {
    waitUntil: 'domcontentloaded',
    timeout: 30000,
  });
  await page.waitForTimeout(4500);
  if (!page.url().includes('/login')) return;

  const email = process.env.DOUDIAN_LOGIN_EMAIL;
  const password = process.env.DOUDIAN_LOGIN_PASSWORD;
  if (!email || !password) {
    throw new Error('DOUDIAN_LOGIN_EMAIL or DOUDIAN_LOGIN_PASSWORD not set in .env');
  }

  await page.getByText('邮箱登录', { exact: true }).click().catch(() => {});
  await page.waitForTimeout(500);
  await page.locator('input[placeholder="请输入邮箱"]').fill(email);
  await page.locator('input[placeholder="密码"]').fill(password);
  const cb = page.locator('input[type="checkbox"]').first();
  if (!(await cb.isChecked().catch(() => true))) {
    await cb.check({ force: true }).catch(() => {});
  }
  await page.locator('button:has-text("登录")').first().click();
  await page.waitForTimeout(6000);

  if (page.url().includes('/login')) {
    throw new Error(`Doudian login failed or requires verification; current URL: ${page.url()}`);
  }
  await page.goto('https://fxg.jinritemai.com/ffa/morder/order/list', {
    waitUntil: 'domcontentloaded',
    timeout: 30000,
  });
  await page.waitForTimeout(4500);
}

function parseListOrderChunk(orderId, raw) {
  const timeMatch = raw.match(/下单时间\s+(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}(?::\d{2})?)/);
  const orderTime = timeMatch ? timeMatch[1].slice(0, 16) : '';
  const statusMatch = raw.match(/\b(待支付|待发货|已发货|已完成|已关闭|售后中)\b/);
  const orderStatus = statusMatch ? statusMatch[1] : '';
  const refundClosed = raw.includes('退款成功') || orderStatus === '已关闭';
  const remarkMatch = raw.match(/商家备注\s*(.+?)(?:共\d+条订单|$)/);
  const merchantRemark = remarkMatch ? remarkMatch[1].trim() : '';
  const areaMatch = raw.match(/((?:北京|天津|上海|重庆|[\u4e00-\u9fa5]{2,6}省|[\u4e00-\u9fa5]{2,8}自治区)[^\s*]{2,30})/);
  const receiverArea = areaMatch ? areaMatch[1] : '';

  return {
    order_id: orderId,
    order_time: orderTime,
    order_status: refundClosed ? '已关闭' : orderStatus,
    receiver_area: receiverArea,
    merchant_remark: merchantRemark,
    raw: raw.slice(0, 700),
  };
}

async function collectDoudianTodayOrders(page, targetDate) {
  const todayOrders = [];
  const seen = new Set();

  for (let p = 1; p <= 5; p++) {
    const pageOrders = await page.evaluate(() => {
      const results = [];
      const bodyText = document.body.innerText || '';
      const parts = bodyText.split(/订单编号\s*/);
      for (let i = 1; i < parts.length; i++) {
        const chunk = parts[i].slice(0, 1200);
        const idMatch = chunk.match(/^(\d{18,20})/);
        if (idMatch) {
          results.push({
            order_id: idMatch[1],
            raw: chunk.replace(/\s+/g, ' ').trim(),
          });
        }
      }
      return results;
    });

    let allOnOrAfterTarget = pageOrders.length > 0;
    for (const o of pageOrders) {
      if (seen.has(o.order_id)) continue;
      seen.add(o.order_id);
      const parsed = parseListOrderChunk(o.order_id, o.raw);
      if (parsed.order_time.startsWith(targetDate)) {
        todayOrders.push(parsed);
      } else if (parsed.order_time && parsed.order_time.slice(0, 10) < targetDate) {
        allOnOrAfterTarget = false;
      }
    }

    if (!allOnOrAfterTarget) break;

    const nextBtn = page.locator('li.auxo-pagination-next, li.ant-pagination-next, button[aria-label="Next Page"]').first();
    const disabled = await nextBtn.getAttribute('aria-disabled').catch(() => 'true');
    if (disabled === 'true') break;
    await nextBtn.click().catch(() => {});
    await page.waitForTimeout(3000);
  }

  return todayOrders;
}

function parseDetailText(orderId, txt) {
  const timeMatch = txt.match(/下单时间\s+(\d{4}[/-]\d{2}[/-]\d{2}\s+\d{2}:\d{2}(?::\d{2})?)/);
  const orderTime = timeMatch ? timeMatch[1].replace(/\//g, '-').slice(0, 16) : '';

  const payMatch = txt.match(/消费者实付\s*¥\s*([\d.]+)/) || txt.match(/商家收入金额\s*¥\s*([\d.]+)/);
  const amount = payMatch ? parseFloat(payMatch[1]) : null;

  const prodMatch = txt.match(/优惠金额\s+(.+?)\s+商品ID:/);
  const product = prodMatch ? prodMatch[1].trim() : '';

  const companyMatch = txt.match(/发货物流商\s+([^\s]+)/);
  const trackMatch = txt.match(/发货物流单号\s+([A-Za-z0-9]+)/);
  const logisticsCompany = companyMatch ? companyMatch[1] : '';
  const trackingNo = trackMatch ? trackMatch[1] : '';

  const areaMatch = txt.match(/收货信息\s+[^，]+，[^，]+，([^\s*]+)/);
  const receiverArea = areaMatch ? areaMatch[1] : '';

  let logisticsStatus = '待发货';
  let signedDate = '';
  let latestNode = '';

  const closed = txt.includes('退款成功') || txt.includes('订单已关闭') || txt.includes('交易关闭');
  const dynIdx = txt.indexOf('物流动态');
  const dynSlice = dynIdx >= 0 ? txt.slice(dynIdx + 4, dynIdx + 600).trim() : '';

  if (closed) {
    logisticsStatus = '已关闭（退款取消）';
  } else if (dynSlice) {
    latestNode = dynSlice.slice(0, 220);
    const signedMatch = dynSlice.match(/已签收[\s\S]{0,180}?(\d{4}[/-]\d{2}[/-]\d{2})/);
    if (dynSlice.includes('已签收')) {
      signedDate = signedMatch ? signedMatch[1].replace(/\//g, '-') : '';
      logisticsStatus = trackingNo
        ? `已签收（${logisticsCompany} ${trackingNo}）`
        : '已签收';
    } else if (dynSlice.startsWith('派送中') || dynSlice.includes('正在派件')) {
      logisticsStatus = trackingNo
        ? `派送中（${logisticsCompany} ${trackingNo}）`
        : '派送中';
    } else if (dynSlice.startsWith('运输中')) {
      const destMatch = dynSlice.match(/已发往【([^】]+)】/);
      const destNote = destMatch ? `，发往${destMatch[1]}` : '';
      logisticsStatus = trackingNo
        ? `运输中（${logisticsCompany} ${trackingNo}${destNote}）`
        : `运输中${destNote}`;
    } else if (dynSlice.startsWith('已揽件')) {
      logisticsStatus = trackingNo
        ? `已揽件（${logisticsCompany} ${trackingNo}）`
        : '已揽件';
    } else if (trackingNo) {
      logisticsStatus = `已发货（${logisticsCompany} ${trackingNo}）`;
    }
  } else if (trackingNo) {
    logisticsStatus = `已发货（${logisticsCompany} ${trackingNo}）`;
  }

  return {
    order_id: orderId,
    order_time: orderTime,
    product,
    amount,
    receiver_area: receiverArea,
    logistics_company: logisticsCompany,
    tracking_no: trackingNo,
    logistics_status: logisticsStatus,
    signed_date: signedDate,
    latest_node: latestNode,
  };
}

async function collectOrderDetails(page, orderIds) {
  const details = [];
  for (const oid of orderIds) {
    await page.goto(`https://fxg.jinritemai.com/ffa/morder/order/detail?id=${oid}`, {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    }).catch(() => {});
    await page.waitForTimeout(2800);
    const txt = (await page.innerText('body').catch(() => '')).replace(/\s+/g, ' ');
    const idx = txt.indexOf('订单编号');
    const slice = idx >= 0 ? txt.slice(idx, idx + 2200) : txt.slice(0, 2200);
    details.push(parseDetailText(oid, slice));
  }
  return details;
}

async function collectCommentsForSigned(page, signedOrderIds) {
  if (!signedOrderIds.length) return { checked: false, matched: [] };
  await page.goto('https://fxg.jinritemai.com/ffa/maftersale/comment', {
    waitUntil: 'domcontentloaded',
    timeout: 30000,
  }).catch(() => {});
  await page.waitForTimeout(4000);
  const detailTab = page.getByText('评价明细', { exact: true }).first();
  if (await detailTab.isVisible().catch(() => false)) {
    await detailTab.click().catch(() => {});
    await page.waitForTimeout(3000);
  }
  const bodyText = (await page.innerText('body').catch(() => '')).replace(/\s+/g, ' ');
  const matched = signedOrderIds.filter((oid) => bodyText.includes(oid));
  return { checked: true, matched };
}

(async () => {
  const opts = parseArgs();
  const profileDir = path.resolve(ROOT_DIR, 'data/browser_profile');
  const ctx = await chromium.launchPersistentContext(profileDir, {
    channel: 'msedge',
    headless: !opts.headed,
    viewport: { width: 1440, height: 900 },
  });

  try {
    const page = ctx.pages()[0] || await ctx.newPage();

    if (opts.loginFeishu) {
      await runFeishuLoginFlow(page);
      return;
    }

    const feishu = opts.skipFeishu
      ? { loggedIn: false, skipped: true, chats: [] }
      : await collectFeishu(page);

    await ensureDoudianLogin(page);
    const todayOrders = await collectDoudianTodayOrders(page, opts.date);

    const allDetailIds = Array.from(
      new Set([...opts.trackedIds, ...todayOrders.map((o) => o.order_id)])
    );
    const details = await collectOrderDetails(page, allDetailIds);
    const signedIds = details.filter((d) => d.signed_date || d.logistics_status.includes('已签收')).map((d) => d.order_id);
    const comments = await collectCommentsForSigned(page, signedIds);

    const payload = {
      collectedAt: new Date().toISOString(),
      targetDate: opts.date,
      feishu,
      doudian: {
        todayOrdersCount: todayOrders.length,
        todayOrders,
        details,
        comments,
      },
    };

    fs.mkdirSync(path.dirname(opts.out), { recursive: true });
    fs.writeFileSync(opts.out, JSON.stringify(payload, null, 2), 'utf8');
    console.log(
      JSON.stringify(
        {
          ok: true,
          out: opts.out,
          feishuLoggedIn: feishu.loggedIn,
          feishuTodayChats: feishu.chats?.length || 0,
          doudianTodayOrders: todayOrders.length,
          detailsChecked: details.length,
          signedCount: signedIds.length,
        },
        null,
        2
      )
    );
  } finally {
    await ctx.close();
  }
})();
