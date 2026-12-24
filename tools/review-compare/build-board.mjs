import fs from 'node:fs';
import path from 'node:path';

const targetDir = process.argv[2] || path.resolve('data/review_compare/2026-12-09');
const baseline = JSON.parse(fs.readFileSync(path.join(targetDir, 'baseline_doudian.json'), 'utf8'));
const r1688 = JSON.parse(fs.readFileSync(path.join(targetDir, 'reviews_1688.json'), 'utf8'));
const rTaobao = JSON.parse(fs.readFileSync(path.join(targetDir, 'reviews_taobao.json'), 'utf8'));
const rXhs = JSON.parse(fs.readFileSync(path.join(targetDir, 'reviews_xiaohongshu.json'), 'utf8'));

// Exclude known off-topic screenshot slides discovered during AI visual inspection
const EXCLUDE_FILES = new Set([
  '03_蓝莓小挂件/xiaohongshu/xhs_01.webp',
  '03_蓝莓小挂件/xiaohongshu/xhs_02.webp',
]);

const AI_ANALYSIS = {
  '01_奶芙小羊抱枕': {
    verdictBadge: '质量占优 · 严防低价掉毛源 & 版权高危',
    verdictTone: 'amber',
    summary:
      '视觉实拍对比结果非常惊喜：你店里发出的实物（本店买家秀 review_01/02）是正经颗粒羊羔卷毛 + 饱满蓝色刺绣眼，还原度反而高于淘宝 ¥52.14 大店「好货严选工厂」发出的廉价顺毛/直毛塌脸版！但 1688 上你的备选供应商「保定暖拼」存在严重掉毛差评，需坚决避开。',
    points: [
      {
        label: '面料与还原度（本店胜出）',
        detail:
          '淘宝「好货严选工厂」(¥52.14，秒杀 ¥23.69 起) 多条追评/差评曝光其宣传图为颗粒卷毛、实际发顺毛廉价版且脸型扁塌；而你店实拍为真羊羔卷毛、五官刺绣工整，仅尾部略扁需拍松。',
      },
      {
        label: '1688 供应商分层',
        detail:
          '❌ 保定暖拼 (¥8.5~15.5)：差评实拍黑衣沾满白浮毛，掉毛+偏小；⚠️ 白沟秀灿 (¥17.39)：标 100cm 实测约 90cm（缩水 10cm）；✅ 扬州趣蔚 (¥22.00)：实拍最圆润饱满、毛质蓬松。',
      },
      {
        label: '小红书低价雷区',
        detail:
          '30 元档仿款高频槽点为「腿一长一短、耳朵一高一低、歪头」，买家对对称度和填充饱满度极为敏感。',
      },
      {
        label: '本店落地动作',
        detail:
          '1) 严禁切货至保定暖拼低价批；2) 详情页/主图可放你店真实卷毛买家实拍，强调「真羊羔卷毛不掉毛，拒绝直毛货不对板」拉升转化；3) 牢记此前版权排雷结论（绿光派对同源高危），同步准备无版权风险的长条抱枕接力款。',
      },
    ],
  },
  '02_睡衣派对小猪': {
    verdictBadge: '高危预警 · 主图带品牌水印 + 实物落差大',
    verdictTone: 'red',
    summary:
      '本店主图左上角直接带有「JOOKI 捉趣」官方品牌 LOGO 与「Pajama Party」字样，既存在极高知识产权侵权风险，又拉高了买家对毛绒质感和圆润大眼的预期；叠加此前记录的实物「眼睛变竖线较丑、频繁秒退/品质退货」，建议果断放弃换款。',
    points: [
      {
        label: '版权与视觉硬伤',
        detail:
          '本店主图（main_01.jpg）清晰可见「JOOKI 捉趣」品牌水印，属于典型品牌盗图高危靶点；而市场上同类热销其实分散在 JOOKI 捉趣、NICI、MINISO B-BO（¥34.9~¥63.9）三大品牌之间。',
      },
      {
        label: '同行实拍与买家预期',
        detail:
          '小红书与淘宝好评用户（如 NICI 睡衣猪、原创晓晓手作 ¥21.8）最看重「猪头圆润」「衣服帽子可脱」「无色差不掉毛」；淘宝名创优品中差评也吐槽「衣服太小硬塞进去，没有图片好看」。',
      },
      {
        label: '1688 货源错位',
        detail:
          '1688 搜「睡衣派对小猪」大多是樱桃条纹腰靠抱枕或粗做工小猪（¥16.3~21.5），与 JOOKI 原版精致卷毛小猪差距明显，容易导致「货不对板」差评拉低体验分。',
      },
      {
        label: '本店落地动作',
        detail:
          '强烈建议直接下架止损（同时消除 JOOKI 品牌侵权隐患 + 避免继续拉低商品体验分），不要再在这条链接上投入动销成本。',
      },
    ],
  },
  '03_蓝莓小挂件': {
    verdictBadge: '定价/包装双劣势 · 建议换源或调价止损',
    verdictTone: 'blue',
    summary:
      '你店售价 ¥18.36（义乌 ¥1.10 裸发源），但淘宝爆款同行仅卖 ¥8.79~¥9.90，且 ¥8.79 的同行竟然做到了「深蓝正色毛绒 + Gift 礼盒 + 拉菲草 + 手提袋」发货！价格贵一倍以上且无礼盒包装，完美解释了为什么你店近 7 天 4 单退 2 单（预期偏差型退货）。',
    points: [
      {
        label: '毛色与版型两极分化',
        detail:
          '本店主图展示的是高级「深宝蓝长顺毛 + 挺括蓝莓蒂 + 饱满棕色小脚」；但 1688 低价源（¥0.93~1.70，如义乌六娃）实拍为灰浅蓝、毛发凌乱、形态扁塌，甚至出现「顶部漏胶」「一只少脚」品控事故。',
      },
      {
        label: '淘宝同行降维打击（核心发现）',
        detail:
          '「blingbling玩偶派对」(¥8.79) 实拍颜色与你主图一致，还配 Gift 礼盒纸箱 + 拉菲草；「俏猫咪」(¥9.90) 虽为灰蓝偏扁款，但买家唯一差评点就是「没套密封袋直接放快递袋感觉脏」。',
      },
      {
        label: '小红书情绪价值与尺码预期',
        detail:
          '小红书买家冲着「拦霉运」寓意买单，挂书包实拍显示实物偏小巧（约 8~10cm），如果按 ¥18.36 卖却只收到一个巴掌大的简陋毛球，心理落差极大。',
      },
      {
        label: '本店落地动作',
        detail:
          '二选一：① 若继续卖，必须要求货源升级为「深蓝圆润不扁版 + 独立密封袋/礼盒装」，并把到手价压到 ¥11.9~¥13.9 区间，主图明确标注 10cm 手持对比图消除尺码预期差；② 若低客单利润算不过来，直接停售把精力转到高毛利新品。',
      },
    ],
  },
};

