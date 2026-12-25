#!/usr/bin/env node
/**
 * Antigravity Lifecycle Hook: daily-checklist-auto-link
 *
 * Automatically links Antigravity conversation IDs to doudian_master's
 * daily checklist (data/daily_checklist.json) on:
 * - PreInvocation (invocationNum === 0): binds conversationId as soon as a matching task starts
 * - Stop (terminationReason === 'NO_TOOL_CALL'): marks matched task done=true and ensures sessionId is bound
 *
 * Strictly fail-open: never blocks or disrupts the agent loop.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const CHECKLIST_PATH = path.join(ROOT_DIR, 'data', 'daily_checklist.json');

const TASK_RULES = [
  {
    id: 'daily-report',
    title: '运营日报与体验分质检',
    patterns: [
      /doudian-daily-report/i,
      /生成(?:昨日|今天|今日)?(?:抖店)?(?:运营)?日报/,
      /昨日日报/,
      /去妙手看订单金额和利润/,
      /抱抱玩具屋抖店运营日报/,
    ],
  },
  {
    id: 'dongxiao-log',
    title: '动销台账登记与签收追踪',
    patterns: [
      /doudian-dongxiao-log/i,
      /更新动销表/,
      /动销台账/,
      /查动销签收/,
      /补录动销/,
      /记一下今天动销/,
      /抱抱玩具屋_动销记录表/,
    ],
  },
  {
    id: 'selection-launch',
    title: '选品 / 草稿编辑 / 初次定价',
    patterns: [
      /doudian-product-selection/i,
      /doudian-pricing/i,
      /doudian-draft-edit/i,
      /xiaofeng-uploader/i,
      /去蝉妈妈选几个品/,
      /三渠道(?:实战)?选品/,
      /初次定价/,
      /上架前定价/,
      /给草稿箱新品定价/,
      /编辑草稿/,
      /改抖店草稿箱/,
      /找接力款/,
      /跑竞店找品/,
    ],
  },
  {
    id: 'compass-patrol',
    title: '电商罗盘深度巡店',
    patterns: [
      /doudian-compass-patrol/i,
      /罗盘(?:深度)?巡店/,
      /巡一下罗盘/,
      /跑一遍罗盘/,
      /查下流量流失去向/,
      /查本店成交搜索词/,
      /曝光前五怎么动销/,
    ],
  },
  {
    id: 'main-image-opt',
    title: '潜力品主图优化',
    patterns: [
      /doudian-main-image/i,
      /主图优化/,
      /优化主图/,
      /换首图/,
      /看同行主图对比/,
    ],
  },
  {
    id: 'dongxiao-cleanup',
    title: '动销率体检与滞销清理',
    patterns: [
      /doudian-dongxiao-cleanup/i,
      /动销率体检/,
      /清理滞销品/,
      /保动销率/,
      /清理0曝光/,
      /滞销清理/,
    ],
  },
  {
    id: 'competitor-copyright',
    title: '真机同行核价与版权排雷',
    patterns: [
      /mobile-competitor/i,
      /doudian-copyright-audit/i,
      /手机看同行/,
      /手机同行巡检/,
      /真机同行/,
      /版权排雷/,
      /侵权排雷/,
      /版权排查/,
      /扫一下全店IP风险/,
    ],
  },
  {
    id: 'monitor-distill',
    title: '操作录屏蒸馏与清理',
    patterns: [
      /monitor-distill/i,
      /整理(?:今天|昨天)的操作记录/,
      /蒸馏操作路径/,
      /清理监控截图/,
      /把录屏转成文本/,
    ],
  },
];

function getOperationalDate(now = new Date()) {
  // Operational day cuts over at 04:00 local time (per config/shop-rules.json)
  const shifted = new Date(now.getTime() - 4 * 60 * 60 * 1000);
  return `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, '0')}-${String(
    shifted.getDate()
  ).padStart(2, '0')}`;
}

function formatNowTime(now = new Date()) {
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

const META_IGNORE_PATTERNS = [
  /打开.*(?:每日|运营)?(?:必做)?清单/,
  /(?:重置|清空|修改|优化|改一下).*(?:每日|运营)?(?:必做)?清单/,
  /daily_checklist/i,
  /auto-link-checklist/i,
  /ChecklistPage/i,
  /派发.*prompt/i,
];

function isMetaChecklistPrompt(text) {
  if (!text) return false;
  return META_IGNORE_PATTERNS.some((re) => re.test(text));
}

function readUserInputsFromTranscript(transcriptPath, maxBytes = 256 * 1024) {
  try {
    if (!transcriptPath || !fs.existsSync(transcriptPath)) return [];
    const stat = fs.statSync(transcriptPath);
    const size = stat.size;
    if (size === 0) return [];
    const start = Math.max(0, size - maxBytes);
    const len = size - start;
    const fd = fs.openSync(transcriptPath, 'r');
    const buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, start);
    fs.closeSync(fd);
    const raw = buf.toString('utf8');
    const lines = raw.split(/\r?\n/);
    const inputs = [];
    for (const line of lines) {
      if (!line.includes('"USER_INPUT"')) continue;
      let obj;
      try {
        obj = JSON.parse(line);
      } catch {
        continue;
      }
      if (obj?.type !== 'USER_INPUT' || typeof obj.content !== 'string') continue;
      const m = obj.content.match(/<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/i);
      const text = (m ? m[1] : obj.content).trim();
      if (text) inputs.push(text);
    }
    return inputs;
  } catch {
    return [];
  }
}

function matchTasks(text) {
  if (!text || isMetaChecklistPrompt(text)) return [];
  const matched = [];
  for (const rule of TASK_RULES) {
    if (rule.patterns.some((re) => re.test(text))) {
      matched.push(rule);
    }
  }
  // Guard against broad meta-discussions mentioning 3+ tasks at once
  if (matched.length > 2) return [];
  return matched;
}

function updateChecklist(matchedRules, conversationId, markDone) {
  if (!conversationId || matchedRules.length === 0) return;
  if (!fs.existsSync(CHECKLIST_PATH)) return;

  let data;
  try {
    const raw = fs.readFileSync(CHECKLIST_PATH, 'utf8').replace(/^\uFEFF/, '');
    data = JSON.parse(raw);
  } catch {
    return;
  }
  if (!data || typeof data !== 'object') return;
  if (!data.dailyChecks || typeof data.dailyChecks !== 'object') {
    data.dailyChecks = {};
  }

  const opDate = getOperationalDate();
  if (!data.dailyChecks[opDate] || typeof data.dailyChecks[opDate] !== 'object') {
    data.dailyChecks[opDate] = {};
  }

  const nowTime = formatNowTime();
  let changed = false;

  for (const rule of matchedRules) {
    const prev = data.dailyChecks[opDate][rule.id] || { done: false };
    const next = {
      ...prev,
      sessionId: conversationId,
      sessionTitle: prev.sessionTitle && prev.sessionId === conversationId ? prev.sessionTitle : rule.title,
    };
    if (markDone && !prev.done) {
      next.done = true;
      next.doneAt = prev.doneAt || nowTime;
    }
    if (
      prev.sessionId !== next.sessionId ||
      prev.sessionTitle !== next.sessionTitle ||
      prev.done !== next.done ||
      prev.doneAt !== next.doneAt
    ) {
      data.dailyChecks[opDate][rule.id] = next;
      changed = true;
    }
  }

  if (changed) {
    fs.writeFileSync(CHECKLIST_PATH, JSON.stringify(data, null, 2), 'utf8');
  }
}

async function main() {
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  let payload = {};
  try {
    payload = raw ? JSON.parse(raw) : {};
  } catch {
    payload = {};
  }

  const eventName = String(payload.hookEventName || '');
  const conversationId = String(payload.conversationId || '').trim();
  const lastUserInput = String(payload.lastUserInput || '');

  try {
    if (eventName === 'PreInvocation') {
      // Only check on the first invocation of a user turn to avoid overhead
      if (Number(payload.invocationNum) === 0 && conversationId && lastUserInput) {
        const matched = matchTasks(lastUserInput);
        if (matched.length > 0) {
          updateChecklist(matched, conversationId, false);
        }
      }
      process.stdout.write('{}');
      return;
    }

    if (eventName === 'Stop') {
      if (
        conversationId &&
        String(payload.terminationReason || '') === 'NO_TOOL_CALL'
      ) {
        let matched = matchTasks(lastUserInput);
        // Only fall back to the first USER_INPUT in this conversation (never tool output or assistant replies)
        if (matched.length === 0 && !isMetaChecklistPrompt(lastUserInput) && payload.transcriptPath) {
          const userInputs = readUserInputsFromTranscript(String(payload.transcriptPath));
          if (userInputs.length > 0 && !userInputs.some((u) => isMetaChecklistPrompt(u))) {
            matched = matchTasks(userInputs[0]);
          }
        }
        if (matched.length > 0) {
          updateChecklist(matched, conversationId, true);
        }
      }
      process.stdout.write(JSON.stringify({ decision: 'allow' }));
      return;
    }

    process.stdout.write('{}');
  } catch {
    if (eventName === 'Stop') {
      process.stdout.write(JSON.stringify({ decision: 'allow' }));
    } else {
      process.stdout.write('{}');
    }
  }
}

main();
