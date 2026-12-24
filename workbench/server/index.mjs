import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 4180;
const WORKBENCH_DIR = path.resolve(__dirname, '..');
const ROOT_DIR = path.resolve(WORKBENCH_DIR, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const REPORTS_DIR = path.join(DATA_DIR, 'reports');
const ASSETS_DIR = path.join(DATA_DIR, 'assets');
const COMP_SNAPS_DIR = path.join(DATA_DIR, 'competitor_snapshots');
const OPS_DB_PATH = path.join(DATA_DIR, 'ops_data.db');
const PRICING_DIR = path.join(REPORTS_DIR, 'pricing');
const WEB_DIST_DIR = path.join(WORKBENCH_DIR, 'web', 'dist');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};

const BOOT_ID = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
const sseClients = new Set();

function broadcastEvent(event, payload = {}) {
  const frame = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(frame);
    } catch {
      sseClients.delete(res);
    }
  }
}

function setupWatchers() {
  const timers = new Map();
  const emitDebounced = (key, event, payload, delay = 250) => {
    clearTimeout(timers.get(key));
    timers.set(
      key,
      setTimeout(() => {
        timers.delete(key);
        broadcastEvent(event, payload);
      }, delay)
    );
  };

  const watchDirSafe = (scope, dir) => {
    if (!fs.existsSync(dir)) return;
    try {
      const w = fs.watch(dir, { recursive: true }, (_eventType, filename) => {
        const clean = String(filename || '').replace(/\\/g, '/');
        if (clean && /(^|\/)\.|~$|\.tmp$|\.part$|\.swp$/i.test(clean)) return;
        emitDebounced(
          `watch-${scope}-${clean}`,
          'data',
          { scope, file: clean, ts: Date.now() },
          250
        );
      });
      w.on('error', () => {});
    } catch (err) {
      console.warn(`[watch] 无法监听 ${dir}:`, err.message);
    }
  };

  watchDirSafe('reports', REPORTS_DIR);
  watchDirSafe('assets', ASSETS_DIR);
  watchDirSafe('competitor_snapshots', COMP_SNAPS_DIR);

  if (fs.existsSync(OPS_DB_PATH)) {
    try {
      const w = fs.watch(OPS_DB_PATH, () => {
        emitDebounced(
          'watch-ops-db',
          'data',
          { scope: 'ops_db', file: 'ops_data.db', ts: Date.now() },
          350
        );
      });
      w.on('error', () => {});
    } catch (err) {
      console.warn('[watch] 无法监听 ops_data.db:', err.message);
    }
  }

  // Heartbeat keep-alive every 25s
  setInterval(() => {
    for (const res of sseClients) {
      try {
        res.write(': ping\n\n');
      } catch {
        sseClients.delete(res);
      }
    }
  }, 25000).unref();
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

function sendFile(res, filePath, cacheControl = 'no-store') {
  try {
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('文件不存在');
      return;
    }
    const stat = fs.statSync(filePath);
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': cacheControl,
    });
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(`读取文件失败: ${err.message}`);
  }
}

function safeResolve(baseDir, relPath) {
  const clean = String(relPath || '').replace(/\\/g, '/').replace(/^\/+/, '');
  if (clean.includes('\0')) return null;
  const full = path.resolve(baseDir, clean);
  const baseNorm = path.resolve(baseDir);
  if (full !== baseNorm && !full.startsWith(baseNorm + path.sep)) {
    return null;
  }
  return full;
}

function readJsonSafe(filePath) {
  try {
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) return null;
    const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function readTextSafe(filePath, maxBytes = 512 * 1024) {
  try {
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) return null;
    const stat = fs.statSync(filePath);
    if (stat.size <= maxBytes) {
      return fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
    }
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(maxBytes);
    fs.readSync(fd, buf, 0, maxBytes, 0);
    fs.closeSync(fd);
    return buf.toString('utf8').replace(/^\uFEFF/, '') + '\n\n...（文件较大，已截断预览）';
  } catch {
    return null;
  }
}

/**
 * RFC 4180 compliant CSV parser handling UTF-8 BOM, quoted fields,
 * escaped quotes (""), embedded commas, and CRLF/LF line endings.
 */
function parseCsv(text) {
  if (!text) return { headers: [], rows: [] };
  const clean = text.replace(/^\uFEFF/, '');
  const records = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      field = '';
      if (row.some((c) => c.length > 0)) records.push(row);
      row = [];
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      field = '';
      if (row.some((c) => c.length > 0)) records.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((c) => c.length > 0)) records.push(row);

  if (records.length === 0) return { headers: [], rows: [] };
  const headers = records[0];
  const rows = records.slice(1).map((cols) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] ?? '';
    });
    return obj;
  });
  return { headers, rows };
}

function parseNumericValue(raw) {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim().replace(/,/g, '').replace(/[¥元%]/g, '');
  if (!s) return null;
  if (s.endsWith('万')) {
    const n = parseFloat(s.slice(0, -1));
    return Number.isFinite(n) ? n * 10000 : null;
  }
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}

