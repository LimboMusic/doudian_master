import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('dotenv').config({ path: path.resolve('d:/Desktop/FMajor/抖店/doudian_master/.env') });
const { chromium } = require('playwright');

function parseArgs() {
  const args = process.argv.slice(2);
  let date = null;
  let out = null;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--date' && args[i + 1]) date = args[++i];
    else if (args[i] === '--out' && args[i + 1]) out = args[++i];
  }
  if (!date) {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    date = `${yyyy}-${mm}-${dd}`;
  }
  if (!out) {
    out = path.resolve(`d:/Desktop/FMajor/抖店/doudian_master/data/reports/${date}_raw_collected.json`);
  }
  return { date, out };
}

async function ensureDoudianLogin(page) {
  await page.goto('https://fxg.jinritemai.com/ffa/eco/experience-score', {
    waitUntil: 'domcontentloaded',
    timeout: 30000,
  });
  await page.waitForTimeout(3000);
  if (!page.url().includes('/login')) return;

  const email = process.env.DOUDIAN_LOGIN_EMAIL;
  const password = process.env.DOUDIAN_LOGIN_PASSWORD;
  if (!email || !password) {
    throw new Error('DOUDIAN_LOGIN_EMAIL or DOUDIAN_LOGIN_PASSWORD not set in .env');
  }

  await page.getByText('邮箱登录', { exact: true }).click();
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
    throw new Error(`Doudian login failed or requires manual verification; current URL: ${page.url()}`);
  }
}

async function collectExperienceScore(page) {
  await page.goto('https://fxg.jinritemai.com/ffa/eco/experience-score', {
    waitUntil: 'domcontentloaded',
    timeout: 30000,
  });
  await page.waitForTimeout(4000);
  const bodyText = await page.innerText('body');
  const deltas = await page.evaluate(() => {
    const spans = Array.from(document.querySelectorAll('span[aria-label]'));
    return spans
      .map((s) => ({
        aria: s.getAttribute('aria-label'),
        text: s.innerText?.trim(),
        parent: s.parentElement?.parentElement?.innerText?.replace(/\s+/g, ' ').trim(),
      }))
      .filter((x) => x.aria && (x.aria.includes('上升') || x.aria.includes('下降') || x.aria.includes('持平')));
  });
  return { url: page.url(), bodyText: bodyText.replace(/\s+/g, ' '), deltas };
}

async function collectAfterSales(page, targetDate) {
  await page.goto('https://fxg.jinritemai.com/ffa/merchant-aftersale-workbench/aftersale/list', {
    waitUntil: 'domcontentloaded',
    timeout: 30000,
  });
  await page.waitForTimeout(8000);
  const bodyText = (await page.innerText('body').catch(() => '')).replace(/\s+/g, ' ');
  const targetSlash = targetDate.replace(/-/g, '/');
  const hasTargetDate = bodyText.includes(targetDate) || bodyText.includes(targetSlash);
  const listIdx = bodyText.indexOf('订单编号');
  return {
    url: page.url(),
    hasTargetDate,
    bodyText: listIdx >= 0 ? bodyText.slice(listIdx, listIdx + 8000) : bodyText.slice(0, 4000),
  };
}

async function collectComments(page) {
  await page.goto('https://fxg.jinritemai.com/ffa/maftersale/comment', {
    waitUntil: 'domcontentloaded',
    timeout: 30000,
  });
  await page.waitForTimeout(4500);
  const detailTab = page.getByText('评价明细', { exact: true }).first();
  if (await detailTab.isVisible().catch(() => false)) {
    await detailTab.click().catch(() => {});
    await page.waitForTimeout(3500);
  }
  const bodyText = (await page.innerText('body').catch(() => '')).replace(/\s+/g, ' ');
  const startIdx = bodyText.indexOf('评价等级');
  return {
    url: page.url(),
    bodyText: startIdx >= 0 ? bodyText.slice(startIdx, startIdx + 8000) : bodyText.slice(0, 6000),
  };
}

