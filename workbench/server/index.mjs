import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolveAndroidSdkRoot } from '../../tools/mobile/scripts/run-with-android-sdk.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 4180;
const WORKBENCH_DIR = path.resolve(__dirname, '..');
const ROOT_DIR = path.resolve(WORKBENCH_DIR, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const REPORTS_DIR = path.join(DATA_DIR, 'reports');
const ASSETS_DIR = path.join(DATA_DIR, 'assets');
const COMP_SNAPS_DIR = path.join(DATA_DIR, 'competitor_snapshots');
const COMP_REPORTS_DIR = path.join(REPORTS_DIR, 'competitor');
const COMP_ASSETS_DIR = path.join(ASSETS_DIR, 'competitor');
const SHOP_RULES_PATH = path.join(ROOT_DIR, 'config', 'shop-rules.json');
const OPS_DB_PATH = path.join(DATA_DIR, 'ops_data.db');
const CHECKLIST_PATH = path.join(DATA_DIR, 'daily_checklist.json');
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
  '.srt': 'text/plain; charset=utf-8',
};

const BOOT_ID = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
const sseClients = new Set();
let lastOperationalDate = '';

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

const lastKnownRunState = new Map();
const lastKnownSessionSig = new Map();
let checklistPollInFlight = false;

function formatIsoToBeijingHHMM(iso) {
  const d = iso ? new Date(iso) : new Date();
  const valid = Number.isNaN(d.getTime()) ? new Date() : d;
  return valid.toLocaleTimeString('zh-CN', {
    timeZone: 'Asia/Shanghai',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

async function getConversationRunState(sessionId) {
  if (!sessionId || !/^[0-9a-f-]{20,64}$/i.test(sessionId)) {
    return { runState: 'UNKNOWN', updateTime: '', exists: false };
  }
  const lsAddr = process.env.ANTIGRAVITY_LS_ADDRESS;
  const csrf = process.env.ANTIGRAVITY_CSRF_TOKEN;
  if (!lsAddr || !csrf) {
    return { runState: 'UNKNOWN', updateTime: '', exists: false };
  }
  try {
    const resp = await fetch(
      `http://${lsAddr}/product.v1.ConversationService/GetConversation`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Connect-Protocol-Version': '1',
          'x-antigravity-csrf-token': csrf,
        },
        body: JSON.stringify({ conversationId: sessionId }),
        signal: AbortSignal.timeout(2000),
      }
    );
    if (!resp.ok) {
      return { runState: 'UNKNOWN', updateTime: '', exists: false };
    }
    const json = await resp.json();
    const runState = json?.state?.runState || 'UNKNOWN';
    const updateTime = json?.state?.updateTime || '';
    return { runState, updateTime, exists: true };
  } catch {
    return { runState: 'UNKNOWN', updateTime: '', exists: false };
  }
}

async function syncChecklistRunStates(targetDateStr = '', options = {}) {
  const { emitProgress = false } = options;
  const dateStr =
    typeof targetDateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(targetDateStr)
      ? targetDateStr
      : getOperationalDate(new Date());
  const state = loadChecklistState();
  const dayMap = state.dailyChecks?.[dateStr];
  const sessionStates = {};
  if (!dayMap || typeof dayMap !== 'object') {
    return { state, sessionStates, changed: false, progressChanged: false };
  }

  const entries = Object.entries(dayMap).filter(
    ([, rec]) => rec && typeof rec === 'object' && rec.sessionId
  );
  if (entries.length === 0) {
    return { state, sessionStates, changed: false, progressChanged: false };
  }

  const results = await Promise.all(
    entries.map(async ([taskId, rec]) => {
      const info = await getConversationRunState(rec.sessionId);
      const progressInfo = inspectAntigravitySessionProgress(rec.sessionId, info.runState);
      return { taskId, rec, info, progressInfo };
    })
  );

  let changed = false;
  let progressChanged = false;
  const nextDayMap = { ...dayMap };

  for (const { taskId, rec, info, progressInfo } of results) {
    const isRunning =
      info.runState === 'RUN_STATE_RUNNING' || info.runState === 'RUN_STATE_CANCELLING';
    const hasFinishedOutput = Boolean(
      progressInfo.exists &&
        (progressInfo.hasAssistantMessage || progressInfo.totalSteps > 0)
    );

    let status = 'idle';
    if (isRunning) {
      status = 'running';
    } else if (progressInfo.hasIssue) {
      status = 'issue';
    } else if (info.runState === 'RUN_STATE_IDLE' && (rec.done || hasFinishedOutput)) {
      status = 'done';
    } else if (rec.done) {
      status = 'done';
    }

    const issueObj = progressInfo.hasIssue
      ? { level: progressInfo.issueLevel, reason: progressInfo.issueReason }
      : null;

    sessionStates[taskId] = {
      sessionId: rec.sessionId,
      runState: info.runState,
      updateTime: info.updateTime || progressInfo.lastUpdateAt || undefined,
      status,
      progress: {
        totalSteps: progressInfo.totalSteps,
        stepsDone: progressInfo.stepsDone,
        stepsTotal: progressInfo.stepsTotal,
        currentStep: progressInfo.currentStep,
        steps: progressInfo.steps,
        lastSummary: progressInfo.lastAssistantSnippet,
      },
      issue: issueObj,
    };

    const sig = JSON.stringify([
      info.runState,
      status,
      progressInfo.totalSteps,
      progressInfo.stepsDone,
      progressInfo.stepsTotal,
      progressInfo.currentStep,
      issueObj?.level || '',
      issueObj?.reason || '',
    ]);
    const prevSig = lastKnownSessionSig.get(rec.sessionId);
    if (prevSig !== undefined && prevSig !== sig) {
      progressChanged = true;
    }
    lastKnownSessionSig.set(rec.sessionId, sig);
    lastKnownRunState.set(rec.sessionId, info.runState);

    if (isRunning) {
      if (rec.done !== false || rec.doneAt !== undefined) {
        const updated = { ...rec, done: false };
        delete updated.doneAt;
        nextDayMap[taskId] = updated;
        changed = true;
      }
    } else if (info.runState === 'RUN_STATE_IDLE') {
      if (progressInfo.hasIssue) {
        // Encountered an issue / waiting on user: never auto-check done
        if (!rec.done && !rec.manualOverride) {
          // keep done: false
        }
      } else if (!rec.done && !rec.manualOverride && hasFinishedOutput) {
        nextDayMap[taskId] = {
          ...rec,
          done: true,
          doneAt: formatIsoToBeijingHHMM(info.updateTime),
        };
        changed = true;
      }
    }
  }

  if (changed) {
    const nextState = {
      ...state,
      dailyChecks: {
        ...state.dailyChecks,
        [dateStr]: nextDayMap,
      },
    };
    saveChecklistState(nextState);
    return { state: nextState, sessionStates, changed: true, progressChanged };
  }

  if (emitProgress && progressChanged) {
    broadcastEvent('data', {
      scope: 'checklist',
      file: 'session_progress',
      ts: Date.now(),
    });
  }

  return { state, sessionStates, changed: false, progressChanged };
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

  if (fs.existsSync(CHECKLIST_PATH)) {
    try {
      const w = fs.watch(CHECKLIST_PATH, () => {
        emitDebounced(
          'watch-checklist',
          'data',
          { scope: 'checklist', file: 'daily_checklist.json', ts: Date.now() },
          200
        );
      });
      w.on('error', () => {});
    } catch (err) {
      console.warn('[watch] 无法监听 daily_checklist.json:', err.message);
    }
  }

  if (fs.existsSync(SHOP_RULES_PATH)) {
    try {
      const w = fs.watch(SHOP_RULES_PATH, () => {
        emitDebounced(
          'watch-shop-rules',
          'data',
          { scope: 'shop_rules', file: 'config/shop-rules.json', ts: Date.now() },
          250
        );
      });
      w.on('error', () => {});
    } catch (err) {
      console.warn('[watch] 无法监听 config/shop-rules.json:', err.message);
    }
  }

  // Watch frontend dist index.html for hot reload after workbench:build
  const webDistIndex = path.join(WEB_DIST_DIR, 'index.html');
  if (fs.existsSync(WEB_DIST_DIR)) {
    try {
      const w = fs.watch(WEB_DIST_DIR, (_eventType, filename) => {
        const clean = String(filename || '').replace(/\\/g, '/');
        if (!clean || clean === 'index.html') {
          if (fs.existsSync(webDistIndex)) {
            emitDebounced('watch-web-dist-reload', 'reload', { ts: Date.now() }, 400);
          }
        }
      });
      w.on('error', () => {});
    } catch (err) {
      console.warn('[watch] 无法监听 web/dist:', err.message);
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

  // Check every 60s for 04:00 operational day rollover and notify connected clients
  lastOperationalDate = getOperationalDate(new Date());
  setInterval(() => {
    const currentOpDate = getOperationalDate(new Date());
    if (currentOpDate !== lastOperationalDate) {
      const prevDate = lastOperationalDate;
      lastOperationalDate = currentOpDate;
      try {
        ensureOperationalDayInitialized(currentOpDate);
      } catch (err) {
        console.warn('[checklist] 04:00 切日初始化失败:', err.message);
      }
      broadcastEvent('data', {
        scope: 'checklist',
        event: 'day-rollover',
        prevDate,
        date: currentOpDate,
        ts: Date.now(),
      });
    }
  }, 60 * 1000).unref();

  // Lightweight background poll every 4s for bound Antigravity conversations
  setInterval(async () => {
    if (checklistPollInFlight) return;
    if (!process.env.ANTIGRAVITY_LS_ADDRESS || !process.env.ANTIGRAVITY_CSRF_TOKEN) return;
    const opDate = getOperationalDate(new Date());
    const dayMap = loadChecklistState().dailyChecks?.[opDate];
    if (!dayMap || typeof dayMap !== 'object') return;
    const hasPendingOrRunning = Object.values(dayMap).some((rec) => {
      if (!rec || !rec.sessionId) return false;
      const last = lastKnownRunState.get(rec.sessionId);
      if (last === 'RUN_STATE_RUNNING' || last === 'RUN_STATE_CANCELLING') return true;
      if (!rec.done && !rec.manualOverride) return true;
      return last === undefined;
    });
    if (!hasPendingOrRunning) return;
    checklistPollInFlight = true;
    try {
      await syncChecklistRunStates(opDate, { emitProgress: true });
    } catch {
      // Ignore transient poll errors
    } finally {
      checklistPollInFlight = false;
    }
  }, 4000).unref();
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req, maxBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8').trim();
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(new Error(`Invalid JSON: ${err.message}`));
      }
    });
    req.on('error', reject);
  });
}