function listDailySummary() {
  const csvPath = path.join(REPORTS_DIR, 'daily_summary.csv');
  const raw = readTextSafe(csvPath, 1024 * 1024);
  if (!raw) return { headers: [], rows: [], dates: [] };
  const { headers, rows } = parseCsv(raw);
  const enriched = rows
    .filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r['日期'] || ''))
    .map((r) => ({
      ...r,
      _date: r['日期'],
      _exposure: parseNumericValue(r['曝光(商品曝光人数)']),
      _clicks: parseNumericValue(r['点击(商品点击人数)']),
      _orders: parseNumericValue(r['成交(总单数)']),
      _validOrders: parseNumericValue(r['有效单数']),
      _refundOrders: parseNumericValue(r['退款/取消单数']),
      _gmv: parseNumericValue(r['实付金额(元)']),
      _cost: parseNumericValue(r['采购成本(元)']),
      _grossProfit: parseNumericValue(r['毛利-有效单(元)']),
      _netProfit: parseNumericValue(r['全店净利-含未退采购(元)']),
      _score: parseNumericValue(r['体验分']),
      _marginPct: parseNumericValue(r['利润率']),
    }))
    .sort((a, b) => a._date.localeCompare(b._date));

  const dates = enriched.map((r) => r._date);
  return { headers, rows: enriched, dates };
}

function isDirEntry(entry, fullPath) {
  if (entry.isDirectory()) return true;
  if (entry.isSymbolicLink()) {
    try {
      return fs.statSync(fullPath).isDirectory();
    } catch {
      return false;
    }
  }
  return false;
}

function listReportFiles() {
  const results = [];
  if (!fs.existsSync(REPORTS_DIR)) return results;

  const classify = (relPath, name) => {
    const lower = relPath.toLowerCase();
    if (lower.includes('compass_patrol')) return '罗盘巡店';
    if (lower.includes('dongxiao_cleanup')) return '滞销清理';
    if (lower.includes('copyright_audit')) return '版权排雷';
    if (lower.includes('competitor')) return '竞店巡检';
    if (lower.includes('main_image_optimization')) return '主图优化';
    if (lower.startsWith('pricing/')) return '新品定价';
    if (/^\d{4}-\d{2}-\d{2}_日报\.(md|html)$/i.test(name)) return '日报文档';
    if (lower.endsWith('.html')) return '历史 HTML';
    return '其他报告';
  };

  const walk = (dir, prefix = '') => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      if (isDirEntry(entry, full)) {
        if (entry.name === 'snaps' || entry.name === 'snapshots') continue;
        walk(full, prefix ? `${prefix}/${entry.name}` : entry.name);
        continue;
      }
      const ext = path.extname(entry.name).toLowerCase();
      if (ext !== '.md' && ext !== '.html') continue;
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      const stat = fs.statSync(full);
      const dateMatch = entry.name.match(/(\d{4}-\d{2}-\d{2})/);
      results.push({
        name: entry.name,
        rel,
        ext,
        category: classify(rel, entry.name),
        date: dateMatch ? dateMatch[1] : '',
        size: stat.size,
        mtimeMs: stat.mtimeMs,
        rawUrl: `/reports-raw/${rel.split('/').map(encodeURIComponent).join('/')}`,
      });
    }
  };

  walk(REPORTS_DIR);
  return results.sort((a, b) => {
    if (a.date && b.date && a.date !== b.date) return b.date.localeCompare(a.date);
    return b.mtimeMs - a.mtimeMs;
  });
}

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);

function toFileApiUrl(absPath) {
  const rel = path.relative(DATA_DIR, absPath).replace(/\\/g, '/');
  return `/api/file?path=${rel.split('/').map(encodeURIComponent).join('/')}`;
}

function loadKnownProductNames() {
  const map = new Map();
  if (!fs.existsSync(REPORTS_DIR)) return map;

  // 1) Read from main_image_optimization_*.json
  try {
    for (const name of fs.readdirSync(REPORTS_DIR)) {
      if (!/^main_image_optimization_.*\.json$/i.test(name)) continue;
      const parsed = readJsonSafe(path.join(REPORTS_DIR, name));
      if (parsed?.product_id && parsed?.product_name) {
        map.set(String(parsed.product_id), String(parsed.product_name));
      }
    }
  } catch {}

  // 2) Read from *_商品曝光.csv (latest first)
  try {
    const csvFiles = fs
      .readdirSync(REPORTS_DIR)
      .filter((f) => /^\d{4}-\d{2}-\d{2}_商品曝光\.csv$/i.test(f))
      .sort()
      .reverse();
    for (const name of csvFiles) {
      const raw = readTextSafe(path.join(REPORTS_DIR, name), 512 * 1024);
      if (!raw) continue;
      const { rows } = parseCsv(raw);
      for (const r of rows) {
        const id = String(r['商品ID'] || r['product_id'] || '').trim();
        const pname = String(r['商品名称'] || r['product_name'] || '').trim();
        if (id && pname && !map.has(id)) {
          map.set(id, pname);
        }
      }
    }
  } catch {}

  // 3) Read from pricing/*.json
  if (fs.existsSync(PRICING_DIR)) {
    try {
      for (const name of fs.readdirSync(PRICING_DIR)) {
        if (!/\.json$/i.test(name)) continue;
        const parsed = readJsonSafe(path.join(PRICING_DIR, name));
        if (!Array.isArray(parsed?.products)) continue;
        for (const p of parsed.products) {
          const id = String(p?.product_id || '').trim();
          const pname = String(p?.name || '').trim();
          if (id && pname && !map.has(id)) {
            map.set(id, pname);
          }
        }
      }
    } catch {}
  }

  return map;
}