async function collectFeigeData(page) {
  await page.goto('https://im.jinritemai.com/pc_seller_v2/main/data/shopData/index', {
    waitUntil: 'domcontentloaded',
    timeout: 30000,
  });
  await page.waitForTimeout(6500);
  await page.keyboard.press('Escape').catch(() => {});
  await page.locator('.auxo-modal-close, button:has-text("我知道了"), button:has-text("关闭")').first().click({ force: true }).catch(() => {});
  await page.waitForTimeout(1000);
  const bodyText = (await page.innerText('body').catch(() => '')).replace(/\s+/g, ' ');
  return {
    url: page.url(),
    bodyText: bodyText.slice(0, 8000),
  };
}

async function collectCompassOverview(page, targetDate) {
  await page.goto('https://compass.jinritemai.com/shop', {
    waitUntil: 'domcontentloaded',
    timeout: 30000,
  });
  await page.waitForTimeout(6000);
  const near1 = page.getByText('近1天', { exact: true }).first();
  if (await near1.isVisible().catch(() => false)) {
    await near1.click().catch(() => {});
    await page.waitForTimeout(4000);
  }
  const bodyText = await page.innerText('body');
  return {
    url: page.url(),
    targetDate,
    bodyText: bodyText.replace(/\s+/g, ' '),
  };
}

async function extractProductListTable(page) {
  return page.evaluate(() => {
    const tables = Array.from(document.querySelectorAll('table'));
    const tbl = tables[tables.length - 1];
    if (!tbl) return [];
    const headers = Array.from(tbl.querySelectorAll('thead th')).map((th) => th.innerText.replace(/\s+/g, ' ').trim());
    const rows = Array.from(tbl.querySelectorAll('tbody tr'));
    return rows.map((tr) => {
      const cells = Array.from(tr.querySelectorAll('td')).map((td) => {
        const text = td.innerText.replace(/\s+/g, ' ').trim();
        const html = td.innerHTML;
        let dir = '';
        if (html.includes('up') || html.includes('#f53f3f') || html.includes('rgb(245, 63, 63)') || html.includes('↑')) dir = 'up';
        if (html.includes('down') || html.includes('#00b42a') || html.includes('rgb(0, 180, 42)') || html.includes('↓')) dir = 'down';
        return { text, dir };
      });
      return { headers, cells };
    });
  });
}

async function ensureSortedDescByExposure(page, expHeader) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const rows = await extractProductListTable(page);
    const dataRows = rows.filter((r) => r.cells.length > 5 && r.cells[1]?.text?.includes('ID '));
    if (dataRows.length >= 2) {
      const expIdx = dataRows[0].headers.findIndex((h) => h.includes('商品曝光人数'));
      if (expIdx >= 0) {
        const vals = dataRows.map((r) => parseInt((r.cells[expIdx]?.text || '0').split(' ')[0], 10) || 0);
        const isMonoDesc = vals.every((v, i) => i === 0 || vals[i - 1] >= v);
        if (isMonoDesc && vals[0] > vals[vals.length - 1]) return dataRows;
      }
    }
    await expHeader.click().catch(() => {});
    await page.waitForTimeout(2500);
  }
  const rows = await extractProductListTable(page);
  return rows.filter((r) => r.cells.length > 5 && r.cells[1]?.text?.includes('ID '));
}

