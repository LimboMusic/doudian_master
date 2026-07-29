import fs from "node:fs/promises";
import path from "node:path";
import type {
  Candidate,
  GateEvaluation,
  NextRunPlan,
  ReportManifest,
  ResourceMatrix,
  SameProductGroup,
  TriAxisStatus,
} from "../domain/index.js";
import { normalizeShareUrl, SHARE_URL_SCHEMA_VERSION } from "../domain/index.js";
import type { OperationRun } from "../../../operations/types.js";
import { INTENT_LABELS, labelForReason, TRI_AXIS_LABELS } from "../rules/labels.js";

export type CandidateEvidenceView = {
  priceFen?: number | null;
  salesLower?: number | null;
  salesUpper?: number | null;
  costLowerFen?: number | null;
  costUpperFen?: number | null;
  freightFen?: number | null;
  offerCount?: number;
  offerGradeSummary?: string;
  variantCount?: number;
  strictShopCount?: number;
};

export type ReportModel = {
  run: OperationRun;
  candidates: Candidate[];
  top5: Candidate[];
  groups: SameProductGroup[];
  annotations: Record<string, string>;
  evidenceByCandidate?: Record<string, CandidateEvidenceView>;
  maintenanceWarning?: {
    status: string;
    errorSummary?: string;
    pendingCleanupCount?: number;
  };
  alerts?: Array<{ alertId: string; type: string; message: string }>;
  apiBase?: string;
  /** Quality-contract payloads: informational, do not re-derive on the client. */
  triAxis?: TriAxisStatus;
  runGates?: GateEvaluation[];
  candidateGates?: GateEvaluation[];
  nextRunPlan?: NextRunPlan;
  resourceMatrix?: ResourceMatrix;
  discoveryAuditSummary?: {
    rawCount: number;
    shortlistCount: number;
    deepCount: number;
    sourceExhausted: string[];
  };
  /** Observation vs formal recommendation report kind. */
  reportKind?: "observation" | "formal_recommendation";
};

const SENSITIVE_PATTERNS: RegExp[] = [
  /sessionid=/i,
  /csrf/i,
  /authorization:\s*bearer/i,
  /"password"\s*:/i,
  /storage-state/i,
  /cookie:\s*\w+/i,
];

const MATCH_LABELS: Record<string, string> = {
  strict_same: "严格同款",
  similar: "相似",
  needs_review: "待复核",
  excluded: "已排除",
};

const STATUS_LABELS: Record<string, string> = {
  actionable_recommendation: "可执行推荐",
  watching: "继续观察",
  observe_only: "仅观察",
  excluded: "排除",
  insufficient_history: "历史不足",
  needs_review: "待复核",
  archived: "已归档",
};

const GATE_STATUS_ZH: Record<string, string> = {
  pass: "通过",
  fail: "未通过",
  warn: "警告",
  skip: "跳过",
};

const REPORT_KIND_ZH: Record<string, string> = {
  observation: "观察报告",
  formal_recommendation: "正式推荐报告",
};

const TRI_AXIS_DETAIL_ZH: Record<string, Record<string, string>> = {
  executionStatus: {
    running: "工作流仍在执行必需 Step，尚未到达终态。",
    completed: "必需 Step 已全部到达成功/跳过终态。",
    failed: "至少一个必需 Step 失败且不可重试。",
    cancelled: "Run 被人工或系统取消。",
  },
  qualityStatus: {
    complete: "证据完整、来源无降级、Run 级质量门全部通过。",
    partial: "存在未通过/警告的质量门，但执行本身未被判定为降级。",
    degraded: "至少一个数据来源不可用或降级，结论需谨慎对待。",
  },
  recommendationStatus: {
    eligible: "至少一个候选通过全部正式推荐门槛，可写入正式指针。",
    warming_up: "候选正式历史仍在积累（4 日窗口内），暂不具备推荐资格。",
    blocked: "无候选满足正式推荐门槛，且非历史积累原因。",
  },
};