function sendFile(res, filePath, cacheControl = 'no-store', req = null) {
  try {
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('文件不存在');
      return;
    }
    const stat = fs.statSync(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME[ext] || 'application/octet-stream';
    const range = req?.headers?.range;

    if (range && stat.size > 0) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(String(range).trim());
      if (m) {
        const start = m[1] ? Number(m[1]) : 0;
        const end = m[2] ? Math.min(Number(m[2]), stat.size - 1) : stat.size - 1;
        if (Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start <= end && start < stat.size) {
          res.writeHead(206, {
            'Content-Type': contentType,
            'Content-Range': `bytes ${start}-${end}/${stat.size}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': end - start + 1,
            'Cache-Control': cacheControl,
          });
          fs.createReadStream(filePath, { start, end }).pipe(res);
          return;
        }
      }
      res.writeHead(416, {
        'Content-Range': `bytes */${stat.size}`,
      });
      res.end();
      return;
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stat.size,
      'Accept-Ranges': 'bytes',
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

function listCompetitorOverview() {
  const shopRules = readJsonSafe(SHOP_RULES_PATH) || {};
  const rawWatched = Array.isArray(shopRules.watched_products) ? shopRules.watched_products : [];
  const assetsIndex = buildMainImageAssetsIndex();

  const watchedProducts = rawWatched.map((p) => {
    const pid = String(p?.product_id || '').trim();
    const assetEntry = pid ? assetsIndex.products[pid] : null;
    const allImages = assetEntry
      ? [
          ...assetEntry.groups.ours,
          ...assetEntry.groups.candidates,
          ...assetEntry.groups.competitors,
          ...assetEntry.groups.board,
        ].map((img) => ({
          name: img.name,
          url: img.url,
          group: img.group,
          rel: img.rel,
        }))
      : [];
    return {
      product_id: pid,
      alias: String(p?.alias || ''),
      title: String(p?.title || ''),
      role: String(p?.role || ''),
      status: String(p?.status || ''),
      competitor_search_keyword: String(p?.competitor_search_keyword || ''),
      cost_reference: typeof p?.cost_reference === 'number' ? p.cost_reference : null,
      suppliers: Array.isArray(p?.suppliers) ? p.suppliers : [],
      cover: assetEntry?.cover || allImages[0]?.url || '',
      images: allImages,
      assetTotal: assetEntry?.total || 0,
    };
  });

  const priceFiles = [];
  const mdReports = [];

  if (fs.existsSync(COMP_REPORTS_DIR) && fs.statSync(COMP_REPORTS_DIR).isDirectory()) {
    const entries = fs.readdirSync(COMP_REPORTS_DIR, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile() || entry.name.startsWith('.')) continue;
      const full = path.join(COMP_REPORTS_DIR, entry.name);
      const stat = fs.statSync(full);
      const ext = path.extname(entry.name).toLowerCase();
      const rel = `competitor/${entry.name}`;
      const dateMatch = entry.name.match(/(\d{4}-\d{2}-\d{2})/);
      const fallbackDate = dateMatch ? dateMatch[1] : '';

      if (ext === '.json') {
        const parsed = readJsonSafe(full);
        if (!parsed || typeof parsed !== 'object') continue;
        const products = Array.isArray(parsed.products) ? parsed.products : [];
        const rawStats = parsed.stats || parsed.summary || {};
        const numericPrices = products
          .map((it) => (typeof it?.priceValue === 'number' && Number.isFinite(it.priceValue) ? it.priceValue : null))
          .filter((v) => v !== null && v > 0)
          .sort((a, b) => a - b);

        const computeMedian = (arr) => {
          if (arr.length === 0) return null;
          const mid = Math.floor(arr.length / 2);
          return arr.length % 2 === 1 ? arr[mid] : Number(((arr[mid - 1] + arr[mid]) / 2).toFixed(2));
        };
        const computeAvg = (arr) =>
          arr.length === 0 ? null : Number((arr.reduce((s, v) => s + v, 0) / arr.length).toFixed(2));

        const stats = {
          count:
            typeof rawStats.pricedCount === 'number'
              ? rawStats.pricedCount
              : typeof rawStats.count === 'number'
                ? rawStats.count
                : numericPrices.length,
          totalCount:
            typeof rawStats.totalCount === 'number'
              ? rawStats.totalCount
              : typeof parsed.total === 'number'
                ? parsed.total
                : products.length,
          min: typeof rawStats.min === 'number' ? rawStats.min : numericPrices[0] ?? null,
          median: typeof rawStats.median === 'number' ? rawStats.median : computeMedian(numericPrices),
          avg: typeof rawStats.avg === 'number' ? rawStats.avg : computeAvg(numericPrices),
          max:
            typeof rawStats.max === 'number'
              ? rawStats.max
              : numericPrices[numericPrices.length - 1] ?? null,
          trimmedCount: typeof rawStats.trimmedCount === 'number' ? rawStats.trimmedCount : undefined,
          trimmedRange: typeof rawStats.trimmedRange === 'string' ? rawStats.trimmedRange : undefined,
          trimmedAvg: typeof rawStats.trimmedAvg === 'number' ? rawStats.trimmedAvg : undefined,
          verdict: typeof rawStats.verdict === 'string' ? rawStats.verdict : undefined,
        };

        const rawShots = Array.isArray(parsed.screenshots) ? parsed.screenshots : [];
        const screenshotsNormalized = rawShots
          .map((s) => normalizeSelectionMediaUrl(s, COMP_REPORTS_DIR))
          .filter(Boolean);

        const kwFromName = entry.name
          .replace(/^\d{4}-\d{2}-\d{2}_/, '')
          .replace(/\.json$/i, '');

        priceFiles.push({
          name: entry.name,
          rel,
          fileUrl: toFileApiUrl(full),
          date: parsed.date || fallbackDate,
          generated_at: parsed.generated_at || '',
          device: parsed.device || '',
          capture_method: parsed.capture_method || '',
          keyword: parsed.keyword || kwFromName,
          alias: parsed.alias || '',
          productId: String(parsed.productId || parsed.product_id || '').trim(),
          product_links: parsed.product_links || null,
          cost_reference:
            typeof parsed.costReference === 'number'
              ? parsed.costReference
              : typeof parsed.cost_reference === 'number'
                ? parsed.cost_reference
                : null,
          stats,
          screenshots: screenshotsNormalized,
          products,
          notes: Array.isArray(parsed.notes)
            ? parsed.notes
            : typeof parsed.notes === 'string' && parsed.notes.trim()
              ? [parsed.notes.trim()]
              : [],
          mtimeMs: stat.mtimeMs,
        });
      } else if (ext === '.md') {
        const content = readTextSafe(full, 1024 * 1024) || '';
        mdReports.push({
          name: entry.name,
          rel,
          date: fallbackDate,
          size: stat.size,
          mtimeMs: stat.mtimeMs,
          fileUrl: toFileApiUrl(full),
          rawUrl: `/reports-raw/${rel.split('/').map(encodeURIComponent).join('/')}`,
          content,
        });
      }
    }
  }

  priceFiles.sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.mtimeMs - a.mtimeMs);
  mdReports.sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.mtimeMs - a.mtimeMs);

  const screenshots = [];
  const walkCompAssets = (dir, prefix = '') => {
    if (!fs.existsSync(dir)) return;
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      const relSub = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (isDirEntry(entry, full)) {
        walkCompAssets(full, relSub);
        continue;
      }
      if (!IMAGE_EXTS.has(path.extname(entry.name).toLowerCase())) continue;
      const stat = fs.statSync(full);
      const dm = relSub.match(/(\d{4}-\d{2}-\d{2})/);
      screenshots.push({
        name: entry.name,
        rel: path.relative(DATA_DIR, full).replace(/\\/g, '/'),
        date: dm ? dm[1] : formatLocalDate(new Date(stat.mtimeMs)),
        url: toFileApiUrl(full),
        size: stat.size,
        mtimeMs: stat.mtimeMs,
      });
    }
  };
  walkCompAssets(COMP_ASSETS_DIR);
  screenshots.sort(
    (a, b) =>
      (b.date || '').localeCompare(a.date || '') ||
      b.mtimeMs - a.mtimeMs ||
      a.name.localeCompare(b.name, 'zh-CN')
  );

  return {
    watchedProducts,
    priceFiles,
    mdReports,
    screenshots,
  };
}

const MOBILE_DEV_SCRIPT = path.join(ROOT_DIR, 'tools', 'mobile', 'scripts', 'mobile-dev.mjs');
const MOBILE_CRAWL_SCRIPT = path.join(ROOT_DIR, 'tools', 'mobile', 'scripts', 'mobile-crawl.mjs');
const MOBILE_APPIUM_STATUS_URL = 'http://127.0.0.1:4723/status';
const MAX_MOBILE_LOG_LINES = 120;

let mobileAppiumStarting = false;
let mobileAppiumProc = null;
let mobileRunSseTimer = null;
let mobileActiveJob = {
  running: false,
  mode: '',
  keyword: '',
  startedAt: '',
  finishedAt: '',
  exitCode: null,
  logs: [],
};

function appendMobileLogLine(rawLine) {
  const line = String(rawLine ?? '').replace(/\r/g, '').trimEnd();
  if (!line) return;
  mobileActiveJob.logs.push(line);
  if (mobileActiveJob.logs.length > MAX_MOBILE_LOG_LINES) {
    mobileActiveJob.logs.splice(0, mobileActiveJob.logs.length - MAX_MOBILE_LOG_LINES);
  }
}

function broadcastMobileRunThrottled(immediate = false) {
  if (immediate) {
    if (mobileRunSseTimer) {
      clearTimeout(mobileRunSseTimer);
      mobileRunSseTimer = null;
    }
    broadcastEvent('data', { scope: 'competitor', file: 'mobile_run', ts: Date.now() });
    return;
  }
  if (mobileRunSseTimer) return;
  mobileRunSseTimer = setTimeout(() => {
    mobileRunSseTimer = null;
    broadcastEvent('data', { scope: 'competitor', file: 'mobile_run', ts: Date.now() });
  }, 250);
}

function resolveAdbCandidates() {
  const exe = process.platform === 'win32' ? 'adb.exe' : 'adb';
  const list = [];
  const sdk = resolveAndroidSdkRoot();
  if (sdk) {
    const p = path.join(sdk, 'platform-tools', exe);
    if (fs.existsSync(p)) list.push(p);
  }
  if (process.platform === 'win32' && process.env.LOCALAPPDATA) {
    const p = path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk', 'platform-tools', 'adb.exe');
    if (fs.existsSync(p) && !list.includes(p)) list.push(p);
  }
  list.push(exe);
  return list;
}

function runAdbDevices() {
  const candidates = resolveAdbCandidates();
  const tryAt = (idx) =>
    new Promise((resolve) => {
      if (idx >= candidates.length) {
        return resolve({ adbAvailable: false, devices: [], onlineCount: 0 });
      }
      execFile(
        candidates[idx],
        ['devices'],
        { timeout: 2500, windowsHide: true },
        (err, stdout) => {
          if (err) {
            if (err.code === 'ENOENT' && idx + 1 < candidates.length) {
              return tryAt(idx + 1).then(resolve);
            }
            return resolve({ adbAvailable: false, devices: [], onlineCount: 0 });
          }
          const lines = String(stdout || '')
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean);
          const devices = [];
          let inList = false;
          for (const line of lines) {
            if (/^List of devices attached/i.test(line)) {
              inList = true;
              continue;
            }
            if (!inList) continue;
            const parts = line.split(/\s+/);
            if (parts.length >= 2) {
              devices.push({ id: parts[0], state: parts[1] });
            }
          }
          const onlineCount = devices.filter((d) => d.state === 'device').length;
          resolve({ adbAvailable: true, devices, onlineCount });
        }
      );
    });
  return tryAt(0);
}

async function probeAppiumReady() {
  try {
    const resp = await fetch(MOBILE_APPIUM_STATUS_URL, {
      method: 'GET',
      signal: AbortSignal.timeout(1500),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

async function checkMobileCompetitorStatus() {
  const [adbRes, appiumReady] = await Promise.all([runAdbDevices(), probeAppiumReady()]);
  if (appiumReady && mobileAppiumStarting) {
    mobileAppiumStarting = false;
  }
  return {
    adbAvailable: adbRes.adbAvailable,
    devices: adbRes.devices,
    onlineCount: adbRes.onlineCount,
    appiumReady,
    appiumStarting: mobileAppiumStarting,
    activeJob: {
      ...mobileActiveJob,
      logs: [...mobileActiveJob.logs],
    },
  };
}

function attachLineStream(stream, onLine) {
  if (!stream) return;
  let remainder = '';
  stream.setEncoding('utf8');
  stream.on('data', (chunk) => {
    remainder += chunk;
    const lines = remainder.split(/\r?\n/);
    remainder = lines.pop() ?? '';
    for (const line of lines) onLine(line);
  });
  stream.on('end', () => {
    if (remainder) {
      onLine(remainder);
      remainder = '';
    }
  });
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

function formatLocalDate(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function getOperationalDate(now = new Date()) {
  // Per config/shop-rules.json: operational day cuts over at 04:00 local time
  const shifted = new Date(now.getTime() - 4 * 60 * 60 * 1000);
  return formatLocalDate(shifted);
}

function getDefaultChecklistState() {
  return {
    version: 3,
    dailyTasks: [
      {
        id: 'orders-cs',
        title: '拍单发货 & 飞鸽客服 / 售后处理',
        timeSlot: '全天零散',
        owner: 'human',
        summary: '保障履约与体验分底线，防止未拍单超期与飞鸽不满意率飙升',
        points: [
          '妙手 ERP / 1688 及时拍单发货（防未拍单超期、防发错货）',
          '飞鸽人工及时回复（盯紧平响与不满意率，避免 30 天口径失分）',
          '处理退货 / 破损售后，同步向 1688 供应商追回采购款',
        ],
        links: [
          { label: '妙手 ERP', url: 'https://erp.91miaoshou.com', external: true },
          { label: '飞鸽数据', url: 'https://im.jinritemai.com/pc_seller_v2/main/data/shopData/index', external: true },
          { label: '售后工作台', url: 'https://fxg.jinritemai.com/ffa/merchant-aftersale-workbench/aftersale/list', external: true },
          { label: '评价管理', url: 'https://fxg.jinritemai.com/ffa/maftersale/comment', external: true },
        ],
      },
      {
        id: 'daily-report',
        title: '昨日运营日报 + 体验分质检',
        timeSlot: '13:00 后',
        owner: 'agent',
        skill: 'doudian-daily-report',
        agentPrompt:
          '【任务】执行昨日抖店运营日报与体验分质检。\n【使用 Skill】doudian-daily-report（先读取 config/shop-rules.json）。\n【调度规范】主会话只做轻量调度，具体采集与数据处理请派发 subagent 执行：网页抓取（罗盘/妙手/体验分/售后/评价/飞鸽）派发 browser subagent，本地聚合入库与日报生成派发 self subagent（模型使用 Gemini Helium (Medium)）。\n【核心验收】区分真实自然单与动销单毛利、输出曝光 Top10 与近 7 天新品表现、核查评价/品退/飞鸽不满意率；结果写入 data/reports/ 并同步 daily_summary.csv；汇报附 http://127.0.0.1:4180/daily?date=<昨日> 直达链接，并自动回写每日清单 taskId=daily-report。',
        summary: '核查真实自然单 vs 动销单毛利、曝光 Top10 与近 7 天新品、评价/售后/飞鸽质检',
        points: [
          '区分真实自然单与动销补单，核对净毛利与优惠倒贴风险',
          '查看商品曝光 Top10 与近 7 天新品破零/点击率表现',
          '核查最新评价明细、售后退款原因、品退率与飞鸽不满意率',
        ],
        links: [
          { label: '打开经营日报', page: 'daily' },
          { label: '电商罗盘', url: 'https://compass.jinritemai.com', external: true },
        ],
      },
      {
        id: 'dongxiao-log',
        title: '动销执行 + 动销台账签收追踪',
        timeSlot: '下午 / 晚间',
        owner: 'hybrid',
        skill: 'doudian-dongxiao-log',
        agentPrompt:
          '【任务】更新今日动销台账并追踪在途动销单物流签收状态。\n【使用 Skill】doudian-dongxiao-log。\n【调度规范】主会话仅做调度，网页采集（飞书私聊动销记录 + 抖店订单/物流状态）派发 browser subagent，Excel 幂等写入与签收 15 天预警计算派发 self subagent（模型使用 Gemini Helium (Medium)）。\n【核心验收】幂等更新 data/抱抱玩具屋_动销记录表.xlsx（保留三色高亮与签收后 15 天截止预警），列出今日新增/已签收/临期单号及直达链接，完成后自动回写每日清单 taskId=dongxiao-log。',
        summary: '你负责联系动销下单，Agent 负责同步飞书/抖店单号到 Excel 并预警签收后 15 天截止期',
        points: [
          '结合罗盘成交搜索词与潜力品安排当日动销单',
          '同步飞书 / 微信当日动销单至 data/抱抱玩具屋_动销记录表.xlsx',
          '核查在途物流签收状态与签收后 15 天售后截止预警',
        ],
        links: [
          { label: '抖店订单', url: 'https://fxg.jinritemai.com/ffa/morder/order/list', external: true },
        ],
      },
      {
        id: 'selection-launch',
        title: '选品 → 改草稿 → 初次定价 → 上架绑 7 折券',
        timeSlot: '每日必做',
        owner: 'hybrid',
        skill: 'doudian-product-selection / doudian-draft-edit / doudian-pricing',
        agentPrompt:
          '【任务】按三渠道实战逻辑找 35-60 元纯白牌潜力新品，推进选品→草稿编辑→初次定价闭环。\n【使用 Skill】doudian-product-selection（如需后续铺货/改草稿/定价再依次衔接 xiaofeng-uploader、doudian-draft-edit、doudian-pricing）。\n【调度规范】主会话只做统筹验收，必须并行派发多个 subagent：蝉妈妈/电商罗盘翻扫与 1688 核源派发 browser subagent，真机核价/汇总出报告与看板派发 self subagent（模型使用 Gemini Helium (Medium)）。\n【核心验收】输出带完整商品图+多平台直达链接的 selection.json 与淘汰理由报告，汇报附 http://127.0.0.1:4180/selection 直达链接，完成后自动回写每日清单 taskId=selection-launch。',
        summary: '持续补充高好评纯白牌接力款，上架后务必确认纯 7 折限时商品券绑定无遗漏',
        points: [
          '三渠道找品（蝉妈妈 + 罗盘 + 抖音 App）并做 1688 核源与老杨 ima 复核',
          '草稿箱编辑（无品牌 / 3:4 裁剪 / 清理详情图 / 付款减库存）',
          '初次定价（全口径净利 ≥15%～20%）→ 拍板上架 → 绑定纯 7 折券',
        ],
        links: [
          { label: '选品中心', page: 'selection' },
          { label: '新品定价台', page: 'pricing' },
          { label: '晓风上货', url: 'https://xfdyorder.zzbtool.com', external: true },
          { label: '草稿箱', url: 'https://fxg.jinritemai.com/ffa/g/list', external: true },
        ],
      },
      {
        id: 'compass-patrol',
        title: '电商罗盘深度巡店 & 成交搜索词分析',
        timeSlot: '每日必做',
        owner: 'agent',
        skill: 'doudian-compass-patrol',
        agentPrompt:
          '【任务】执行电商罗盘深度巡店，分析近 7/14 天曝光趋势、Top5 漏斗、流失去向与本店成交搜索词。\n【使用 Skill】doudian-compass-patrol。\n【调度规范】主会话只做调度与决策总结，罗盘多页面数据采集派发 browser subagent，漏斗诊断与「商品 × 成交搜索词」动销清单生成派发 self subagent（模型使用 Gemini Helium (Medium)）。\n【核心验收】对照同行水位与 5%/10% 兜底线输出 Markdown 报告（附商品图与罗盘/编辑页直达链接），汇报附 http://127.0.0.1:4180/reports?category=罗盘巡店 精确链接，并自动回写每日清单 taskId=compass-patrol。',
        summary: '看 7/14 天曝光趋势、Top5 点击/转化漏斗、商品卡流失去向与本店成交搜索词',
        points: [
          '诊断全店流量池层级与曝光 Top5 对照同行水位',
          '排查商品卡流失去向及竞店价位对标',
          '提炼「商品 × 成交搜索词」清单指导当日动销',
        ],
        links: [
          { label: '罗盘巡店报告', page: 'reports', query: { category: '罗盘巡店' } },
          { label: '电商罗盘', url: 'https://compass.jinritemai.com', external: true },
        ],
      },
      {
        id: 'main-image-opt',
        title: '潜力品主图优化（换首图留基线）',
        timeSlot: '每日必做',
        owner: 'hybrid',
        skill: 'doudian-main-image',
        agentPrompt:
          '【任务】筛查高曝光低点击率潜力品，完成多源同行主图对比并生成忠于实物的优化首图方案。\n【使用 Skill】doudian-main-image。\n【调度规范】主会话只做筛选与方案把关，罗盘基线/蝉妈妈/1688 采集派发 browser subagent，真机瀑布流采集、对比看板 JSON 生成与基线存档派发 self subagent（模型使用 Gemini Helium (Medium)）。\n【核心验收】所有竞品图与候选图落盘 data/assets/main_images/<product_id>/，输出标准 JSON 看板并附完整来源链接，汇报附 http://127.0.0.1:4180/main-image?product=<id> 精确链接，并自动回写每日清单 taskId=main-image-opt。',
        summary: '聚焦高曝光低点击率潜力品，多源对比同行生成忠于实物的优化首图并留基线复盘',
        points: [
          '采集真机瀑布流 / 蝉妈妈爆款 / 1688 实拍做 3:4 同屏对比',
          '生成多版优化主图并存档改前曝光/点击率基线',
        ],
        links: [
          { label: '主图优化看板', page: 'main-image' },
        ],
      },
      {
        id: 'dongxiao-cleanup',
        title: '动销率体检 & 滞销品清理',
        timeSlot: '每日必做',
        owner: 'hybrid',
        skill: 'doudian-dongxiao-cleanup',
        agentPrompt:
          '【任务】执行全店动销率体检，输出四级滞销品清理清单（先只读排查，待我确认后再执行下架/删除）。\n【使用 Skill】doudian-dongxiao-cleanup。\n【调度规范】主会话负责把关 7 条白名单红线，罗盘 7 天曝光/点击/转化与 30 天订单拉取派发 browser subagent，分级计算与清理报告生成派发 self subagent（模型使用 Gemini Helium (Medium)）。\n【核心验收】输出含商品图与编辑页直达链接的四级清单报告（严守白名单红线），汇报附 http://127.0.0.1:4180/reports?category=滞销清理 精确链接，并自动回写每日清单 taskId=dongxiao-cleanup。',
        summary: '清理 0 曝光 / 0 销量死链接与过季品，稳步拉升全店动销率至 30%～40%',
        points: [
          '拉取近 7 天曝光与近 30 天成交，按四级清单分级排查',
          '严格守住 7 条白名单红线，逐条确认后安全下架/删除',
        ],
        links: [
          { label: '滞销清理报告', page: 'reports', query: { category: '滞销清理' } },
        ],
      },
      {
        id: 'competitor-copyright',
        title: '主力品真机同行核价 & 版权侵权排雷',
        timeSlot: '每日必做',
        owner: 'agent',
        skill: 'mobile-competitor / doudian-copyright-audit',
        agentPrompt:
          '【任务】并行执行主力品 Android 真机同行核价巡检 + 全店在售/草稿箱版权与 IP 侵权排雷。\n【使用 Skill】mobile-competitor 与 doudian-copyright-audit。\n【调度规范】主会话并行派发两个独立 subagent：子任务 1 派发 self subagent（模型使用 Gemini Helium (Medium)）运行真机 Appium 同行巡检；子任务 2 派发 browser + self subagent（模型使用 Gemini Helium (Medium)）做在售/草稿箱标题+视觉双维度版权排雷（只读排查，先不自动下架）。\n【核心验收】分别输出带截图与商品链接的竞店巡检报告及版权排雷报告，汇报附 http://127.0.0.1:4180/reports 精确链接，并自动回写每日清单 taskId=competitor-copyright。',
        summary: '盯主力品同行卷价动态，并对在售与草稿箱做 IP/版权双维度排雷防违规',
        points: [
          'Android 真机搜索主力同款价格带与销量热度',
          '全店在售/草稿箱视觉+标题双维度 IP 侵权排雷',
        ],
        links: [
          { label: '同行竞争台', page: 'competitor' },
          { label: '竞店巡检报告', page: 'reports', query: { category: '竞店巡检' } },
          { label: '版权排雷报告', page: 'reports', query: { category: '版权排雷' } },
        ],
      },
      {
        id: 'monitor-distill',
        title: '操作录屏蒸馏 & 清理磁盘大文件',
        timeSlot: '睡前 / 04:00 切日',
        owner: 'agent',
        skill: 'monitor-distill',
        agentPrompt:
          '【任务】将今日监控录制的截图关键帧、MP4 录屏与 DOM 事件蒸馏为结构化纯文本操作轨迹，并安全清理大体积媒体文件。\n【使用 Skill】monitor-distill。\n【调度规范】主会话只做调度验收，具体扫描、轨迹蒸馏与安全删档派发 self subagent（模型使用 Gemini Helium (Medium)）执行。\n【核心验收】按 04:00 切日落盘 data/monitor/digests/<日期>_操作轨迹.md（如今日未开录屏则直接说明并跳过），汇报释放空间与存档路径，并自动回写每日清单 taskId=monitor-distill。',
        summary: '将当日监控截图/录屏转为纯文本轨迹存档并释放磁盘（未开录屏可跳过）',
        points: [
          '按凌晨 04:00 切日生成 data/monitor/digests/YYYY-MM-DD_操作轨迹.md',
          '蒸馏完成后自动清理大体积截图与 MP4 录屏文件',
        ],
        links: [],
      },
    ],
    periodicTasks: [],
    dailyChecks: {},
    periodicLastDone: {},
    customTodos: {},
  };
}

function ensureOperationalDayInitialized(opDate = getOperationalDate(new Date())) {
  const state = loadChecklistState();
  if (!state.dailyChecks || typeof state.dailyChecks !== 'object') {
    state.dailyChecks = {};
  }
  if (!state.dailyChecks[opDate] || typeof state.dailyChecks[opDate] !== 'object') {
    state.dailyChecks[opDate] = {};
    saveChecklistState(state);
  }
  return state;
}

function loadChecklistState() {
  const defaults = getDefaultChecklistState();
  const saved = readJsonSafe(CHECKLIST_PATH);
  if (!saved || typeof saved !== 'object') {
    try {
      fs.mkdirSync(path.dirname(CHECKLIST_PATH), { recursive: true });
      fs.writeFileSync(CHECKLIST_PATH, JSON.stringify(defaults, null, 2), 'utf8');
    } catch (err) {
      console.warn('[checklist] 初始化保存失败:', err.message);
    }
    return defaults;
  }
  const savedVersion = Number(saved.version || 1);
  if (savedVersion < 3) {
    const migrated = {
      ...defaults,
      dailyChecks: saved.dailyChecks && typeof saved.dailyChecks === 'object' ? saved.dailyChecks : {},
      periodicLastDone:
        saved.periodicLastDone && typeof saved.periodicLastDone === 'object' ? saved.periodicLastDone : {},
      customTodos: saved.customTodos && typeof saved.customTodos === 'object' ? saved.customTodos : {},
    };
    try {
      saveChecklistState(migrated);
    } catch {}
    return migrated;
  }
  return {
    ...defaults,
    ...saved,
    dailyTasks: Array.isArray(saved.dailyTasks) && saved.dailyTasks.length > 0 ? saved.dailyTasks : defaults.dailyTasks,
    periodicTasks: Array.isArray(saved.periodicTasks) ? saved.periodicTasks : [],
    dailyChecks: saved.dailyChecks && typeof saved.dailyChecks === 'object' ? saved.dailyChecks : {},
    periodicLastDone:
      saved.periodicLastDone && typeof saved.periodicLastDone === 'object' ? saved.periodicLastDone : {},
    customTodos: saved.customTodos && typeof saved.customTodos === 'object' ? saved.customTodos : {},
  };
}

function saveChecklistState(nextState) {
  fs.mkdirSync(path.dirname(CHECKLIST_PATH), { recursive: true });
  fs.writeFileSync(CHECKLIST_PATH, JSON.stringify(nextState, null, 2), 'utf8');
  broadcastEvent('data', { scope: 'checklist', file: 'daily_checklist.json', ts: Date.now() });
}

function computeChecklistAutoHints(targetDateStr = '') {
  const now = new Date();
  const todayStr = getOperationalDate(now);
  const activeDate = /^\d{4}-\d{2}-\d{2}$/.test(targetDateStr) ? targetDateStr : todayStr;
  const opBase = new Date(`${activeDate}T12:00:00`);
  const yesterdayStr = formatLocalDate(new Date(opBase.getTime() - 24 * 60 * 60 * 1000));

  const dailySummary = listDailySummary();
  const latestDailyDate = dailySummary.dates.length > 0 ? dailySummary.dates[dailySummary.dates.length - 1] : '';
  const hasYesterdayReport = dailySummary.dates.includes(yesterdayStr);

  const reportFiles = listReportFiles();
  const findLatestDateByCategory = (cat) => {
    const inCat = reportFiles.filter((r) => r.category === cat && r.date);
    return inCat.length > 0 ? inCat[0].date : '';
  };
  const pickExactReportsForDate = (cat) => {
    return reportFiles.filter((r) => r.category === cat && r.date === activeDate);
  };

  const selectionData = listSelectionData();
  const todaySelectionBatches = selectionData.batches.filter((b) => b.date === activeDate);
  const latestSelectionDate = selectionData.batches[0]?.date || '';

  const pricingBoards = listPricingBoards();
  const todayPricingBoards = pricingBoards.filter((p) => p.date === activeDate);

  const mainImageBoards = listMainImageBoards();
  const todayMainImageBoards = mainImageBoards.filter((m) => m.date === activeDate);
  const latestMainImageDate = mainImageBoards[0]?.date || '';

  const dongxiaoXlsx = path.join(DATA_DIR, '抱抱玩具屋_动销记录表.xlsx');
  let dongxiaoUpdatedDate = '';
  try {
    if (fs.existsSync(dongxiaoXlsx)) {
      dongxiaoUpdatedDate = formatLocalDate(new Date(fs.statSync(dongxiaoXlsx).mtimeMs));
    }
  } catch {}

  const digestsDir = path.join(DATA_DIR, 'monitor', 'digests');
  let latestDigestDate = '';
  let exactDigestFile = '';
  try {
    if (fs.existsSync(digestsDir)) {
      const files = fs
        .readdirSync(digestsDir)
        .filter((n) => /\.md$/i.test(n))
        .map((n) => ({ name: n, date: (n.match(/(\d{4}-\d{2}-\d{2})/) || [])[1] || '' }))
        .filter((x) => x.date)
        .sort((a, b) => b.date.localeCompare(a.date));
      if (files.length > 0) {
        latestDigestDate = files[0].date;
      }
      const exactHit = files.find((x) => x.date === activeDate);
      if (exactHit) {
        exactDigestFile = exactHit.name;
      }
    }
  } catch {}

  const compassToday = pickExactReportsForDate('罗盘巡店');
  const cleanupToday = pickExactReportsForDate('滞销清理');
  const compToday = pickExactReportsForDate('竞店巡检');
  const copyToday = pickExactReportsForDate('版权排雷');

  const latestCompassDate = findLatestDateByCategory('罗盘巡店');
  const latestCleanupDate = findLatestDateByCategory('滞销清理');
  const latestCompOrCopy = [
    findLatestDateByCategory('竞店巡检'),
    findLatestDateByCategory('版权排雷'),
  ]
    .filter(Boolean)
    .sort()
    .reverse()[0] || '';

  const isViewingToday = activeDate === todayStr;

  const buildDateHint = (label, hasForActiveDate, lastDate, reports = []) => ({
    autoDone: hasForActiveDate,
    badge: hasForActiveDate
      ? isViewingToday
        ? `今日(${activeDate})已执行`
        : `${activeDate} 已执行`
      : isViewingToday
        ? lastDate
          ? `${label}上次 ${lastDate}`
          : `暂无${label}记录`
        : `${activeDate} 无${label}报告`,
    reports,
  });

  // Build direct 4180 deep-link reports STRICTLY for activeDate (cleared daily on rollover)
  const dailyReportLinks = [];
  if (hasYesterdayReport) {
    dailyReportLinks.push({
      label: `${yesterdayStr} 经营日报看板`,
      page: 'daily',
      query: { date: yesterdayStr },
      date: yesterdayStr,
      isToday: true,
      kind: 'board',
    });
    const htmlDaily = reportFiles.find(
      (r) => r.category === '日报文档' && r.date === yesterdayStr && r.ext === '.html'
    );
    if (htmlDaily) {
      dailyReportLinks.push({
        label: `${yesterdayStr} 日报 HTML`,
        page: 'reports',
        query: { file: htmlDaily.rel, category: '日报文档' },
        date: yesterdayStr,
        isToday: true,
        kind: 'html',
      });
    }
  }

  const selectionLinks = [];
  for (const batch of todaySelectionBatches) {
    selectionLinks.push({
      label: `选品看板 · ${batch.title}`,
      page: 'selection',
      query: { view: 'batches', batch: batch.rel },
      date: batch.date,
      isToday: true,
      kind: batch.indexHtmlUrl ? 'html' : 'board',
    });
  }
  for (const pricing of todayPricingBoards) {
    selectionLinks.push({
      label: `新品定价试算 · ${pricing.title}`,
      page: 'pricing',
      query: { file: pricing.name },
      date: pricing.date,
      isToday: true,
      kind: pricing.format === 'html' ? 'html' : 'board',
    });
  }

  const compassLinks = compassToday.map((r) => ({
    label: `罗盘巡店报告 (${r.date || r.name})`,
    page: 'reports',
    query: { file: r.rel, category: '罗盘巡店' },
    date: r.date,
    isToday: true,
    kind: r.ext === '.html' ? 'html' : 'md',
  }));

  const mainImageLinks = todayMainImageBoards.map((board) => ({
    label: `主图对比看板 · ${board.product_name || board.title}`,
    page: 'main-image',
    query: board.product_id ? { product: board.product_id } : { file: board.name },
    date: board.date,
    isToday: true,
    kind: board.format === 'html' ? 'html' : 'board',
  }));

  const cleanupLinks = cleanupToday.map((r) => ({
    label: `滞销清理报告 (${r.date || r.name})`,
    page: 'reports',
    query: { file: r.rel, category: '滞销清理' },
    date: r.date,
    isToday: true,
    kind: r.ext === '.html' ? 'html' : 'md',
  }));

  const compCopyLinks = [
    ...compToday.map((r) => ({
      label: `竞店巡检报告 (${r.date || r.name})`,
      page: 'reports',
      query: { file: r.rel, category: '竞店巡检' },
      date: r.date,
      isToday: true,
      kind: r.ext === '.html' ? 'html' : 'md',
    })),
    ...copyToday.map((r) => ({
      label: `版权排雷报告 (${r.date || r.name})`,
      page: 'reports',
      query: { file: r.rel, category: '版权排雷' },
      date: r.date,
      isToday: true,
      kind: r.ext === '.html' ? 'html' : 'md',
    })),
  ];

  const digestLinks = exactDigestFile
    ? [
        {
          label: `操作轨迹存档 (${activeDate})`,
          url: `/api/file?path=${encodeURIComponent(`monitor/digests/${exactDigestFile}`)}`,
          date: activeDate,
          isToday: true,
          kind: 'md',
        },
      ]
    : [];

  return {
    today: todayStr,
    yesterday: yesterdayStr,
    daily: {
      'daily-report': {
        autoDone: hasYesterdayReport,
        badge: hasYesterdayReport
          ? `昨日(${yesterdayStr})日报已生成`
          : isViewingToday
            ? latestDailyDate
              ? `昨日(${yesterdayStr})待生成 · 最新 ${latestDailyDate}`
              : `昨日(${yesterdayStr})待生成`
            : `${yesterdayStr} 暂无日报`,
        reports: dailyReportLinks,
      },
      'dongxiao-log': {
        autoDone: dongxiaoUpdatedDate === activeDate,
        badge: dongxiaoUpdatedDate
          ? dongxiaoUpdatedDate === activeDate
            ? isViewingToday
              ? '动销表今日已更新'
              : `动销表于 ${activeDate} 更新`
            : isViewingToday
              ? `动销表上次更新 ${dongxiaoUpdatedDate}`
              : `动销表最新更新 ${dongxiaoUpdatedDate}`
          : '动销表未检测到记录',
        reports: [],
      },
      'selection-launch': buildDateHint(
        '选品',
        selectionLinks.length > 0,
        latestSelectionDate,
        selectionLinks
      ),
      'compass-patrol': buildDateHint(
        '罗盘巡店',
        compassLinks.length > 0,
        latestCompassDate,
        compassLinks
      ),
      'main-image-opt': buildDateHint(
        '主图优化',
        mainImageLinks.length > 0,
        latestMainImageDate,
        mainImageLinks
      ),
      'dongxiao-cleanup': buildDateHint(
        '滞销清理',
        cleanupLinks.length > 0,
        latestCleanupDate,
        cleanupLinks
      ),
      'competitor-copyright': buildDateHint(
        '核价/排雷',
        compCopyLinks.length > 0,
        latestCompOrCopy,
        compCopyLinks
      ),
      'monitor-distill': {
        autoDone: Boolean(exactDigestFile),
        badge: exactDigestFile
          ? isViewingToday
            ? `今日(${activeDate})轨迹已存档`
            : `${activeDate} 轨迹已存档`
          : isViewingToday
            ? latestDigestDate
              ? `最近轨迹存档 ${latestDigestDate}`
              : '暂无轨迹存档'
            : `${activeDate} 无轨迹存档`,
        reports: digestLinks,
      },
    },
    periodic: {},
  };
}

function parseTranscriptArg(val) {
  if (val === undefined || val === null) return undefined;
  if (typeof val !== 'string') return val;
  const trimmed = val.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']')) ||
    (trimmed.startsWith('{') && trimmed.endsWith('}'))
  ) {
    try {
      return JSON.parse(trimmed);
    } catch {
      // keep raw string
    }
  }
  return val;
}

function stripMarkdownForSnippet(text, maxLen = 140) {
  if (!text || typeof text !== 'string') return '';
  const cleaned = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+>|]+\s*/gm, '')
    .replace(/\*{1,3}|_{1,3}|~~/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  return cleaned.slice(0, maxLen).trim() + '…';
}

function formatToolActivity(toolName, rawArgs) {
  const args = rawArgs && typeof rawArgs === 'object' ? rawArgs : {};
  switch (toolName) {
    case 'update_focus': {
      const f = parseTranscriptArg(args.focus);
      return typeof f === 'string' && f.trim() ? f.trim() : '';
    }
    case 'run_command': {
      const s = parseTranscriptArg(args.toolSummary);
      return typeof s === 'string' && s.trim() ? `运行命令：${s.trim()}` : '运行命令';
    }
    case 'invoke_subagent': {
      const role = parseTranscriptArg(args.Role);
      return typeof role === 'string' && role.trim() ? `派发子代理：${role.trim()}` : '派发子代理';
    }
    case 'send_message':
      return '向子代理发送指令';
    case 'read_file': {
      const p = parseTranscriptArg(args.Path);
      return typeof p === 'string' && p.trim() ? `读取文件：${path.basename(p)}` : '读取文件';
    }
    case 'edit_file': {
      const p = parseTranscriptArg(args.Path);
      return typeof p === 'string' && p.trim() ? `编辑文件：${path.basename(p)}` : '编辑文件';
    }
    case 'write_file': {
      const p = parseTranscriptArg(args.Path);
      return typeof p === 'string' && p.trim() ? `写入文件：${path.basename(p)}` : '写入文件';
    }
    case 'search_web': {
      const q = parseTranscriptArg(args.query);
      return typeof q === 'string' && q.trim() ? `搜索网页：${q.trim().slice(0, 32)}` : '搜索网页';
    }
    case 'schedule': {
      const prompt = parseTranscriptArg(args.Prompt);
      if (typeof prompt === 'string' && prompt.trim()) {
        return `定时等待：${prompt.trim().slice(0, 36)}`;
      }
      return '定时等待';
    }
    case 'ask_question':
      return '等待你确认选择';
    case 'update_steps':
      return '';
    default:
      return toolName ? String(toolName) : '';
  }
}

function inspectAntigravitySessionProgress(sessionId, runState = 'UNKNOWN') {
  const empty = {
    exists: false,
    totalSteps: 0,
    steps: [],
    stepsDone: 0,
    stepsTotal: 0,
    inProgressTitle: '',
    failedTitle: '',
    focus: '',
    lastActivity: '',
    currentStep: '',
    lastUpdateAt: '',
    lastAssistantSnippet: '',
    hasAssistantMessage: false,
    hasIssue: false,
    issueLevel: null,
    issueReason: '',
  };
  if (!sessionId || !/^[0-9a-f-]{20,64}$/i.test(sessionId)) {
    return empty;
  }
  const brainDir = path.join(os.homedir(), '.gemini', 'antigravity', 'brain', sessionId);
  const compactPath = path.join(brainDir, '.system_generated', 'logs', 'transcript.jsonl');
  const fullPath = path.join(brainDir, '.system_generated', 'logs', 'transcript_full.jsonl');
  const targetPath = fs.existsSync(compactPath)
    ? compactPath
    : fs.existsSync(fullPath)
      ? fullPath
      : null;

  if (!targetPath) return empty;
  const raw = readTextSafe(targetPath, 4 * 1024 * 1024);
  if (!raw) return empty;

  const lines = raw.split(/\r?\n/).filter((l) => l.trim());
  let steps = [];
  let focus = '';
  let lastActivity = '';
  let lastUpdateAt = '';
  let lastAssistantText = '';
  let hasAssistantMessage = false;
  let lastErrorIdx = -1;
  let lastErrorText = '';
  let lastSuccessIdx = -1;
  let pendingAskQuestion = '';

  for (let i = 0; i < lines.length; i++) {
    let obj;
    try {
      obj = JSON.parse(lines[i]);
    } catch {
      continue;
    }
    if (obj.created_at) {
      lastUpdateAt = obj.created_at;
    }

    if (obj.type === 'USER_INPUT') {
      pendingAskQuestion = '';
      continue;
    }

    if (obj.type === 'ERROR_MESSAGE' || obj.status === 'ERROR' || obj.error) {
      const errRaw =
        typeof obj.error === 'string'
          ? obj.error
          : typeof obj.content === 'string'
            ? obj.content
            : '未知错误';
      lastErrorIdx = i;
      lastErrorText = stripMarkdownForSnippet(errRaw, 70);
      continue;
    }

    if (obj.type === 'PLANNER_RESPONSE') {
      if (typeof obj.content === 'string' && obj.content.trim()) {
        lastAssistantText = obj.content.trim();
        hasAssistantMessage = true;
        lastSuccessIdx = i;
      }
      if (Array.isArray(obj.tool_calls)) {
        for (const tc of obj.tool_calls) {
          const toolName = tc?.name || tc?.function?.name || '';
          const rawArgs = tc?.args || tc?.arguments || {};
          if (toolName === 'update_focus') {
            const f = parseTranscriptArg(rawArgs.focus);
            if (typeof f === 'string' && f.trim()) {
              focus = f.trim();
            }
          } else if (toolName === 'update_steps') {
            const parsedSteps = parseTranscriptArg(rawArgs.steps);
            if (Array.isArray(parsedSteps)) {
              steps = parsedSteps
                .filter((s) => s && typeof s === 'object')
                .map((s) => ({
                  title: String(s.title || s.name || s.text || '').trim(),
                  status: String(s.status || 'pending').toLowerCase(),
                }))
                .filter((s) => s.title);
            }
          } else if (toolName === 'ask_question') {
            const questions = parseTranscriptArg(rawArgs.questions);
            const firstQ =
              Array.isArray(questions) && questions[0]
                ? questions[0].question || questions[0].title || ''
                : parseTranscriptArg(rawArgs.question) || '';
            pendingAskQuestion = stripMarkdownForSnippet(String(firstQ || '请确认后续选项'), 60);
          }

          const act = formatToolActivity(toolName, rawArgs);
          if (act) {
            lastActivity = act;
          }
          lastSuccessIdx = i;
        }
      }
    }
  }

  const stepsDone = steps.filter((s) => s.status === 'done' || s.status === 'completed').length;
  const stepsTotal = steps.length;
  const inProgressItem = steps.find((s) => s.status === 'in_progress' || s.status === 'running');
  const failedItem = steps.find((s) => s.status === 'failed' || s.status === 'error');
  const firstPendingItem = steps.find((s) => s.status === 'pending');

  const inProgressTitle = inProgressItem?.title || '';
  const failedTitle = failedItem?.title || '';
  const currentStep = inProgressTitle || focus || lastActivity || '';
  const lastAssistantSnippet = stripMarkdownForSnippet(lastAssistantText, 140);

  let hasIssue = false;
  let issueLevel = null;
  let issueReason = '';

  const clipReason = (str) => {
    const clean = String(str || '').replace(/\s+/g, ' ').trim();
    return clean.length > 80 ? clean.slice(0, 79) + '…' : clean;
  };

  if (failedTitle) {
    hasIssue = true;
    issueLevel = 'error';
    issueReason = clipReason(`步骤失败：${failedTitle}`);
  } else if (runState === 'RUN_STATE_CANCELLING') {
    hasIssue = true;
    issueLevel = 'error';
    issueReason = '任务正在取消或已中断';
  } else if (lastErrorIdx > -1 && lastErrorIdx > lastSuccessIdx) {
    hasIssue = true;
    issueLevel = 'error';
    issueReason = clipReason(`执行报错：${lastErrorText || '出现未恢复异常'}`);
  } else if (runState === 'RUN_STATE_IDLE') {
    if (pendingAskQuestion) {
      hasIssue = true;
      issueLevel = 'warning';
      issueReason = clipReason(`等待你确认选择：${pendingAskQuestion}`);
    } else {
      const finishRe =
        /(全部完成|已完成全部|已全部完成|已生成|验收通过|已全部收口|已保存草稿|报告已输出|任务完成|已更新.*日报|已写入.*表|全部跑完|已落盘|已汇总|已成功完成)/;
      const hasFinishSignal = finishRe.test(lastAssistantText);
      const hasUnfinishedSteps =
        stepsTotal > 0 &&
        steps.some((s) => s.status === 'in_progress' || s.status === 'pending' || s.status === 'running');

      const blockerRe =
        /(滑块验证|验证码|需要扫码|扫码登录|登录失效|登录过期|未登录|请手动完成|手动解锁|设备未连接|真机离线|设备离线|端口被拒|被拦截|BLOCKED|无法访问|权限不足|报错导致中断|待你确认后执行|待你确认|无法继续|连接失败|超时中断|需要人工|暂停回报给你|由我请示用户决定)/i;
      const hypotheticalRe = /(如遇|如果遇到|若出现|若遇|未出现|无滑块|无需再次|不需要)/;

      let matchedSentence = '';
      if (lastAssistantText) {
        const sentences = lastAssistantText
          .split(/[。\n！？!?;；]+/)
          .map((s) => stripMarkdownForSnippet(s, 100))
          .filter(Boolean);
        for (const s of sentences) {
          if (blockerRe.test(s) && !hypotheticalRe.test(s)) {
            matchedSentence = s;
            break;
          }
        }
      }

      if (matchedSentence && !hasFinishSignal) {
        hasIssue = true;
        issueLevel = 'warning';
        issueReason = clipReason(matchedSentence);
      } else if (hasUnfinishedSteps && !hasFinishSignal) {
        hasIssue = true;
        issueLevel = 'warning';
        const stuckTitle = inProgressTitle || firstPendingItem?.title || '未完成步骤';
        issueReason = clipReason(`步骤停在半路：${stuckTitle}`);
      }
    }
  }

  return {
    exists: true,
    totalSteps: lines.length,
    steps,
    stepsDone,
    stepsTotal,
    inProgressTitle,
    failedTitle,
    focus,
    lastActivity,
    currentStep,
    lastUpdateAt,
    lastAssistantSnippet,
    hasAssistantMessage,
    hasIssue,
    issueLevel,
    issueReason,
  };
}

function readAntigravityTranscript(sessionId) {
  if (!/^[0-9a-f-]{20,64}$/i.test(sessionId)) {
    return null;
  }
  const brainDir = path.join(os.homedir(), '.gemini', 'antigravity', 'brain', sessionId);
  const fullPath = path.join(brainDir, '.system_generated', 'logs', 'transcript_full.jsonl');
  const compactPath = path.join(brainDir, '.system_generated', 'logs', 'transcript.jsonl');
  const targetPath = fs.existsSync(compactPath)
    ? compactPath
    : fs.existsSync(fullPath)
      ? fullPath
      : null;

  if (!targetPath) {
    return { sessionId, exists: false, messages: [], totalSteps: 0 };
  }

  const raw = readTextSafe(targetPath, 4 * 1024 * 1024);
  if (!raw) {
    return { sessionId, exists: false, messages: [], totalSteps: 0 };
  }

  const lines = raw.split(/\r?\n/).filter((l) => l.trim());
  const messages = [];
  for (const line of lines) {
    let obj;
    try {
      obj = JSON.parse(line);
    } catch {
      continue;
    }
    if (obj.type === 'USER_INPUT' && typeof obj.content === 'string') {
      const m = obj.content.match(/<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/i);
      const text = (m ? m[1] : obj.content).trim();
      if (text) {
        messages.push({
          role: 'user',
          text,
          createdAt: obj.created_at || '',
          stepIndex: obj.step_index ?? messages.length,
        });
      }
    } else if (obj.type === 'PLANNER_RESPONSE' && typeof obj.content === 'string') {
      const text = obj.content.trim();
      if (text) {
        messages.push({
          role: 'assistant',
          text,
          createdAt: obj.created_at || '',
          model: obj.model || '',
          stepIndex: obj.step_index ?? messages.length,
        });
      }
    }
  }

  return {
    sessionId,
    exists: true,
    totalSteps: lines.length,
    messages,
  };
}

const server = http.createServer(async (req, res) => {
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

  // API: Daily checklist (GET / POST)
  if (pathname === '/api/checklist' && req.method === 'GET') {
    const reqDate = url.searchParams.get('date') || '';
    syncChecklistRunStates(reqDate)
      .then(({ state, sessionStates }) => {
        const hints = computeChecklistAutoHints(reqDate);
        return sendJson(res, 200, { state, hints, sessionStates });
      })
      .catch(() => {
        const state = loadChecklistState();
        const hints = computeChecklistAutoHints(reqDate);
        return sendJson(res, 200, { state, hints, sessionStates: {} });
      });
    return;
  }

  if (pathname === '/api/checklist' && req.method === 'POST') {
    const reqDate = url.searchParams.get('date') || '';
    readJsonBody(req)
      .then((body) => {
        const current = loadChecklistState();
        const next = {
          ...current,
          ...(body && typeof body === 'object' ? body : {}),
          version: current.version || 3,
        };
        saveChecklistState(next);
        const hints = computeChecklistAutoHints(reqDate);
        return sendJson(res, 200, { ok: true, state: next, hints });
      })
      .catch((err) => {
        return sendJson(res, 400, { error: err.message || '保存清单失败' });
      });
    return;
  }

  if (pathname === '/api/checklist/link-session' && req.method === 'POST') {
    readJsonBody(req)
      .then(async (body) => {
        const taskId = String(body?.taskId || '').trim();
        const sessionId = String(body?.sessionId || '').trim();
        if (!taskId || !sessionId) {
          return sendJson(res, 400, { error: 'taskId 和 sessionId 不能为空' });
        }
        const dateStr =
          typeof body?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
            ? body.date
            : getOperationalDate(new Date());
        const runInfo = await getConversationRunState(sessionId);
        lastKnownRunState.set(sessionId, runInfo.runState);
        const nowTime = formatIsoToBeijingHHMM(runInfo.updateTime);
        const current = loadChecklistState();
        const prevRec = current.dailyChecks?.[dateStr]?.[taskId] || {};
        const isSameSession = prevRec.sessionId === sessionId;
        const canMarkDone = runInfo.runState === 'RUN_STATE_IDLE';
        const done = canMarkDone
          ? body?.done === undefined
            ? true
            : Boolean(body.done)
          : false;
        const nextRec = {
          ...prevRec,
          done,
          sessionId,
          sessionTitle:
            typeof body?.sessionTitle === 'string' && body.sessionTitle.trim()
              ? body.sessionTitle.trim()
              : prevRec.sessionTitle,
          note:
            typeof body?.note === 'string' && body.note.trim() ? body.note.trim() : prevRec.note,
        };
        if (done) {
          nextRec.doneAt = (isSameSession && prevRec.doneAt) || nowTime;
        } else {
          delete nextRec.doneAt;
        }
        if (!isSameSession) {
          delete nextRec.manualOverride;
        }
        const next = {
          ...current,
          dailyChecks: {
            ...current.dailyChecks,
            [dateStr]: {
              ...(current.dailyChecks[dateStr] || {}),
              [taskId]: nextRec,
            },
          },
        };
        saveChecklistState(next);
        const hints = computeChecklistAutoHints(dateStr);
        return sendJson(res, 200, {
          ok: true,
          date: dateStr,
          taskId,
          record: nextRec,
          runState: runInfo.runState,
          state: next,
          hints,
        });
      })
      .catch((err) => {
        return sendJson(res, 400, { error: err.message || '关联会话失败' });
      });
    return;
  }

  // API: Read Antigravity conversation transcript for checklist drawer
  if (pathname.startsWith('/api/checklist/session/') && req.method === 'GET') {
    const sid = pathname.slice('/api/checklist/session/'.length).trim();
    const result = readAntigravityTranscript(sid);
    if (!result) {
      return sendJson(res, 400, { error: '无效的 Session ID' });
    }
    return sendJson(res, 200, result);
  }

  // API: Dispatch a task or follow-up prompt directly to Antigravity
  if (pathname === '/api/checklist/dispatch' && req.method === 'POST') {
    readJsonBody(req)
      .then(async (body) => {
        const prompt = String(body?.prompt || '').trim();
        const taskId = String(body?.taskId || '').trim();
        const title = String(body?.title || '').trim();
        if (!prompt) {
          return sendJson(res, 400, { error: '指令内容不能为空' });
        }

        // 1) Prefer official ConversationService HTTP API if LS env is available
        const lsAddr = process.env.ANTIGRAVITY_LS_ADDRESS;
        const csrf = process.env.ANTIGRAVITY_CSRF_TOKEN;
        const projectId = process.env.ANTIGRAVITY_PROJECT_ID || '54a64e0f-0aa1-4a5d-bd4f-02fc89ef21d9';
        if (lsAddr && csrf) {
          try {
            const resp = await fetch(
              `http://${lsAddr}/product.v1.ConversationService/CreateConversation`,
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Connect-Protocol-Version': '1',
                  'x-antigravity-csrf-token': csrf,
                },
                body: JSON.stringify({
                  projectId,
                  title: title || undefined,
                  prompt: [{ text: prompt }],
                }),
              }
            );
            if (resp.ok) {
              const created = await resp.json();
              const newId = created?.conversation?.id || '';
              if (newId && taskId) {
                const dateStr = getOperationalDate(new Date());
                const current = loadChecklistState();
                const prevRec = current.dailyChecks?.[dateStr]?.[taskId] || {};
                const nextRec = {
                  ...prevRec,
                  done: false,
                  sessionId: newId,
                  sessionTitle: title || prevRec.sessionTitle,
                };
                delete nextRec.doneAt;
                delete nextRec.manualOverride;
                lastKnownRunState.set(newId, 'RUN_STATE_RUNNING');
                const next = {
                  ...current,
                  dailyChecks: {
                    ...current.dailyChecks,
                    [dateStr]: {
                      ...(current.dailyChecks[dateStr] || {}),
                      [taskId]: nextRec,
                    },
                  },
                };
                saveChecklistState(next);
              }
              return sendJson(res, 200, { ok: true, mode: 'api', sessionId: newId });
            }
          } catch {}
        }

        // 2) Fallback: launch official antigravity://open?prompt=... URI via OS shell
        const uri = `antigravity://open?prompt=${encodeURIComponent(prompt)}`;
        if (process.platform === 'win32') {
          execFile('cmd.exe', ['/c', 'start', '', uri], { windowsHide: true }, () => {});
        } else if (process.platform === 'darwin') {
          execFile('open', [uri], () => {});
        } else {
          execFile('xdg-open', [uri], () => {});
        }
        return sendJson(res, 200, { ok: true, mode: 'uri' });
      })
      .catch((err) => {
        return sendJson(res, 400, { error: err.message || '派发失败' });
      });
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

  // API: Competitor overview (mobile-competitor focused: watched products + price checks + reports + screenshots)
  if (pathname === '/api/competitor/overview' && req.method === 'GET') {
    return sendJson(res, 200, listCompetitorOverview());
  }

  // API: Mobile competitor ADB & Appium status + active job
  if (pathname === '/api/competitor/mobile-status' && req.method === 'GET') {
    const status = await checkMobileCompetitorStatus();
    return sendJson(res, 200, status);
  }

  // API: Start Appium via tools/mobile/scripts/mobile-dev.mjs
  if (pathname === '/api/competitor/mobile-dev' && req.method === 'POST') {
    const ready = await probeAppiumReady();
    if (ready) {
      mobileAppiumStarting = false;
      return sendJson(res, 200, { ok: true, status: 'ready' });
    }
    if (mobileAppiumStarting && mobileAppiumProc && mobileAppiumProc.exitCode === null) {
      return sendJson(res, 200, { ok: true, status: 'starting' });
    }
    try {
      mobileAppiumStarting = true;
      const child = spawn(process.execPath, [MOBILE_DEV_SCRIPT], {
        cwd: ROOT_DIR,
        env: process.env,
        detached: true,
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      });
      mobileAppiumProc = child;
      const startupLogs = [];
      const pushStartup = (line) => {
        const clean = String(line || '').trimEnd();
        if (!clean) return;
        startupLogs.push(clean);
        if (startupLogs.length > 40) startupLogs.shift();
      };
      attachLineStream(child.stdout, pushStartup);
      attachLineStream(child.stderr, pushStartup);
      child.on('error', (err) => {
        console.warn('[mobile-dev] 启动失败:', err?.message || err);
        mobileAppiumStarting = false;
        mobileAppiumProc = null;
        broadcastMobileRunThrottled(true);
      });
      child.on('exit', (code) => {
        if (code !== 0) {
          console.warn(`[mobile-dev] 退出 (code=${code}):`, startupLogs.slice(-5).join(' | '));
        }
        mobileAppiumStarting = false;
        mobileAppiumProc = null;
        broadcastMobileRunThrottled(true);
      });
      child.unref();
      broadcastMobileRunThrottled(true);
      return sendJson(res, 200, { ok: true, status: 'starting' });
    } catch (err) {
      mobileAppiumStarting = false;
      return sendJson(res, 500, { ok: false, error: err?.message || '启动 Appium 失败' });
    }
  }

  // API: Run mobile-crawl.mjs (watched / keyword / dry)
  if (pathname === '/api/competitor/mobile-run' && req.method === 'POST') {
    if (mobileActiveJob.running) {
      return sendJson(res, 409, { error: '已有真机巡检任务正在运行中' });
    }
    let body = {};
    try {
      body = await readJsonBody(req);
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
    const mode = String(body?.mode || '').trim();
    const keyword = typeof body?.keyword === 'string' ? body.keyword.trim() : '';
    let args = [];
    if (mode === 'watched') {
      args = [MOBILE_CRAWL_SCRIPT, '--watched'];
    } else if (mode === 'dry') {
      args = [MOBILE_CRAWL_SCRIPT, '--watched', '--dry-run'];
    } else if (mode === 'keyword') {
      if (!keyword) {
        return sendJson(res, 400, { error: '请输入要搜索的商品关键词' });
      }
      args = [MOBILE_CRAWL_SCRIPT, keyword];
    } else {
      return sendJson(res, 400, { error: '无效的运行模式，仅支持 watched / keyword / dry' });
    }

    mobileActiveJob = {
      running: true,
      mode,
      keyword: mode === 'keyword' ? keyword : '',
      startedAt: new Date().toISOString(),
      finishedAt: '',
      exitCode: null,
      logs: [`[workbench] 启动 ${mode === 'dry' ? '离线演练' : mode === 'watched' ? '全部主力品巡检' : `真机搜词：${keyword}`}…`],
    };
    broadcastMobileRunThrottled(true);

    try {
      const child = spawn(process.execPath, args, {
        cwd: ROOT_DIR,
        env: process.env,
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      });
      attachLineStream(child.stdout, (line) => {
        appendMobileLogLine(line);
        broadcastMobileRunThrottled(false);
      });
      attachLineStream(child.stderr, (line) => {
        appendMobileLogLine(`[stderr] ${line}`);
        broadcastMobileRunThrottled(false);
      });
      child.on('error', (err) => {
        appendMobileLogLine(`[error] ${err?.message || err}`);
        mobileActiveJob.running = false;
        mobileActiveJob.exitCode = -1;
        mobileActiveJob.finishedAt = new Date().toISOString();
        broadcastMobileRunThrottled(true);
      });
      child.on('close', (code) => {
        mobileActiveJob.running = false;
        mobileActiveJob.exitCode = typeof code === 'number' ? code : -1;
        mobileActiveJob.finishedAt = new Date().toISOString();
        appendMobileLogLine(
          code === 0 ? '[workbench] ✅ 任务执行完成' : `[workbench] ❌ 任务异常退出 (code=${code})`
        );
        broadcastMobileRunThrottled(true);
      });
      return sendJson(res, 200, {
        ok: true,
        status: 'started',
        activeJob: { ...mobileActiveJob, logs: [...mobileActiveJob.logs] },
      });
    } catch (err) {
      mobileActiveJob.running = false;
      mobileActiveJob.exitCode = -1;
      mobileActiveJob.finishedAt = new Date().toISOString();
      appendMobileLogLine(`[error] ${err?.message || err}`);
      broadcastMobileRunThrottled(true);
      return sendJson(res, 500, { error: err?.message || '启动真机巡检失败' });
    }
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
    return sendFile(res, full, 'no-store', req);
  }

  // Mount data/assets/* so /assets/* works directly and for legacy HTML relative paths (../assets/*)
  if (pathname.startsWith('/assets/')) {
    const rel = pathname.slice('/assets/'.length);
    const fullAsset = safeResolve(ASSETS_DIR, rel);
    if (fullAsset && fs.existsSync(fullAsset) && fs.statSync(fullAsset).isFile()) {
      return sendFile(res, fullAsset, 'no-store', req);
    }
    // Fallback to Vite built assets inside workbench/web/dist/assets/*
    const fullDistAsset = safeResolve(path.join(WEB_DIST_DIR, 'assets'), rel);
    if (fullDistAsset && fs.existsSync(fullDistAsset) && fs.statSync(fullDistAsset).isFile()) {
      return sendFile(res, fullDistAsset, 'public, max-age=31536000, immutable', req);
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
  syncChecklistRunStates().catch(() => {});
});