function classifyAssetImage(relInProduct, fileName) {
  const lowerRel = relInProduct.toLowerCase();
  if (fileName.includes('对比看板') || fileName.includes('看板')) return 'board';
  if (lowerRel.startsWith('competitors/') || /^c\d+_|^comp\d*_|竞品/i.test(fileName)) return 'competitors';
  if (lowerRel.startsWith('raw/') || /旧图|原图|main\d+\./i.test(fileName)) return 'ours';
  if (/^方案[A-Z]|候选|optimized/i.test(fileName)) return 'candidates';
  return 'candidates';
}

function pickCoverImage(groups, all) {
  const byPref = [
    groups.candidates.find((i) => /方案C.*加词/.test(i.name)),
    groups.candidates.find((i) => /^方案A/.test(i.name)),
    groups.candidates[0],
    groups.ours.find((i) => /^main1\./i.test(i.name)),
    groups.ours[0],
    all[0],
  ];
  return byPref.find(Boolean)?.url || '';
}

function buildMainImageAssetsIndex() {
  const mainImagesRoot = path.join(ASSETS_DIR, 'main_images');
  const knownNames = loadKnownProductNames();
  const products = {};
  let totalImages = 0;

  if (!fs.existsSync(mainImagesRoot)) {
    return { products, count: 0, totalImages: 0 };
  }

  const dirs = fs
    .readdirSync(mainImagesRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
    .map((d) => d.name)
    .sort();

  for (const productId of dirs) {
    const productDir = path.join(mainImagesRoot, productId);
    const all = [];
    const groups = {
      candidates: [],
      board: [],
      ours: [],
      competitors: [],
    };

    const walk = (dir, prefix = '') => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name.startsWith('.')) continue;
        const full = path.join(dir, entry.name);
        const relInProduct = prefix ? `${prefix}/${entry.name}` : entry.name;
        if (entry.isDirectory()) {
          walk(full, relInProduct);
          continue;
        }
        const ext = path.extname(entry.name).toLowerCase();
        if (!IMAGE_EXTS.has(ext)) continue;
        const stat = fs.statSync(full);
        const group = classifyAssetImage(relInProduct, entry.name);
        const item = {
          name: entry.name,
          rel: path.relative(DATA_DIR, full).replace(/\\/g, '/'),
          relInProduct,
          url: toFileApiUrl(full),
          group,
          size: stat.size,
          mtimeMs: stat.mtimeMs,
        };
        all.push(item);
        groups[group].push(item);
      }
    };

    walk(productDir);
    if (all.length === 0) continue;

    // Sort deterministically inside each group
    for (const k of Object.keys(groups)) {
      groups[k].sort((a, b) => a.relInProduct.localeCompare(b.relInProduct, 'zh-CN'));
    }

    const latestMtimeMs = Math.max(...all.map((i) => i.mtimeMs));
    const d = new Date(latestMtimeMs);
    const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;

    products[productId] = {
      product_id: productId,
      product_name: knownNames.get(productId) || `商品 ${productId.slice(-6)}`,
      cover: pickCoverImage(groups, all),
      total: all.length,
      latestMtimeMs,
      date: dateStr,
      groups,
    };
    totalImages += all.length;
  }

  return { products, count: Object.keys(products).length, totalImages };
}