function gateChipHtml(g: GateEvaluation): string {
  const detailId = `gate-detail-${escapeHtml(g.gateId)}-${escapeHtml(g.candidateId ?? "run")}`;
  const actual =
    g.actualValue == null
      ? "—"
      : typeof g.actualValue === "boolean"
        ? (g.actualValue ? "是" : "否")
        : String(g.actualValue);
  return `
    <span class="gate-chip-wrap">
      <button type="button" class="gate-chip status-${escapeHtml(g.status)}"
        aria-expanded="false" aria-controls="${detailId}" data-gate-id="${escapeHtml(g.gateId)}">
        ${escapeHtml(g.labelZh)} <span class="gate-status-badge">${escapeHtml(GATE_STATUS_ZH[g.status] ?? g.status)}</span>
      </button>
      <div class="gate-detail" id="${detailId}">
        <p>实际值：${escapeHtml(actual)}</p>
        <p>原因码：${escapeHtml(g.reasonCode)}</p>
        ${g.nextActionZh ? `<p>下一步：${escapeHtml(g.nextActionZh)}</p>` : ""}
        ${g.evidenceCapturedAt ? `<p>证据采集：${escapeHtml(g.evidenceCapturedAt)}</p>` : ""}
        ${g.source ? `<p>来源：${escapeHtml(g.source)}</p>` : ""}
      </div>
    </span>`;
}

function triAxisChipHtml(axis: keyof typeof TRI_AXIS_LABELS, code: string, label: string): string {
  const detailId = `tri-detail-${axis}`;
  const detail = TRI_AXIS_DETAIL_ZH[axis]?.[code] ?? "";
  return `
    <span class="gate-chip-wrap">
      <button type="button" class="gate-chip status-tri-${escapeHtml(code)}"
        aria-expanded="false" aria-controls="${detailId}" data-tri-axis="${axis}">
        ${escapeHtml(label)}
      </button>
      <div class="gate-detail" id="${detailId}">
        <p>${escapeHtml(detail)}</p>
      </div>
    </span>`;
}

function triAxisBar(tri?: TriAxisStatus): string {
  if (!tri) return "";
  const exec = TRI_AXIS_LABELS.executionStatus[tri.executionStatus];
  const qual = TRI_AXIS_LABELS.qualityStatus[tri.qualityStatus];
  const rec = TRI_AXIS_LABELS.recommendationStatus[tri.recommendationStatus];
  return `<div class="tri-axis" role="status" aria-label="三轴状态">
    <strong>执行：</strong>${triAxisChipHtml("executionStatus", exec.code, exec.zh)}
    <strong>质量：</strong>${triAxisChipHtml("qualityStatus", qual.code, qual.zh)}
    <strong>推荐：</strong>${triAxisChipHtml("recommendationStatus", rec.code, rec.zh)}
  </div>`;
}

function runGatesSection(gates?: GateEvaluation[]): string {
  if (!gates?.length) return "";
  return `<section class="run-gates">
    <h2>Run 级质量门</h2>
    <div class="gates">${gates.map(gateChipHtml).join("")}</div>
  </section>`;
}

function nextRunPlanSection(plan?: NextRunPlan): string {
  if (!plan?.items.length) return "";
  const items = plan.items
    .slice(0, 3)
    .map(
      (item) => `
      <li>
        <strong>${escapeHtml(String(item.priority))}. ${escapeHtml(item.goalZh)}</strong>
        <p class="muted">建议动作：${escapeHtml(INTENT_LABELS[item.suggestedIntent] ?? item.suggestedIntent)} · ${escapeHtml(item.expectedEvidenceZh)}</p>
        <p class="muted">为何不自动执行：${escapeHtml(item.whyNotAutoZh)}</p>
      </li>`,
    )
    .join("");
  return `<section class="next-run-plan">
    <h2>下一步建议（最多 3 项）</h2>
    <ol>${items}</ol>
  </section>`;
}

const RESOURCE_STATUS_ZH: Record<string, string> = {
  available: "可用",
  degraded: "降级",
  unavailable: "不可用",
};

function resourceMatrixSection(matrix?: ResourceMatrix): string {
  if (!matrix?.entries.length) return "";
  const rows = matrix.entries
    .map(
      (e) =>
        `<li><span class="chip status-${escapeHtml(e.status)}">${escapeHtml(e.id)}</span> ${escapeHtml(
          RESOURCE_STATUS_ZH[e.status] ?? e.status,
        )}${e.detailZh ? ` — ${escapeHtml(e.detailZh)}` : ""}</li>`,
    )
    .join("");
  return `<section class="resource-matrix">
    <h2>资源矩阵</h2>
    <ul>${rows}</ul>
    ${matrix.blockDeepDive ? `<p class="warn">已阻止深挖 Step</p>` : ""}
    ${matrix.blockNewSteps ? `<p class="warn">已阻止新建 Step</p>` : ""}
  </section>`;
}