function fileExists(relPath) {
  if (EXCLUDE_FILES.has(relPath.replace(/\\/g, '/'))) return false;
  const full = path.join(targetDir, relPath);
  return fs.existsSync(full) && fs.statSync(full).size > 1000;
}

function classifySentiment(tag = '', text = '') {
  const s = `${tag} ${text}`;
  if (/差评|避雷|歪|漏胶|掉毛|货不对板|无语|不推荐|质量一般|缩水|只有90|少脚|没脚/.test(s)) {
    return 'negative';
  }
  return 'positive';
}

function buildProductData() {
  const products = [];
  let totalLocalImages = 0;

  for (const p of baseline.products) {
    const slug = p.slug;
    const myMain = [];
    for (let i = 0; i < p.main_images.length; i++) {
      const rel = `${slug}/my_shop/main_${String(i + 1).padStart(2, '0')}.jpg`;
      if (fileExists(rel)) {
        myMain.push({ src: rel, label: `本店主图 #${i + 1}` });
        totalLocalImages++;
      }
    }

    const myReviews = [];
    let mrIdx = 1;
    for (const r of p.my_reviews || []) {
      const imgs = [];
      for (let j = 0; j < (r.images || []).length; j++) {
        const rel = `${slug}/my_shop/review_${String(mrIdx++).padStart(2, '0')}.jpg`;
        if (fileExists(rel)) {
          imgs.push(rel);
          totalLocalImages++;
        }
      }
      if (imgs.length > 0) {
        myReviews.push({
          rating: r.rating,
          date: r.date,
          sku: r.sku,
          content: r.content,
          images: imgs,
        });
      }
    }

    const externalItems = [];

    // 1688
    let idx1688 = 1;
    for (const r of r1688[slug] || []) {
      for (const imgUrl of r.images || []) {
        const ext = imgUrl.toLowerCase().endsWith('.png') ? '.png' : '.jpg';
        const rel = `${slug}/1688/1688_${String(idx1688++).padStart(2, '0')}${ext}`;
        if (fileExists(rel)) {
          totalLocalImages++;
          externalItems.push({
            platform: '1688',
            platformLabel: '1688 货源',
            shop: r.supplier_name,
            price: r.item_price,
            url: r.item_url,
            sku: r.sku,
            tag: r.rating_or_tag,
            sentiment: classifySentiment(r.rating_or_tag, r.content),
            content: r.content,
            src: rel,
          });
        }
      }
    }

    // Taobao
    let idxTb = 1;
    for (const r of rTaobao[slug] || []) {
      for (const _imgUrl of r.images || []) {
        const rel = `${slug}/taobao/tb_${String(idxTb++).padStart(2, '0')}.jpg`;
        if (fileExists(rel)) {
          totalLocalImages++;
          externalItems.push({
            platform: 'taobao',
            platformLabel: '淘宝 / 天猫',
            shop: r.shop_name,
            price: r.item_price,
            url: r.item_url,
            sku: r.sku,
            tag: r.rating_or_tag,
            sentiment: classifySentiment(r.rating_or_tag, r.content),
            content: r.content,
            src: rel,
          });
        }
      }
    }

    // Xiaohongshu
    let idxXhs = 1;
    for (const r of rXhs[slug] || []) {
      for (const _imgUrl of r.images || []) {
        const rel = `${slug}/xiaohongshu/xhs_${String(idxXhs++).padStart(2, '0')}.webp`;
        if (fileExists(rel)) {
          totalLocalImages++;
          const isWarning = /怎么长这样|歪|一长一短|避雷/.test(`${r.title} ${r.content}`);
          externalItems.push({
            platform: 'xiaohongshu',
            platformLabel: '小红书实拍',
            shop: `@${r.author}`,
            price: r.likes ? `♥ ${r.likes} 赞` : '',
            url: r.note_url,
            sku: r.title,
            tag: isWarning ? '避雷/吐槽' : '买家晒单',
            sentiment: isWarning ? 'negative' : 'positive',
            content: r.content,
            src: rel,
          });
        }
      }
    }

    products.push({
      slug,
      product_id: p.product_id,
      alias: p.alias,
      title: p.title,
      price: p.price,
      analysis: AI_ANALYSIS[slug],
      myMain,
      myReviews,
      externalItems,
    });
  }

  return { generatedAt: new Date().toISOString(), totalLocalImages, products };
}