async function collectCompassProductList(page) {
  await page.goto('https://compass.jinritemai.com/shop/commodity/product-list', {
    waitUntil: 'domcontentloaded',
    timeout: 30000,
  });
  await page.waitForTimeout(5000);
  await page.getByText('近1天', { exact: true }).first().click().catch(() => {});
  await page.waitForTimeout(3000);

  const expHeader = page.locator('th, [role="columnheader"], span').filter({ hasText: /^商品曝光人数$/ }).first();
  const top10All = await ensureSortedDescByExposure(page, expHeader);

  // Switch to 近7天上架 Tab and paginate
  const newTab = page.getByText('近7天上架', { exact: true }).first();
  const newProducts = [];
  if (await newTab.isVisible().catch(() => false)) {
    await newTab.click().catch(() => {});
    await page.waitForTimeout(3000);
    const page1 = await ensureSortedDescByExposure(page, expHeader);
    newProducts.push(...page1);
    for (let p = 2; p <= 5; p++) {
      const nextBtn = page.locator('li.ant-pagination-next, button.ant-pagination-item-link').last();
      const disabled = await nextBtn.getAttribute('aria-disabled').catch(() => 'true');
      if (disabled === 'true') break;
      await nextBtn.click().catch(() => {});
      await page.waitForTimeout(2500);
      const rows = await extractProductListTable(page);
      const dataRows = rows.filter((r) => r.cells.length > 5 && r.cells[1]?.text?.includes('ID '));
      if (!dataRows.length) break;
      newProducts.push(...dataRows);
    }
  }

  // Also grab 近7天 on 全部 Tab sorted by 商品曝光人数 desc (for 7-day exposure column)
  const allTab = page.getByText('全部', { exact: true }).first();
  let top7dAll = [];
  if (await allTab.isVisible().catch(() => false)) {
    await allTab.click().catch(() => {});
    await page.waitForTimeout(2000);
    await page.getByText('近7天', { exact: true }).first().click().catch(() => {});
    await page.waitForTimeout(3000);
    top7dAll = await ensureSortedDescByExposure(page, expHeader);
  }

  return {
    dateRangeText: await page.locator('body').innerText().then((t) => t.slice(0, 400).replace(/\s+/g, ' ')),
    top10All: top10All.slice(0, 10),
    newProducts,
    top7dAll: top7dAll.slice(0, 20),
  };
}

async function ensureMiaoshouPage(ctx, page) {
  await page.goto('https://v2-dd-od.chengji-inc.com/bill/order/index', {
    waitUntil: 'domcontentloaded',
    timeout: 30000,
  });
  await page.waitForTimeout(4000);
  if (page.url().includes('chengji-inc.com')) return page;

  await page.goto('https://fuwu.jinritemai.com/detail?from=276&service_id=276&from=cy', {
    waitUntil: 'domcontentloaded',
    timeout: 30000,
  });
  await page.waitForTimeout(3000);
  const useBtn = page.getByText('去使用', { exact: true }).first();
  await useBtn.scrollIntoViewIfNeeded().catch(() => {});
  const [newPage] = await Promise.all([
    ctx.waitForEvent('page', { timeout: 15000 }).catch(() => null),
    useBtn.click({ force: true, timeout: 10000 }).catch(() => useBtn.evaluate((el) => el.click())),
  ]);
  const mPage = newPage || page;
  await mPage.waitForTimeout(5000);
  await mPage.goto('https://v2-dd-od.chengji-inc.com/bill/order/index', {
    waitUntil: 'domcontentloaded',
    timeout: 30000,
  });
  await mPage.waitForTimeout(4000);
  return mPage;
}

async function readMiaoshouSummaryAndRows(mPage) {
  return mPage.evaluate(() => {
    const bodyText = document.body.innerText;
    const rows = Array.from(document.querySelectorAll('table tbody tr')).map((tr) =>
      Array.from(tr.querySelectorAll('td')).map((td) => td.innerText.replace(/\s+/g, ' ').trim())
    );
    return {
      summarySlice: bodyText.slice(0, 1200).replace(/\s+/g, ' '),
      rows,
    };
  });
}