function discoveryFunnelSection(summary?: ReportModel["discoveryAuditSummary"]): string {
  if (!summary) return "";
  return `<section class="discovery-summary">
    <h2>发现漏斗</h2>
    <p>原始 ${summary.rawCount} → Shortlist ${summary.shortlistCount} → 深挖 ${summary.deepCount}${
      summary.sourceExhausted.length
        ? ` · 已耗尽来源：${escapeHtml(summary.sourceExhausted.join(", "))}`
        : ""
    }</p>
  </section>`;
}

export function scanSensitive(text: string): string[] {
  const hits: string[] = [];
  for (const re of SENSITIVE_PATTERNS) {
    if (re.test(text)) hits.push(`sensitive_pattern:${re.source}`);
  }
  return hits;
}

export function validateReportIntegrity(model: ReportModel): { ok: boolean; issues: string[] } {
  const issues: string[] = [];
  if (model.top5.length > 5) issues.push("top5_exceeds_limit");
  for (const c of model.top5) {
    if (c.status !== "actionable_recommendation") {
      issues.push(`top5_non_actionable:${c.candidateId}`);
    }
    const share = normalizeShareUrl(c.shareUrl, SHARE_URL_SCHEMA_VERSION);
    if (!share.ok) issues.push(`top5_share_invalid:${c.candidateId}:${share.reason}`);
  }
  if (model.candidates.length < model.top5.length) {
    issues.push("candidate_count_lt_top5");
  }
  return { ok: issues.length === 0, issues };
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fenYuan(fen: number | null | undefined): string {
  if (fen == null || !Number.isFinite(fen)) return "—";
  return `¥${(fen / 100).toFixed(fen % 100 === 0 ? 0 : 2)}`;
}

function salesText(lower?: number | null, upper?: number | null): string {
  if (lower == null && upper == null) return "—";
  if (lower != null && upper != null && lower !== upper) return `${lower}–${upper}`;
  return String(lower ?? upper);
}

function shareLinkHtml(c: Candidate, runId: string, apiBase: string): string {
  const share = normalizeShareUrl(c.shareUrl);
  if (!share.ok) {
    return `<span class="warn" data-reason="share_link_missing">无有效分享链接</span>`;
  }
  const expired = c.reasonCodes.includes("share_link_expired") || false;
  return `
    <div class="share" data-candidate="${escapeHtml(c.candidateId)}">
      <a href="${escapeHtml(share.shareUrl)}" target="_blank" rel="noopener noreferrer">打开抖音商品</a>
      <code class="share-code" tabindex="0">${escapeHtml(share.shareUrl)}</code>
      <button type="button" class="copy-btn" data-copy="${escapeHtml(share.shareUrl)}">复制</button>
      ${expired ? `<span class="warn" data-warn="share_link_expired">链接可能已失效</span>` : ""}
      <button type="button" class="refresh-btn"
        data-run="${escapeHtml(runId)}"
        data-candidate="${escapeHtml(c.candidateId)}"
        data-api="${escapeHtml(apiBase)}">刷新分享链接</button>
      <button type="button" class="cancel-refresh-btn" hidden
        data-run="${escapeHtml(runId)}"
        data-candidate="${escapeHtml(c.candidateId)}"
        data-api="${escapeHtml(apiBase)}">取消刷新</button>
      <span class="refresh-status" aria-live="polite"></span>
    </div>`;
}

function gateChips(c: Candidate): string {
  const gates = c.hardGateFailures?.length ? c.hardGateFailures : c.reasonCodes;
  if (!gates.length) return "";
  return `<div class="gates">${gates
    .map(
      (g) =>
        `<span class="chip" title="${escapeHtml(g)}">${escapeHtml(labelForReason(g).labelZh)}</span>`,
    )
    .join("")}</div>`;
}

function candidateGateSection(c: Candidate, model: ReportModel): string {
  const structured = model.candidateGates?.filter((g) => g.candidateId === c.candidateId) ?? [];
  if (structured.length) {
    return `<div class="gates">${structured.map(gateChipHtml).join("")}</div>`;
  }
  return gateChips(c);
}

function evidenceBlock(c: Candidate, model: ReportModel): string {
  const ev = model.evidenceByCandidate?.[c.candidateId];
  if (!ev) return "";
  return `<dl class="metrics">
    <div><dt>抖音价</dt><dd>${escapeHtml(fenYuan(ev.priceFen))}</dd></div>
    <div><dt>销量区间</dt><dd>${escapeHtml(salesText(ev.salesLower, ev.salesUpper))}</dd></div>
    <div><dt>货源成本</dt><dd>${escapeHtml(
      ev.costLowerFen == null && ev.costUpperFen == null
        ? "—"
        : `${fenYuan(ev.costLowerFen)}–${fenYuan(ev.costUpperFen)}`,
    )}</dd></div>
    <div><dt>运费</dt><dd>${escapeHtml(
      ev.freightFen == null ? "未观测" : fenYuan(ev.freightFen),
    )}</dd></div>
    <div><dt>货源数</dt><dd>${escapeHtml(String(ev.offerCount ?? 0))}${
      ev.offerGradeSummary ? `（${escapeHtml(ev.offerGradeSummary)}）` : ""
    }</dd></div>
    <div><dt>同款店铺</dt><dd>${escapeHtml(String(ev.strictShopCount ?? 0))} / 变体 ${escapeHtml(
      String(ev.variantCount ?? 0),
    )}</dd></div>
  </dl>`;
}

function candidateCard(
  c: Candidate,
  model: ReportModel,
  apiBase: string,
  rank?: number,
): string {
  const status = STATUS_LABELS[c.status] ?? c.status;
  return `
    <article class="card" id="c-${escapeHtml(c.candidateId)}" data-status="${c.status}" tabindex="0"
      title="${escapeHtml(model.annotations[c.candidateId] ?? c.reasonCodes.join(", "))}">
      <h3>${rank != null ? `<span class="rank">#${rank}</span> ` : ""}${escapeHtml(c.title)}</h3>
      <p class="meta"><span class="status">${escapeHtml(status)}</span> · ID ${escapeHtml(c.productId)}</p>
      ${candidateGateSection(c, model)}
      ${evidenceBlock(c, model)}
      ${shareLinkHtml(c, model.run.runId, apiBase)}
      <details>
        <summary>证据与解释</summary>
        <pre>${escapeHtml(model.annotations[c.candidateId] ?? JSON.stringify(c, null, 2))}</pre>
      </details>
    </article>`;
}

export function renderReportHtml(model: ReportModel): string {
  const apiBase = model.apiBase ?? "http://127.0.0.1:3847";
  const integrity = validateReportIntegrity(model);
  const watching = model.candidates.filter((c) => c.status === "watching" || c.status === "observe_only");
  const excluded = model.candidates.filter((c) => c.status === "excluded");
  const insufficient = model.candidates.filter((c) => c.status === "insufficient_history");
  const titleByCandidateId = new Map(model.candidates.map((c) => [c.candidateId, c.title]));

  const top5Cards = model.top5.map((c, i) => candidateCard(c, model, apiBase, i + 1)).join("\n");

  const listSection = (title: string, items: Candidate[]) => `
    <section>
      <h2>${escapeHtml(title)} (${items.length})</h2>
      <div class="cards">
        ${
          items.length
            ? items.map((c) => candidateCard(c, model, apiBase)).join("\n")
            : "<p class=\"empty\">暂无</p>"
        }
      </div>
    </section>`;

  const emptyReason =
    model.top5.length === 0
      ? `<div class="banner" role="status">今日无合格可执行推荐。常见原因：① 连续正式历史不足 4 日；② 同款严格店铺数不足；③ 无 A 级货源；④ 分享链接未写入候选。下方「历史不足」仍展示已采集的价格/货源/链接，便于人工阅读。</div>`
      : "";

  const groupRows = model.groups
    .map((g) => {
      const candTitle = titleByCandidateId.get(g.candidateId) ?? g.candidateId;
      const members = g.members
        .map((m) => {
          const label = m.title?.trim() || m.productId;
          const match = MATCH_LABELS[m.match] ?? m.match;
          const body = m.shareUrl
            ? `<a href="${escapeHtml(m.shareUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`
            : escapeHtml(label);
          return `<li><span class="chip chip-${escapeHtml(m.match)}">${escapeHtml(match)}</span> ${body}</li>`;
        })
        .join("");
      return `
      <tr data-group="${escapeHtml(g.groupId)}">
        <td>
          <strong>${escapeHtml(candTitle)}</strong>
          <div class="muted">${escapeHtml(g.candidateId)}</div>
        </td>
        <td>${g.strictShopCount}</td>
        <td>${g.trusted ? "可信" : "不可信"}</td>
        <td><ul class="member-list">${members || "<li class=\"muted\">无成员</li>"}</ul></td>
      </tr>`;
    })
    .join("");

  const maint = model.maintenanceWarning
    ? `<div class="banner maintenance" role="status">维护警告: ${escapeHtml(model.maintenanceWarning.status)}
        ${model.maintenanceWarning.errorSummary ? ` — ${escapeHtml(model.maintenanceWarning.errorSummary)}` : ""}
        ${model.maintenanceWarning.pendingCleanupCount != null ? ` (待清理 ${model.maintenanceWarning.pendingCleanupCount})` : ""}
      </div>`
    : "";

  const alerts = (model.alerts ?? [])
    .map(
      (a) =>
        `<div class="banner alert" data-alert="${escapeHtml(a.alertId)}">${escapeHtml(a.type)}: ${escapeHtml(a.message)}</div>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>同行监控日报 ${escapeHtml(model.run.reportDate)} · ${escapeHtml(model.run.runId.slice(0, 8))}</title>
  <style>
    :root { --bg:#f6f4ef; --ink:#1c1917; --accent:#0f766e; --warn:#b45309; --card:#fff; --muted:#78716c; }
    body { font-family: "Segoe UI", "PingFang SC", sans-serif; margin:0; background:var(--bg); color:var(--ink); }
    header { padding:1.25rem 1.5rem; background:linear-gradient(120deg,#ecfdf5,#f6f4ef); border-bottom:1px solid #d6d3d1; }
    main { padding:1rem 1.5rem 3rem; max-width:1100px; margin:0 auto; }
    .cards { display:grid; gap:1rem; grid-template-columns:repeat(auto-fill,minmax(280px,1fr)); }
    .card { background:var(--card); border:1px solid #e7e5e4; border-radius:8px; padding:1rem; }
    .card:focus, .card.pinned { outline:2px solid var(--accent); }
    .card h3 { margin:0 0 .35rem; font-size:1rem; line-height:1.4; }
    .meta, .muted { color:var(--muted); font-size:.85rem; }
    .share { display:flex; flex-wrap:wrap; gap:.5rem; align-items:center; margin:.5rem 0; font-size:.9rem; }
    .warn { color:var(--warn); }
    .banner { padding:.75rem 1rem; margin:.5rem 0; border-radius:6px; background:#fff7ed; border:1px solid #fed7aa; }
    .banner.alert { background:#fef2f2; border-color:#fecaca; }
    table { width:100%; border-collapse:collapse; background:var(--card); }
    th,td { border:1px solid #e7e5e4; padding:.5rem; text-align:left; vertical-align:top; }
    .filters { display:flex; gap:.5rem; flex-wrap:wrap; margin:1rem 0; }
    .filters button { padding:.35rem .75rem; border-radius:4px; border:1px solid #a8a29e; background:#fff; cursor:pointer; }
    .filters button[aria-pressed="true"] { background:var(--accent); color:#fff; border-color:var(--accent); }
    code.share-code { user-select:all; font-size:.8rem; }
    .gates, .metrics { display:flex; flex-wrap:wrap; gap:.35rem; margin:.5rem 0; }
    .metrics { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.35rem .75rem; }
    .metrics dt { font-size:.75rem; color:var(--muted); }
    .metrics dd { margin:0; font-weight:600; }
    .chip { display:inline-block; padding:.15rem .45rem; border-radius:999px; background:#f5f5f4; border:1px solid #e7e5e4; font-size:.75rem; }
    .chip-strict_same { background:#ecfdf5; border-color:#a7f3d0; }
    .chip-similar { background:#eff6ff; border-color:#bfdbfe; }
    .chip-needs_review { background:#fffbeb; border-color:#fde68a; }
    .chip-excluded { background:#fafafa; color:var(--muted); }
    .member-list { margin:0; padding-left:1.1rem; }
    .member-list li { margin:.25rem 0; }
    .empty { color:var(--muted); }
    .status { font-weight:600; color:var(--accent); }
    .tri-axis { display:flex; flex-wrap:wrap; align-items:center; gap:.35rem .75rem; margin:.5rem 0; font-size:.85rem; }
    .gate-chip-wrap { position:relative; display:inline-block; }
    .gate-chip { cursor:pointer; border-radius:999px; border:1px solid #d6d3d1; background:#f5f5f4; padding:.15rem .55rem; font:inherit; font-size:.78rem; color:inherit; }
    .gate-chip .gate-status-badge { font-weight:600; }
    .gate-chip.status-fail, .gate-chip.status-tri-failed, .gate-chip.status-tri-degraded, .gate-chip.status-tri-blocked { border-color:#fecaca; background:#fef2f2; }
    .gate-chip.status-warn, .gate-chip.status-tri-partial, .gate-chip.status-tri-warming_up { border-color:#fde68a; background:#fffbeb; }
    .gate-chip.status-pass, .gate-chip.status-tri-completed, .gate-chip.status-tri-complete, .gate-chip.status-tri-eligible { border-color:#a7f3d0; background:#ecfdf5; }
    .gate-chip.status-skip, .gate-chip.status-tri-cancelled, .gate-chip.status-tri-running { color:var(--muted); }
    .gate-chip:focus { outline:2px solid var(--accent); outline-offset:2px; }
    .gate-detail { display:none; position:absolute; z-index:20; top:calc(100% + .25rem); left:0; min-width:220px;
      background:#fff; border:1px solid #d6d3d1; border-radius:6px; padding:.5rem .65rem; box-shadow:0 4px 12px rgba(0,0,0,.1); font-size:.78rem; }
    .gate-detail p { margin:.25rem 0; }
    .gate-chip-wrap:hover .gate-detail, .gate-chip-wrap:focus-within .gate-detail, .gate-chip-wrap.pinned .gate-detail { display:block; }
    .run-gates, .next-run-plan, .resource-matrix, .discovery-summary { margin:1rem 0; }
    .next-run-plan ol { padding-left:1.2rem; }
    .next-run-plan li { margin:.5rem 0; }
    .resource-matrix ul { list-style:none; padding:0; margin:.5rem 0; display:flex; flex-wrap:wrap; gap:.5rem; }
    .resource-matrix li { display:flex; align-items:center; gap:.35rem; font-size:.85rem; }
  </style>
</head>
<body>
  <header>
    <h1>同行监控日报</h1>
    <p>日期 ${escapeHtml(model.run.reportDate)} · Run ${escapeHtml(model.run.runId)} · 状态 ${escapeHtml(model.run.status)}${
      model.reportKind ? ` · ${escapeHtml(REPORT_KIND_ZH[model.reportKind] ?? model.reportKind)}` : ""
    }</p>
    <p>完整性: ${integrity.ok ? "OK" : escapeHtml(integrity.issues.join(", "))}</p>
    <p class="policy-note">相似货源仅作旁证，不能参与成本、利润、促销门槛与晋级判断。</p>
    ${triAxisBar(model.triAxis)}
    ${maint}
    ${alerts}
    ${emptyReason}
    <div class="filters" role="toolbar" aria-label="筛选">
      <button type="button" data-filter="all" aria-pressed="true">全部</button>
      <button type="button" data-filter="actionable_recommendation">可执行</button>
      <button type="button" data-filter="watching">观察</button>
      <button type="button" data-filter="excluded">排除</button>
      <button type="button" data-filter="insufficient_history">历史不足</button>
    </div>
  </header>
  <main>
    ${runGatesSection(model.runGates)}
    ${nextRunPlanSection(model.nextRunPlan)}
    <section>
      <h2>Top ${model.top5.length} 可执行推荐</h2>
      <div class="cards">${top5Cards || "<p class=\"empty\">不足不补位：今日无合格可执行推荐。</p>"}</div>
    </section>
    ${listSection("继续观察", watching)}
    ${listSection("排除", excluded)}
    ${listSection("历史不足", insufficient)}
    ${resourceMatrixSection(model.resourceMatrix)}
    ${discoveryFunnelSection(model.discoveryAuditSummary)}
    <section>
      <h2>同款竞争群</h2>
      <table>
        <thead><tr><th>候选商品</th><th>严格店铺数</th><th>可信</th><th>成员（标题 + 匹配状态）</th></tr></thead>
        <tbody>${groupRows}</tbody>
      </table>
    </section>
  </main>
  <script>
  (function(){
    const apiBase = ${JSON.stringify(apiBase)};
    function applyFilter(f){
      document.querySelectorAll("[data-status]").forEach(el=>{
        if(f==="all"){ el.hidden=false; return; }
        const st = el.getAttribute("data-status");
        const watch = f==="watching" && (st==="watching"||st==="observe_only");
        el.hidden = !(st===f || watch);
      });
      history.replaceState(null,"","#filter="+encodeURIComponent(f));
      document.querySelectorAll(".filters button").forEach(b=>{
        b.setAttribute("aria-pressed", b.getAttribute("data-filter")===f ? "true":"false");
      });
    }
    const m = /filter=([^&]+)/.exec(location.hash||"");
    if(m) applyFilter(decodeURIComponent(m[1]));
    document.querySelectorAll(".filters button").forEach(b=>{
      b.addEventListener("click",()=>applyFilter(b.getAttribute("data-filter")));
    });
    document.querySelectorAll(".card").forEach(card=>{
      card.addEventListener("click",()=>card.classList.toggle("pinned"));
      card.addEventListener("keydown",e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); card.classList.toggle("pinned"); }});
    });
    document.querySelectorAll(".gate-chip").forEach(btn=>{
      btn.addEventListener("click", e=>{
        e.stopPropagation();
        const wrap = btn.closest(".gate-chip-wrap");
        const pinned = wrap.classList.toggle("pinned");
        btn.setAttribute("aria-expanded", pinned ? "true" : "false");
      });
    });
    document.querySelectorAll(".copy-btn").forEach(btn=>{
      btn.addEventListener("click",async()=>{
        try{ await navigator.clipboard.writeText(btn.getAttribute("data-copy")||""); btn.textContent="已复制"; }
        catch{ btn.textContent="复制失败"; }
      });
    });

    const pollState = new Map();
    function pollDelay(n){ return n<3 ? 2000 : 5000; }

    async function pollStep(statusEl, runId, stepId, api, n){
      if(n>60){ statusEl.textContent="refresh_status_timeout"; return; }
      try{
        const r = await fetch(api+"/api/operations/runs/"+encodeURIComponent(runId)+"/steps/"+encodeURIComponent(stepId));
        const j = await r.json();
        statusEl.textContent = j.status || "unknown";
        statusEl.dataset.stepId = stepId;
        const terminal = ["succeeded","failed","cancelled","cancelled_forced","timed_out"];
        if(terminal.includes(j.status)) return;
        const t = setTimeout(()=>pollStep(statusEl, runId, stepId, api, n+1), pollDelay(n));
        pollState.set(stepId, t);
      }catch(e){
        statusEl.textContent = "poll_error";
      }
    }

    document.querySelectorAll(".refresh-btn").forEach(btn=>{
      btn.addEventListener("click", async()=>{
        const runId = btn.getAttribute("data-run");
        const candidateId = btn.getAttribute("data-candidate");
        const api = btn.getAttribute("data-api") || apiBase;
        const root = btn.closest(".share");
        const statusEl = root.querySelector(".refresh-status");
        const cancelBtn = root.querySelector(".cancel-refresh-btn");
        statusEl.textContent = "queued";
        cancelBtn.hidden = false;
        try{
          const r = await fetch(api+"/api/operations/refresh_share_link", {
            method:"POST",
            headers:{"content-type":"application/json"},
            body: JSON.stringify({ runId, candidateId })
          });
          const j = await r.json();
          statusEl.textContent = j.status || "unknown";
          if(j.stepId){
            statusEl.dataset.stepId = j.stepId;
            cancelBtn.dataset.stepId = j.stepId;
            pollStep(statusEl, runId, j.stepId, api, 0);
          }
        }catch(e){ statusEl.textContent = "request_failed"; }
      });
    });

    document.querySelectorAll(".cancel-refresh-btn").forEach(btn=>{
      btn.addEventListener("click", async()=>{
        const runId = btn.getAttribute("data-run");
        const stepId = btn.dataset.stepId || btn.closest(".share").querySelector(".refresh-status").dataset.stepId;
        const api = btn.getAttribute("data-api") || apiBase;
        if(!stepId) return;
        await fetch(api+"/api/operations/cancel_refresh_share_link", {
          method:"POST",
          headers:{"content-type":"application/json"},
          body: JSON.stringify({ runId, stepId })
        });
      });
    });

    window.addEventListener("pagehide",()=>{
      for(const t of pollState.values()) clearTimeout(t);
      pollState.clear();
    });
  })();
  </script>
</body>
</html>`;
}