const manifest = buildProductData();
fs.writeFileSync(path.join(targetDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>抱抱玩具屋 · 多平台评价图左右对比看板</title>
<style>
  :root {
    --bg: #0f1117;
    --surface: #171a23;
    --surface-2: #1f2430;
    --border: #2c3345;
    --text: #eef1f7;
    --muted: #98a2b3;
    --accent: #6366f1;
    --accent-soft: rgba(99, 102, 241, 0.16);
    --red: #f43f5e;
    --red-soft: rgba(244, 63, 94, 0.14);
    --amber: #f59e0b;
    --amber-soft: rgba(245, 158, 11, 0.14);
    --green: #10b981;
    --green-soft: rgba(16, 185, 129, 0.14);
    --blue: #3b82f6;
    --blue-soft: rgba(59, 130, 246, 0.14);
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    background: var(--bg);
    color: var(--text);
    line-height: 1.55;
  }
  a { color: #818cf8; text-decoration: none; }
  a:hover { text-decoration: underline; }
  header {
    position: sticky;
    top: 0;
    z-index: 30;
    background: rgba(15, 17, 23, 0.92);
    backdrop-filter: blur(12px);
    border-bottom: 1px solid var(--border);
    padding: 14px 24px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .brand h1 { margin: 0; font-size: 18px; font-weight: 700; letter-spacing: 0.2px; }
  .brand p { margin: 2px 0 0; font-size: 12px; color: var(--muted); }
  .tabs { display: flex; gap: 8px; flex-wrap: wrap; }
  .tab-btn {
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text);
    padding: 8px 14px;
    border-radius: 10px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition: all .15s;
  }
  .tab-btn:hover { border-color: var(--accent); }
  .tab-btn.active {
    background: var(--accent);
    border-color: var(--accent);
    color: #fff;
    box-shadow: 0 4px 14px rgba(99,102,241,0.35);
  }
  .container { max-width: 1640px; margin: 0 auto; padding: 20px 24px 60px; }
  .ai-card {
    background: linear-gradient(135deg, var(--surface) 0%, #1b2030 100%);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 20px 22px;
    margin-bottom: 20px;
  }
  .ai-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 10px;
  }
  .ai-title { font-size: 17px; font-weight: 700; }
  .badge {
    display: inline-flex;
    align-items: center;
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 600;
  }
  .badge.amber { background: var(--amber-soft); color: #fbbf24; border: 1px solid rgba(245,158,11,0.35); }
  .badge.red { background: var(--red-soft); color: #fb7185; border: 1px solid rgba(244,63,94,0.35); }
  .badge.blue { background: var(--blue-soft); color: #60a5fa; border: 1px solid rgba(59,130,246,0.35); }
  .badge.green { background: var(--green-soft); color: #34d399; border: 1px solid rgba(16,185,129,0.35); }
  .ai-summary { margin: 0 0 14px; font-size: 14px; color: #dbe2f0; }
  .ai-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 12px;
  }
  .ai-point {
    background: rgba(15, 17, 23, 0.55);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 12px 14px;
  }
  .ai-point strong { display: block; font-size: 13px; color: #c7d2fe; margin-bottom: 4px; }
  .ai-point span { font-size: 12.5px; color: var(--muted); }

  .split {
    display: grid;
    grid-template-columns: 380px 1fr;
    gap: 20px;
    align-items: start;
  }
  @media (max-width: 1024px) {
    .split { grid-template-columns: 1fr; }
  }
  .panel {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 16px;
  }
  .panel.sticky { position: sticky; top: 84px; max-height: calc(100vh - 104px); overflow-y: auto; }
  .panel-title {
    font-size: 15px;
    font-weight: 700;
    margin: 0 0 12px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .meta-line { font-size: 12px; color: var(--muted); margin-bottom: 12px; }
  .my-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 10px;
    margin-bottom: 14px;
  }
  .thumb-box {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 10px;
    overflow: hidden;
    cursor: zoom-in;
    transition: transform .15s, border-color .15s;
  }
  .thumb-box:hover { transform: translateY(-2px); border-color: var(--accent); }
  .thumb-box img { width: 100%; height: 155px; object-fit: cover; display: block; }
  .thumb-cap { padding: 6px 8px; font-size: 11px; color: var(--muted); }

  .my-rev-card {
    background: rgba(16, 185, 129, 0.08);
    border: 1px solid rgba(16, 185, 129, 0.28);
    border-radius: 12px;
    padding: 10px;
    margin-bottom: 10px;
  }
  .my-rev-card img { width: 100%; max-height: 240px; object-fit: cover; border-radius: 8px; cursor: zoom-in; margin-bottom: 6px; }
  .my-rev-card p { margin: 4px 0 0; font-size: 12px; color: #d1fae5; }

  .filter-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 14px;
    align-items: center;
    justify-content: space-between;
  }
  .filter-group { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip {
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--muted);
    padding: 5px 11px;
    border-radius: 999px;
    font-size: 12px;
    cursor: pointer;
    transition: all .15s;
  }
  .chip.active { background: var(--accent-soft); border-color: var(--accent); color: #e0e7ff; font-weight: 600; }
  .chip.neg.active { background: var(--red-soft); border-color: var(--red); color: #fda4af; }

  .ext-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(255px, 1fr));
    gap: 14px;
  }
  .ext-card {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 14px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    transition: transform .15s, border-color .15s;
  }
  .ext-card:hover { transform: translateY(-2px); border-color: var(--accent); }
  .ext-card.negative { border-color: rgba(244, 63, 94, 0.45); }
  .ext-img-wrap { position: relative; cursor: zoom-in; background: #0b0d12; }
  .ext-img-wrap img { width: 100%; height: 230px; object-fit: cover; display: block; }
  .plat-pill {
    position: absolute;
    top: 8px;
    left: 8px;
    padding: 3px 8px;
    border-radius: 6px;
    font-size: 11px;
    font-weight: 700;
    background: rgba(15,17,23,0.82);
    color: #fff;
    border: 1px solid rgba(255,255,255,0.16);
  }
  .sent-pill {
    position: absolute;
    top: 8px;
    right: 8px;
    padding: 3px 8px;
    border-radius: 6px;
    font-size: 11px;
    font-weight: 700;
  }
  .sent-pill.negative { background: rgba(244,63,94,0.92); color: #fff; }
  .sent-pill.positive { background: rgba(16,185,129,0.88); color: #fff; }
  .ext-body { padding: 11px 12px 13px; display: flex; flex-direction: column; gap: 6px; flex: 1; }
  .ext-shop { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; font-size: 12.5px; font-weight: 600; }
  .ext-price { color: #fbbf24; font-weight: 700; white-space: nowrap; }
  .ext-sku { font-size: 11.5px; color: var(--muted); }
  .ext-text { font-size: 12.5px; color: #e2e8f0; margin: 2px 0 4px; flex: 1; }
  .ext-foot { font-size: 11.5px; display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--border); padding-top: 7px; }

  /* Lightbox */
  .lightbox {
    position: fixed;
    inset: 0;
    z-index: 100;
    background: rgba(5, 7, 12, 0.92);
    display: none;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    padding: 24px;
  }
  .lightbox.open { display: flex; }
  .lightbox img { max-width: 90vw; max-height: 78vh; border-radius: 10px; box-shadow: 0 20px 60px rgba(0,0,0,0.6); }
  .lb-caption { margin-top: 12px; max-width: 820px; text-align: center; font-size: 13.5px; color: #e2e8f0; }
  .lb-close {
    position: fixed;
    top: 18px;
    right: 24px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    color: #fff;
    width: 40px;
    height: 40px;
    border-radius: 999px;
    font-size: 20px;
    cursor: pointer;
  }
</style>
</head>
<body>
<header>
  <div class="brand">
    <h1>🧸 抱抱玩具屋 · 多平台商品评价图对比看板</h1>
    <p id="header-meta">本店基准 vs 1688 货源 / 淘宝天猫同行 / 小红书买家实拍（点击任意图片放大对比）</p>
  </div>
  <div class="tabs" id="product-tabs"></div>
</header>

<div class="container" id="app"></div>

<div class="lightbox" id="lightbox" onclick="if(event.target===this) closeLightbox()">
  <button class="lb-close" onclick="closeLightbox()">×</button>
  <img id="lb-img" src="" alt="" />
  <div class="lb-caption" id="lb-cap"></div>
</div>

<script>
const DATA = ${JSON.stringify(manifest)};

let activeSlug = DATA.products[0].slug;
let activePlatform = 'all';
let activeSentiment = 'all';

function esc(s) {
  return String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function openLightbox(src, cap) {
  document.getElementById('lb-img').src = src;
  document.getElementById('lb-cap').textContent = cap || '';
  document.getElementById('lightbox').classList.add('open');
}
function closeLightbox() {
  document.getElementById('lightbox').classList.remove('open');
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeLightbox(); });

function renderTabs() {
  const wrap = document.getElementById('product-tabs');
  wrap.innerHTML = DATA.products.map(p => {
    const cnt = p.myMain.length + p.myReviews.reduce((a,r)=>a+r.images.length,0) + p.externalItems.length;
    return \`<button class="tab-btn \${p.slug===activeSlug?'active':''}" onclick="selectProduct('\${p.slug}')">\${esc(p.alias)} (\${cnt}图)</button>\`;
  }).join('');
  document.getElementById('header-meta').textContent =
    \`共 3 款重点品 · \${DATA.totalLocalImages} 张本地高清实拍图（本店基准 + 1688 + 淘宝/天猫 + 小红书） · 抖音真机待连机补采\`;
}

function selectProduct(slug) {
  activeSlug = slug;
  activePlatform = 'all';
  activeSentiment = 'all';
  render();
}
function setPlatform(p) { activePlatform = p; render(); }
function setSentiment(s) { activeSentiment = s; render(); }

function render() {
  renderTabs();
  const p = DATA.products.find(x => x.slug === activeSlug);
  const filtered = p.externalItems.filter(item => {
    if (activePlatform !== 'all' && item.platform !== activePlatform) return false;
    if (activeSentiment !== 'all' && item.sentiment !== activeSentiment) return false;
    return true;
  });

  const c1688 = p.externalItems.filter(i => i.platform === '1688').length;
  const cTb = p.externalItems.filter(i => i.platform === 'taobao').length;
  const cXhs = p.externalItems.filter(i => i.platform === 'xiaohongshu').length;
  const cNeg = p.externalItems.filter(i => i.sentiment === 'negative').length;

  const app = document.getElementById('app');
  app.innerHTML = \`
    <section class="ai-card">
      <div class="ai-head">
        <div class="ai-title">🤖 AI 视觉对比诊断 · \${esc(p.alias)}</div>
        <span class="badge \${esc(p.analysis.verdictTone)}">\${esc(p.analysis.verdictBadge)}</span>
      </div>
      <p class="ai-summary">\${esc(p.analysis.summary)}</p>
      <div class="ai-grid">
        \${p.analysis.points.map(pt => \`
          <div class="ai-point">
            <strong>\${esc(pt.label)}</strong>
            <span>\${esc(pt.detail)}</span>
          </div>
        \`).join('')}
      </div>
    </section>

    <div class="split">
      <aside class="panel sticky">
        <div class="panel-title">
          <span>🏠 本店商品基准（抖店）</span>
          <span class="badge green">\${esc(p.price)}</span>
        </div>
        <div class="meta-line">ID: \${esc(p.product_id)}<br/>\${esc(p.title)}</div>

        <div class="my-grid">
          \${p.myMain.map(m => \`
            <div class="thumb-box" onclick="openLightbox('\${esc(m.src)}', '\${esc(p.alias + ' - ' + m.label)}')">
              <img src="\${esc(m.src)}" loading="lazy" />
              <div class="thumb-cap">\${esc(m.label)}</div>
            </div>
          \`).join('')}
        </div>

        <div class="panel-title" style="margin-top:6px;">
          <span>📸 本店买家实拍评价</span>
          <span style="font-size:12px;color:var(--muted)">\${p.myReviews.length} 条有图</span>
        </div>
        \${p.myReviews.length === 0 ? '<div class="meta-line">本店该商品目前暂无买家晒图评价。</div>' : p.myReviews.map(r => \`
          <div class="my-rev-card">
            \${r.images.map(im => \`<img src="\${esc(im)}" onclick="openLightbox('\${esc(im)}', '\${esc('本店买家实拍 | ' + r.sku + ' | ' + r.content)}')" />\`).join('')}
            <div style="font-size:11px;color:#6ee7b7">\${esc(r.rating)} · \${esc(r.sku)} · \${esc(r.date)}</div>
            <p>\${esc(r.content)}</p>
          </div>
        \`).join('')}
      </aside>

      <main class="panel">
        <div class="panel-title">
          <span>🔍 多平台同行 & 买家实拍评价图</span>
          <span style="font-size:12px;color:var(--muted)">当前显示 \${filtered.length} / \${p.externalItems.length} 张</span>
        </div>

        <div class="filter-bar">
          <div class="filter-group">
            <button class="chip \${activePlatform==='all'?'active':''}" onclick="setPlatform('all')">全部平台 (\${p.externalItems.length})</button>
            <button class="chip \${activePlatform==='1688'?'active':''}" onclick="setPlatform('1688')">1688 货源 (\${c1688})</button>
            <button class="chip \${activePlatform==='taobao'?'active':''}" onclick="setPlatform('taobao')">淘宝 / 天猫 (\${cTb})</button>
            <button class="chip \${activePlatform==='xiaohongshu'?'active':''}" onclick="setPlatform('xiaohongshu')">小红书实拍 (\${cXhs})</button>
          </div>
          <div class="filter-group">
            <button class="chip \${activeSentiment==='all'?'active':''}" onclick="setSentiment('all')">全部评价</button>
            <button class="chip neg \${activeSentiment==='negative'?'active':''}" onclick="setSentiment('negative')">⚠️ 仅看中差评/避雷 (\${cNeg})</button>
            <button class="chip \${activeSentiment==='positive'?'active':''}" onclick="setSentiment('positive')">✅ 仅看好评/晒单</button>
          </div>
        </div>

        <div class="ext-grid">
          \${filtered.map(item => \`
            <article class="ext-card \${item.sentiment}">
              <div class="ext-img-wrap" onclick="openLightbox('\${esc(item.src)}', '\${esc(item.platformLabel + ' | ' + item.shop + ' (' + item.price + ') | ' + item.content)}')">
                <img src="\${esc(item.src)}" loading="lazy" />
                <span class="plat-pill">\${esc(item.platformLabel)}</span>
                <span class="sent-pill \${item.sentiment}">\${esc(item.tag || (item.sentiment==='negative'?'中差评':'好评'))}</span>
              </div>
              <div class="ext-body">
                <div class="ext-shop">
                  <span>\${esc(item.shop)}</span>
                  <span class="ext-price">\${esc(item.price)}</span>
                </div>
                <div class="ext-sku">\${esc(item.sku)}</div>
                <p class="ext-text">\${esc(item.content)}</p>
                <div class="ext-foot">
                  <span style="color:var(--muted)">\${esc(item.src.split('/').pop())}</span>
                  \${item.url ? \`<a href="\${esc(item.url)}" target="_blank" rel="noopener">查看原链接 ↗</a>\` : ''}
                </div>
              </div>
            </article>
          \`).join('')}
        </div>
      </main>
    </div>
  \`;
}

render();
</script>
</body>
</html>`;

const htmlPath = path.join(targetDir, '对比看板.html');
fs.writeFileSync(htmlPath, html, 'utf8');
console.log('Generated:', htmlPath, 'Total images:', manifest.totalLocalImages);