function listMainImageBoards() {
  const items = [];
  const jsonProductIds = new Set();

  if (fs.existsSync(REPORTS_DIR)) {
    const files = fs
      .readdirSync(REPORTS_DIR)
      .filter((f) => /^main_image_optimization_.*\.(json|html)$/i.test(f));

    for (const name of files) {
      const full = path.join(REPORTS_DIR, name);
      const stat = fs.statSync(full);
      const ext = path.extname(name).toLowerCase();
      const dateMatch = name.match(/(\d{4}-\d{2}-\d{2})/);
      const item = {
        name,
        rel: name,
        type: 'file',
        format: ext === '.json' ? 'json' : 'html',
        date: dateMatch ? dateMatch[1] : '',
        size: stat.size,
        mtimeMs: stat.mtimeMs,
        rawUrl: `/reports-raw/${encodeURIComponent(name)}`,
        title: name.replace(/\.(json|html)$/i, ''),
        product_id: '',
        product_name: '',
        data: null,
      };
      if (ext === '.json') {
        const parsed = readJsonSafe(full);
        if (parsed) {
          item.title = parsed.title || item.title;
          item.date = parsed.date || item.date;
          item.product_id = String(parsed.product_id || '');
          item.product_name = parsed.product_name || '';
          item.data = parsed;
          if (item.product_id) jsonProductIds.add(item.product_id);
        }
      }
      items.push(item);
    }
  }

  // Auto-generate virtual native boards for asset directories without a JSON report
  const assetsIndex = buildMainImageAssetsIndex();
  for (const [productId, entry] of Object.entries(assetsIndex.products)) {
    if (jsonProductIds.has(productId)) continue;
    const cards = [];
    entry.groups.candidates.forEach((img, idx) => {
      cards.push({
        id: `auto-cand-${idx}`,
        group: 'candidate',
        label: img.name.replace(/\.[^.]+$/, ''),
        badge: img.name.includes('方案A')
          ? '方案A'
          : img.name.includes('方案B')
            ? '方案B'
            : img.name.includes('方案C')
              ? '方案C'
              : '候选图',
        badge_color: img.name.includes('加词') || img.name.includes('方案A') ? 'red' : 'orange',
        image_url: img.url,
        title: img.name.replace(/\.[^.]+$/, ''),
        desc: `自动扫描自 data/assets/main_images/${productId}/${img.relInProduct}`,
        source_url: '',
        highlight: idx === 0,
      });
    });
    entry.groups.ours.forEach((img, idx) => {
      cards.push({
        id: `auto-ours-${idx}`,
        group: 'ours',
        label: '原图/旧图',
        badge: '原图对照',
        badge_color: 'dark',
        image_url: img.url,
        title: img.name.replace(/\.[^.]+$/, ''),
        desc: `自动扫描自 data/assets/main_images/${productId}/${img.relInProduct}`,
        source_url: '',
      });
    });
    entry.groups.competitors.forEach((img, idx) => {
      cards.push({
        id: `auto-comp-${idx}`,
        group: 'competitor',
        label: `竞品参考 ${idx + 1}`,
        badge: '竞品参考',
        badge_color: 'dark',
        image_url: img.url,
        title: img.name.replace(/\.[^.]+$/, ''),
        desc: `自动扫描自 data/assets/main_images/${productId}/${img.relInProduct}`,
        source_url: '',
      });
    });

    const shortName =
      entry.product_name.length > 26
        ? entry.product_name.slice(0, 26) + '…'
        : entry.product_name;

    items.push({
      name: `auto-assets:${productId}`,
      rel: `assets/main_images/${productId}`,
      type: 'auto-assets',
      format: 'json',
      date: entry.date,
      size: 0,
      mtimeMs: entry.latestMtimeMs,
      rawUrl: '',
      title: `[图集] ${shortName}（${entry.total} 张）`,
      product_id: productId,
      product_name: entry.product_name,
      data: {
        date: entry.date,
        title: `${entry.product_name}（${productId}）· 本地图集自动聚合`,
        product_id: productId,
        product_name: entry.product_name,
        board_images: entry.groups.board.map((img) => ({
          title: img.name.replace(/\.[^.]+$/, ''),
          image_url: img.url,
          desc: `data/assets/main_images/${productId}/${img.relInProduct}`,
        })),
        cards,
        notes: `该商品目录（data/assets/main_images/${productId}/）共包含 ${entry.total} 张本地图片（候选 ${entry.groups.candidates.length} / 对比看板 ${entry.groups.board.length} / 原图 ${entry.groups.ours.length} / 竞品 ${entry.groups.competitors.length}），由工作台自动聚合展示。`,
      },
    });
  }

  return items.sort((a, b) => {
    if (a.type !== b.type && (a.type === 'file' || b.type === 'file')) {
      if (a.date === b.date) return a.type === 'file' ? -1 : 1;
    }
    if (a.date !== b.date) return (b.date || '').localeCompare(a.date || '');
    if (a.format !== b.format) return a.format === 'json' ? -1 : 1;
    return b.mtimeMs - a.mtimeMs;
  });
}

function listPricingBoards() {
  if (!fs.existsSync(PRICING_DIR)) return [];
  const files = fs
    .readdirSync(PRICING_DIR)
    .filter((f) => /\.(json|html)$/i.test(f) && !f.startsWith('.'));

  const items = [];
  for (const name of files) {
    const full = path.join(PRICING_DIR, name);
    const stat = fs.statSync(full);
    if (!stat.isFile()) continue;
    const ext = path.extname(name).toLowerCase();
    const dateMatch = name.match(/(\d{4}-\d{2}-\d{2})/);
    const item = {
      name,
      rel: `pricing/${name}`,
      format: ext === '.json' ? 'json' : 'html',
      date: dateMatch ? dateMatch[1] : '',
      size: stat.size,
      mtimeMs: stat.mtimeMs,
      rawUrl: `/reports-raw/pricing/${encodeURIComponent(name)}`,
      title: name.replace(/\.(json|html)$/i, ''),
      productCount: 0,
      data: null,
    };
    if (ext === '.json') {
      const parsed = readJsonSafe(full);
      if (parsed) {
        item.title = parsed.title || item.title;
        item.date = parsed.date || item.date;
        item.productCount = Array.isArray(parsed.products) ? parsed.products.length : 0;
        item.data = parsed;
      }
    }
    items.push(item);
  }

  return items.sort((a, b) => {
    if (a.date !== b.date) return (b.date || '').localeCompare(a.date || '');
    if (a.format !== b.format) return a.format === 'json' ? -1 : 1;
    return b.mtimeMs - a.mtimeMs;
  });
}