export async function writeReportArtifacts(opts: {
  reportsRoot: string;
  model: ReportModel;
  /** Override run.status in HTML/manifest (avoid writing mid-run `preflight`). */
  statusOverride?: OperationRun["status"];
  /** Only update `{reportDate}/index.html` when this run is selected as formal. */
  updateDateIndex?: boolean;
  /** Relative evidence artifact paths retained for retention / audit. */
  evidenceRefs?: string[];
}): Promise<{ htmlPath: string; manifest: ReportManifest; dateIndexPath: string }> {
  const { run } = opts.model;
  const reportStatus = opts.statusOverride ?? run.status;
  const modelForRender: ReportModel = {
    ...opts.model,
    run: { ...run, status: reportStatus },
  };
  const integrity = validateReportIntegrity(modelForRender);
  const html = renderReportHtml(modelForRender);
  const sensitive = scanSensitive(html);
  if (sensitive.length) {
    integrity.issues.push(...sensitive);
    integrity.ok = false;
  }

  const dir = path.join(opts.reportsRoot, run.reportDate, run.runId);
  await fs.mkdir(dir, { recursive: true });
  const htmlPath = path.join(dir, "index.html");
  await fs.writeFile(htmlPath, html, "utf8");

  const manifest: ReportManifest = {
    schemaVersion: 1,
    runId: run.runId,
    reportDate: run.reportDate,
    generatedAt: new Date().toISOString(),
    status: reportStatus,
    triAxis: opts.model.triAxis,
    reportKind: opts.model.reportKind,
    htmlRelativePath: path.posix.join(run.reportDate, run.runId, "index.html"),
    top5CandidateIds: opts.model.top5.map((c) => c.candidateId),
    candidateCount: opts.model.candidates.length,
    warnings: [...run.warnings, ...integrity.issues],
    evidenceRefs: [...new Set(opts.evidenceRefs ?? [])],
    shareUrlSchemaVersion: SHARE_URL_SCHEMA_VERSION,
    runGates: opts.model.runGates,
    candidateGates: opts.model.candidateGates,
    nextRunPlan: opts.model.nextRunPlan,
    resourceMatrix: opts.model.resourceMatrix,
    discoveryAuditSummary: opts.model.discoveryAuditSummary,
    integrity: { ok: integrity.ok, issues: integrity.issues },
  };
  await fs.writeFile(path.join(dir, "report-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

  const dateIndexPath = path.join(opts.reportsRoot, run.reportDate, "index.html");
  if (opts.updateDateIndex) {
    const dateIndex = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"/><title>${run.reportDate}</title></head>
<body><p>正式报告: <a href="./${run.runId}/index.html">${run.runId}</a></p></body></html>`;
    await fs.writeFile(dateIndexPath, dateIndex, "utf8");
  }

  return { htmlPath, manifest, dateIndexPath };
}

export async function updateReportPointers(opts: {
  reportsRoot: string;
  run: OperationRun;
  htmlRelativePath: string;
  isComplete: boolean;
}): Promise<void> {
  const latestPath = path.join(opts.reportsRoot, "latest.html");
  const latestCompletePath = path.join(opts.reportsRoot, "latest-complete.html");
  const rel = opts.htmlRelativePath.replace(/\\/g, "/");
  const redirect = (target: string) =>
    `<!DOCTYPE html><html><head><meta charset="utf-8"/><meta http-equiv="refresh" content="0;url=${target}"/>
<title>redirect</title></head><body><a href="${target}">open</a></body></html>`;

  await fs.mkdir(opts.reportsRoot, { recursive: true });
  await fs.writeFile(latestPath, redirect(rel), "utf8");
  if (opts.isComplete) {
    await fs.writeFile(latestCompletePath, redirect(rel), "utf8");
  }
}