async function collectMiaoshou(ctx, page, targetDate) {
  const mPage = await ensureMiaoshouPage(ctx, page);
  // Click the readonly el-range-input to open Element UI date-range popover
  await mPage.locator('input.el-range-input[placeholder="开始时间"]').first().click();
  await mPage.waitForTimeout(800);

  const picker = mPage.locator('.el-picker-panel:visible').first();
  const targetDay = String(parseInt(targetDate.split('-')[2], 10));
  const rightPanel = picker.locator('.el-date-range-picker__content.is-right');
  const dayCell = rightPanel
    .locator('td.available:not(.prev-month):not(.next-month) span')
    .filter({ hasText: new RegExp(`^${targetDay}$`) })
    .first();

  if (await dayCell.isVisible().catch(() => false)) {
    await dayCell.click();
    await dayCell.click();
  } else {
    const yestBtn = picker.getByText('昨天', { exact: true }).first();
    if (await yestBtn.isVisible().catch(() => false)) await yestBtn.click();
  }

  await picker.locator('button:has-text("确定")').last().click({ force: true }).catch(() => {});
  await mPage.waitForTimeout(800);
  const appliedStart = await mPage.locator('input.el-range-input[placeholder="开始时间"]').first().inputValue().catch(() => '');
  console.log('Miaoshou date applied:', appliedStart);

  // Click 搜索
  await mPage.getByRole('button', { name: '搜索' }).first().click().catch(async () => {
    await mPage.locator('button:has-text("搜索")').first().click();
  });
  await mPage.waitForTimeout(3500);

  // Check state of 不统计售后单 checkbox
  const cbLabel = mPage.locator('label:has-text("不统计售后单")').first();
  const cbInput = cbLabel.locator('input[type="checkbox"]').first();
  const initiallyChecked = await cbInput.isChecked().catch(() => false);

  const firstPass = await readMiaoshouSummaryAndRows(mPage);
  // Toggle 不统计售后单
  await cbLabel.click().catch(() => {});
  await mPage.waitForTimeout(3000);
  const secondPass = await readMiaoshouSummaryAndRows(mPage);

  // Collect extra pages if any (only if 订单数 > 0)
  const extraPages = [];
  const hasOrders = !firstPass.summarySlice.includes('订单数 0') || !secondPass.summarySlice.includes('订单数 0');
  if (hasOrders) {
    const nextBtn = mPage.locator('button.btn-next').first();
    for (let p = 2; p <= 10; p++) {
      const disabled = await nextBtn.isDisabled().catch(() => true);
      if (disabled) break;
      await nextBtn.click();
      await mPage.waitForTimeout(2500);
      const pageData = await readMiaoshouSummaryAndRows(mPage);
      extraPages.push({ page: p, rows: pageData.rows });
    }
  } else {
    firstPass.rows = [];
    secondPass.rows = [];
  }

  return {
    url: mPage.url(),
    targetDate,
    initiallyChecked,
    checkedPass: initiallyChecked ? firstPass : secondPass,
    uncheckedPass: initiallyChecked ? secondPass : firstPass,
    extraPages,
  };
}

(async () => {
  const { date, out } = parseArgs();
  const profileDir = path.resolve('d:/Desktop/FMajor/抖店/doudian_master/data/browser_profile');
  const ctx = await chromium.launchPersistentContext(profileDir, {
    channel: 'msedge',
    headless: true,
    viewport: { width: 1440, height: 900 },
  });

  try {
    const page = ctx.pages()[0] || await ctx.newPage();
    await ensureDoudianLogin(page);

    const experienceScore = await collectExperienceScore(page);
    const afterSales = await collectAfterSales(page, date);
    const comments = await collectComments(page);
    const feigeData = await collectFeigeData(page);
    const compassOverview = await collectCompassOverview(page, date);
    const compassProducts = await collectCompassProductList(page);
    let miaoshou = null;
    try {
      miaoshou = await collectMiaoshou(ctx, page, date);
    } catch (err) {
      console.error('Miaoshou collection error:', err.message);
      miaoshou = { error: err.message, currentUrl: page.url() };
    }

    const payload = {
      collectedAt: new Date().toISOString(),
      targetDate: date,
      experienceScore,
      afterSales,
      comments,
      feigeData,
      compassOverview,
      compassProducts,
      miaoshou,
    };

    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, JSON.stringify(payload, null, 2), 'utf8');
    console.log(`OK: saved ${out}`);
  } finally {
    await ctx.close();
  }
})();