function normalizeSelectionMediaUrl(raw, baseDirAbs) {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/api/file?')) return trimmed;
  if (trimmed.startsWith('/')) return trimmed;

  const clean = trimmed.replace(/\\/g, '/').replace(/^\.\//, '');
  let absPath = '';
  if (/^data\//i.test(clean)) {
    absPath = safeResolve(DATA_DIR, clean.slice(5));
  } else if (/^(reports|assets|competitor_snapshots)\//i.test(clean)) {
    absPath = safeResolve(DATA_DIR, clean);
  } else if (baseDirAbs) {
    absPath = safeResolve(baseDirAbs, clean);
    // Ensure resolved path is still within DATA_DIR
    if (absPath) {
      const dataNorm = path.resolve(DATA_DIR);
      if (absPath !== dataNorm && !absPath.startsWith(dataNorm + path.sep)) {
        absPath = '';
      }
    }
  }
  if (!absPath) return '';
  return toFileApiUrl(absPath);
}

function normalizeSelectionBatch(parsed, jsonAbsPath) {
  if (!parsed || typeof parsed !== 'object') return null;
  const dirAbs = path.dirname(jsonAbsPath);
  const items = Array.isArray(parsed.items)
    ? parsed.items.map((it) => {
        if (!it || typeof it !== 'object') return it;
        const next = { ...it };
        if (next.image) {
          next.image_raw = next.image;
          next.image = normalizeSelectionMediaUrl(next.image, dirAbs);
        }
        if (Array.isArray(next.screenshots)) {
          next.screenshots = next.screenshots.map((sc) => {
            if (!sc || typeof sc !== 'object') return sc;
            const scNext = { ...sc };
            if (scNext.src) {
              scNext.src_raw = scNext.src;
              scNext.src = normalizeSelectionMediaUrl(scNext.src, dirAbs);
            }
            return scNext;
          });
        }
        return next;
      })
    : [];

  const rejected = Array.isArray(parsed.rejected)
    ? parsed.rejected.map((r) => {
        if (!r || typeof r !== 'object') return r;
        const next = { ...r };
        if (next.image) {
          next.image_raw = next.image;
          next.image = normalizeSelectionMediaUrl(next.image, dirAbs);
        }
        return next;
      })
    : [];

  return {
    ...parsed,
    items,
    rejected,
  };
}

function listSelectionData() {
  const batches = [];
  const seenFiles = new Set();

  const tryAddBatch = (fullPath) => {
    const norm = path.resolve(fullPath);
    if (seenFiles.has(norm)) return;
    seenFiles.add(norm);
    const parsed = readJsonSafe(fullPath);
    if (!parsed) return;
    const stat = fs.statSync(fullPath);
    const dirAbs = path.dirname(fullPath);
    const rel = path.relative(REPORTS_DIR, fullPath).replace(/\\/g, '/');
    const relData = path.relative(DATA_DIR, fullPath).replace(/\\/g, '/');
    const dateMatch = rel.match(/(\d{4}-\d{2}-\d{2})/);
    const reportMdPath = path.join(dirAbs, 'report.md');
    const indexHtmlPath = path.join(dirAbs, 'index.html');
    const normalized = normalizeSelectionBatch(parsed, fullPath);

    batches.push({
      id: rel,
      name: path.basename(fullPath),
      rel,
      fileUrl: toFileApiUrl(fullPath),
      relData,
      date: parsed.date || (dateMatch ? dateMatch[1] : ''),
      title: parsed.title || path.basename(dirAbs) || path.basename(fullPath, '.json'),
      mtimeMs: stat.mtimeMs,
      size: stat.size,
      reportMdUrl: fs.existsSync(reportMdPath) ? `/api/file?path=${encodeURIComponent(path.relative(DATA_DIR, reportMdPath).replace(/\\/g, '/'))}` : null,
      indexHtmlUrl: fs.existsSync(indexHtmlPath) ? `/reports-raw/${path.relative(REPORTS_DIR, indexHtmlPath).replace(/\\/g, '/').split('/').map(encodeURIComponent).join('/')}` : null,
      data: normalized,
    });
  };

  if (fs.existsSync(REPORTS_DIR)) {
    // 1) Recursively find any selection.json under data/reports/
    const walkSelection = (dir) => {
      let entries = [];
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of entries) {
        if (entry.name.startsWith('.')) continue;
        const full = path.join(dir, entry.name);
        if (isDirEntry(entry, full)) {
          if (entry.name === 'snaps' || entry.name === 'snapshots') continue;
          walkSelection(full);
          continue;
        }
        if (/^selection\.json$/i.test(entry.name)) {
          tryAddBatch(full);
        }
      }
    };
    walkSelection(REPORTS_DIR);

    // 2) Also scan data/reports/selection/*.json
    const selectionDir = path.join(REPORTS_DIR, 'selection');
    if (fs.existsSync(selectionDir) && fs.statSync(selectionDir).isDirectory()) {
      for (const entry of fs.readdirSync(selectionDir, { withFileTypes: true })) {
        if (entry.isFile() && /\.json$/i.test(entry.name) && !entry.name.startsWith('.')) {
          tryAddBatch(path.join(selectionDir, entry.name));
        }
      }
    }
  }

  batches.sort((a, b) => {
    if (a.date !== b.date) return (b.date || '').localeCompare(a.date || '');
    return b.mtimeMs - a.mtimeMs;
  });

  // 3) Scan competitor_shops pools & mobile candidates
  const competitorPools = [];
  const mobileCandidates = [];
  const compShopsDir = path.join(REPORTS_DIR, 'competitor_shops');
  if (fs.existsSync(compShopsDir) && fs.statSync(compShopsDir).isDirectory()) {
    const files = fs.readdirSync(compShopsDir).filter((f) => /\.json$/i.test(f) && !f.startsWith('.'));
    for (const name of files) {
      const full = path.join(compShopsDir, name);
      const stat = fs.statSync(full);
      if (!stat.isFile()) continue;
      const parsed = readJsonSafe(full);
      if (!parsed) continue;
      const rel = `competitor_shops/${name}`;
      const dateMatch = name.match(/(\d{4}-\d{2}-\d{2})/);
      const fileUrl = toFileApiUrl(full);

      if (/_competitor_shops_pool\.json$/i.test(name)) {
        const normalizeShopArr = (arr) =>
          Array.isArray(arr)
            ? arr.map((s) => ({
                ...s,
                snapshots: Array.isArray(s.snapshots)
                  ? s.snapshots.map((p) => normalizeSelectionMediaUrl(p, compShopsDir)).filter(Boolean)
                  : [],
              }))
            : [];
        competitorPools.push({
          name,
          rel,
          fileUrl,
          date: parsed.date || (dateMatch ? dateMatch[1] : ''),
          mtimeMs: stat.mtimeMs,
          data: {
            ...parsed,
            core_shops: normalizeShopArr(parsed.core_shops),
            observe_shops: normalizeShopArr(parsed.observe_shops),
          },
        });
      } else if (/_mobile_candidates\.json$/i.test(name)) {
        const shops = Array.isArray(parsed.shops)
          ? parsed.shops.map((s) => {
              const snaps = s.snapshots && typeof s.snapshots === 'object' ? { ...s.snapshots } : {};
              if (typeof snaps.pdp === 'string') {
                snaps.pdp_url = normalizeSelectionMediaUrl(snaps.pdp, compShopsDir);
              }
              if (typeof snaps.shop_sales === 'string') {
                snaps.shop_sales_url = normalizeSelectionMediaUrl(snaps.shop_sales, compShopsDir);
              }
              return { ...s, snapshots: snaps };
            })
          : [];
        mobileCandidates.push({
          name,
          rel,
          fileUrl,
          date: parsed.date || (dateMatch ? dateMatch[1] : ''),
          mtimeMs: stat.mtimeMs,
          data: { ...parsed, shops },
        });
      }
    }
  }

  competitorPools.sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.mtimeMs - a.mtimeMs);
  mobileCandidates.sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.mtimeMs - a.mtimeMs);

  // 4) Build media lookup maps (from selection batches & competitor images) for snapshot enrichment
  const imageByPid = new Map();
  const imageByCmm = new Map();
  const imageByFilename = new Map();

  const extractPid = (s) => {
    if (!s || typeof s !== 'string') return '';
    const m = s.match(/[?&](?:id|product_id)=(\d{15,22})/i) || s.match(/promotionDetail\/(\d{15,22})/i);
    return m ? m[1] : '';
  };

  for (const b of batches) {
    const items = b?.data?.items || [];
    for (const it of items) {
      if (!it || !it.image) continue;
      const pid = extractPid(it.dy) || extractPid(it.cmm);
      if (pid && !imageByPid.has(pid)) imageByPid.set(pid, it.image);
      if (it.cmm && !imageByCmm.has(it.cmm)) imageByCmm.set(it.cmm, it.image);
    }
  }

  const indexImagesInDir = (dir, depth = 0) => {
    if (depth > 3 || !fs.existsSync(dir)) return;
    let ents = [];
    try {
      ents = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of ents) {
      if (e.name.startsWith('.')) continue;
      const full = path.join(dir, e.name);
      if (isDirEntry(e, full)) {
        indexImagesInDir(full, depth + 1);
      } else if (IMAGE_EXTS.has(path.extname(e.name).toLowerCase())) {
        const key = e.name.toLowerCase();
        if (!imageByFilename.has(key)) {
          imageByFilename.set(key, toFileApiUrl(full));
        }
      }
    }
  };
  indexImagesInDir(path.join(REPORTS_DIR, 'competitor'));
  indexImagesInDir(path.join(REPORTS_DIR, 'competitor_shops'));
  indexImagesInDir(ASSETS_DIR);

  // 5) Scan data/competitor_snapshots/<YYYY-MM-DD>/*.json
  const snapshots = [];
  if (fs.existsSync(COMP_SNAPS_DIR) && fs.statSync(COMP_SNAPS_DIR).isDirectory()) {
    const entries = fs.readdirSync(COMP_SNAPS_DIR, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const dateDir = path.join(COMP_SNAPS_DIR, entry.name);
      if (isDirEntry(entry, dateDir)) {
        const dirDate = /^\d{4}-\d{2}-\d{2}$/.test(entry.name) ? entry.name : '';
        const files = fs
          .readdirSync(dateDir, { withFileTypes: true })
          .filter((f) => f.isFile() && /\.json$/i.test(f.name) && !f.name.startsWith('.'));
        for (const f of files) {
          const full = path.join(dateDir, f.name);
          const stat = fs.statSync(full);
          const parsed = readJsonSafe(full);
          if (!parsed) continue;
          const rel = path.relative(DATA_DIR, full).replace(/\\/g, '/');
          const rawProducts = Array.isArray(parsed.products) ? parsed.products : [];
          const products = rawProducts.map((p) => {
            if (!p || typeof p !== 'object') return p;
            const pid = String(p.product_id || '').trim();
            const cmm = typeof p.cmm_url === 'string' ? p.cmm_url.trim() : '';
            let imageUrl = normalizeSelectionMediaUrl(p.image || p.image_url, dateDir);
            if (!imageUrl && pid && imageByPid.has(pid)) imageUrl = imageByPid.get(pid);
            if (!imageUrl && cmm && imageByCmm.has(cmm)) imageUrl = imageByCmm.get(cmm);

            let screenshotUrl = normalizeSelectionMediaUrl(p.screenshot || p.screenshot_url, dateDir);
            if (!screenshotUrl && cmm && !/^https?:\/\//i.test(cmm)) {
              const fnMatch = cmm.match(/([A-Za-z0-9_\-\u4e00-\u9fa5]+\.(?:png|jpg|jpeg|webp))/i);
              if (fnMatch) {
                const hit = imageByFilename.get(fnMatch[1].toLowerCase());
                if (hit) screenshotUrl = hit;
              }
            }
            return {
              ...p,
              image_url: imageUrl || undefined,
              screenshot_url: screenshotUrl || undefined,
            };
          });
          snapshots.push({
            name: f.name,
            rel,
            fileUrl: toFileApiUrl(full),
            date: parsed.date || dirDate,
            shop_name: parsed.shop_name || f.name.replace(/\.json$/i, ''),
            shop_meta: parsed.shop_meta || {},
            products,
            reviews_delta: Array.isArray(parsed.reviews_delta) ? parsed.reviews_delta : [],
            mtimeMs: stat.mtimeMs,
          });
        }
      }
    }
  }
  snapshots.sort(
    (a, b) =>
      (b.date || '').localeCompare(a.date || '') ||
      (b.products?.length || 0) - (a.products?.length || 0) ||
      a.shop_name.localeCompare(b.shop_name, 'zh-CN')
  );

  return {
    batches,
    competitorPools,
    mobileCandidates,
    snapshots,
  };
}

function getDailyDetail(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return null;
  }
  const summaryAll = listDailySummary();
  const summary = summaryAll.rows.find((r) => r._date === date) || null;

  const ordersPath = path.join(REPORTS_DIR, `${date}_订单明细.csv`);
  const exposurePath = path.join(REPORTS_DIR, `${date}_商品曝光.csv`);
  const mdPath = path.join(REPORTS_DIR, `${date}_日报.md`);
  const htmlPath = path.join(REPORTS_DIR, `${date}_日报.html`);
  const rawCollectedPath = path.join(REPORTS_DIR, `${date}_raw_collected.json`);

  const orders = fs.existsSync(ordersPath) ? parseCsv(readTextSafe(ordersPath)) : { headers: [], rows: [] };
  const exposure = fs.existsSync(exposurePath) ? parseCsv(readTextSafe(exposurePath)) : { headers: [], rows: [] };
  const markdown = fs.existsSync(mdPath) ? readTextSafe(mdPath) : null;
  const hasHtml = fs.existsSync(htmlPath);
  const hasMd = fs.existsSync(mdPath);
  const hasRaw = fs.existsSync(rawCollectedPath);

  const sourceLinks = [];
  if (hasRaw) {
    const raw = readJsonSafe(rawCollectedPath);
    const known = [
      ['compassOverview', '电商罗盘总览'],
      ['miaoshou', '妙手订单利润'],
      ['experienceScore', '店铺体验分'],
      ['afterSales', '售后工作台'],
      ['comments', '评价管理'],
      ['feigeData', '飞鸽客服数据'],
    ];
    for (const [key, label] of known) {
      const u = raw?.[key]?.url;
      if (typeof u === 'string' && /^https?:\/\//i.test(u)) {
        sourceLinks.push({ key, label, url: u });
      }
    }
  }

  if (!summary && orders.rows.length === 0 && exposure.rows.length === 0 && !markdown) {
    return null;
  }

  return {
    date,
    summary,
    orders,
    exposure,
    markdown,
    htmlUrl: hasHtml ? `/reports-raw/${encodeURIComponent(`${date}_日报.html`)}` : null,
    mdUrl: hasMd ? `/api/file?path=${encodeURIComponent(`reports/${date}_日报.md`)}` : null,
    rawJsonUrl: hasRaw ? `/api/file?path=${encodeURIComponent(`reports/${date}_raw_collected.json`)}` : null,
    sourceLinks,
  };
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  let pathname = '/';
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  // Health check
  if (pathname === '/api/health' && req.method === 'GET') {
    return sendJson(res, 200, {
      ok: true,
      bootId: BOOT_ID,
      port: PORT,
      sseClients: sseClients.size,
      watched: {
        reports: fs.existsSync(REPORTS_DIR),
        assets: fs.existsSync(ASSETS_DIR),
        competitor_snapshots: fs.existsSync(COMP_SNAPS_DIR),
        ops_db: fs.existsSync(OPS_DB_PATH),
      },
      webBuilt: fs.existsSync(path.join(WEB_DIST_DIR, 'index.html')),
    });
  }

  // SSE endpoint
  if (pathname === '/api/events' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write(`event: connected\ndata: ${JSON.stringify({ bootId: BOOT_ID, ts: Date.now() })}\n\n`);
    sseClients.add(res);
    req.on('close', () => sseClients.delete(res));
    return;
  }

  // API: Daily summary
  if (pathname === '/api/daily/summary' && req.method === 'GET') {
    return sendJson(res, 200, listDailySummary());
  }

  // API: Daily detail
  if (pathname.startsWith('/api/daily/') && req.method === 'GET') {
    const date = pathname.slice('/api/daily/'.length).trim();
    const detail = getDailyDetail(date);
    if (!detail) {
      return sendJson(res, 404, { error: `未找到 ${date} 的日报数据` });
    }
    return sendJson(res, 200, detail);
  }

  // API: Assets index (auto-scanned main_images)
  if (pathname === '/api/assets/index' && req.method === 'GET') {
    return sendJson(res, 200, buildMainImageAssetsIndex());
  }

  // API: Main image boards
  if (pathname === '/api/main-image/list' && req.method === 'GET') {
    const items = listMainImageBoards();
    return sendJson(res, 200, { items });
  }

  // API: Pricing boards
  if (pathname === '/api/pricing/list' && req.method === 'GET') {
    const items = listPricingBoards();
    return sendJson(res, 200, { items });
  }

  // API: Selection center (selection.json batches + competitor pools + mobile candidates + snapshots)
  if (pathname === '/api/selection/list' && req.method === 'GET') {
    return sendJson(res, 200, listSelectionData());
  }

  // API: Reports hub list
  if (pathname === '/api/reports/list' && req.method === 'GET') {
    const items = listReportFiles();
    const categories = Array.from(new Set(items.map((i) => i.category)));
    return sendJson(res, 200, { items, categories });
  }

  // API: Report file content (md / html / json)
  if (pathname === '/api/reports/content' && req.method === 'GET') {
    const rel = url.searchParams.get('path') || '';
    const full = safeResolve(REPORTS_DIR, rel);
    if (!full) return sendJson(res, 403, { error: 'Forbidden' });
    const content = readTextSafe(full, 1024 * 1024);
    if (content === null) return sendJson(res, 404, { error: '报告不存在' });
    return sendJson(res, 200, {
      rel,
      absPath: full,
      ext: path.extname(full).toLowerCase(),
      content,
    });
  }

  // Safe file endpoint mapped under data/
  if (pathname === '/api/file' && req.method === 'GET') {
    const rel = url.searchParams.get('path') || '';
    const full = safeResolve(DATA_DIR, rel);
    if (!full) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }
    return sendFile(res, full, 'no-store');
  }

  // Mount data/assets/* so /assets/* works directly and for legacy HTML relative paths (../assets/*)
  if (pathname.startsWith('/assets/')) {
    const rel = pathname.slice('/assets/'.length);
    const fullAsset = safeResolve(ASSETS_DIR, rel);
    if (fullAsset && fs.existsSync(fullAsset) && fs.statSync(fullAsset).isFile()) {
      return sendFile(res, fullAsset, 'no-store');
    }
    // Fallback to Vite built assets inside workbench/web/dist/assets/*
    const fullDistAsset = safeResolve(path.join(WEB_DIST_DIR, 'assets'), rel);
    if (fullDistAsset && fs.existsSync(fullDistAsset) && fs.statSync(fullDistAsset).isFile()) {
      return sendFile(res, fullDistAsset, 'public, max-age=31536000, immutable');
    }
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Asset Not Found');
    return;
  }

  // Mount data/reports/* for raw HTML iframe previews
  if (pathname.startsWith('/reports-raw/')) {
    const rel = pathname.slice('/reports-raw/'.length);
    const full = safeResolve(REPORTS_DIR, rel);
    if (!full) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }
    return sendFile(res, full, 'no-store');
  }

  // Static files from workbench/web/dist
  if (fs.existsSync(WEB_DIST_DIR)) {
    const candidate = safeResolve(WEB_DIST_DIR, pathname === '/' ? 'index.html' : pathname.slice(1));
    if (candidate && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return sendFile(res, candidate, pathname === '/' ? 'no-store' : 'public, max-age=3600');
    }
    // SPA fallback for non-API routes
    if (!pathname.startsWith('/api/')) {
      const indexFile = path.join(WEB_DIST_DIR, 'index.html');
      if (fs.existsSync(indexFile)) {
        return sendFile(res, indexFile, 'no-store');
      }
    }
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not Found (请先运行 npm run workbench:build)');
});

setupWatchers();
server.listen(PORT, '127.0.0.1', () => {
  console.log(`抱抱玩具屋 · 抖店实时工作台已启动: http://127.0.0.1:${PORT}`);
});
