import fs from "node:fs/promises";
import path from "node:path";
import type { Candidate, ReportManifest, SameProductGroup } from "../domain/index.js";
import { normalizeShareUrl, SHARE_URL_SCHEMA_VERSION } from "../domain/index.js";
import type { OperationRun } from "../../../operations/types.js";

export type ReportModel = {
  run: OperationRun;
  candidates: Candidate[];
  top5: Candidate[];
  groups: SameProductGroup[];
  annotations: Record<string, string>;
  maintenanceWarning?: {
    status: string;
    errorSummary?: string;
    pendingCleanupCount?: number;
  };
  alerts?: Array<{ alertId: string; type: string; message: string }>;
  apiBase?: string;
};

const SENSITIVE_PATTERNS: RegExp[] = [
  /sessionid=/i,
  /csrf/i,
  /authorization:\s*bearer/i,
  /"password"\s*:/i,
  /storage-state/i,
  /cookie:\s*\w+/i,
];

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

function shareLinkHtml(c: Candidate, runId: string, apiBase: string): string {
  const share = normalizeShareUrl(c.shareUrl);
  if (!share.ok) {
    return `<span class="warn" data-reason="share_link_missing">无有效分享链接</span>`;
  }
  const expired =
    c.reasonCodes.includes("share_link_expired") ||
    false;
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

export function renderReportHtml(model: ReportModel): string {
  const apiBase = model.apiBase ?? "http://127.0.0.1:3847";
  const integrity = validateReportIntegrity(model);
  const watching = model.candidates.filter((c) => c.status === "watching" || c.status === "observe_only");
  const excluded = model.candidates.filter((c) => c.status === "excluded");
  const insufficient = model.candidates.filter((c) => c.status === "insufficient_history");

  const top5Cards = model.top5
    .map(
      (c, i) => `
    <article class="card" id="c-${escapeHtml(c.candidateId)}" data-status="${c.status}" tabindex="0"
      title="${escapeHtml(model.annotations[c.candidateId] ?? c.reasonCodes.join(", "))}">
      <h3><span class="rank">#${i + 1}</span> ${escapeHtml(c.title)}</h3>
      <p class="reasons">${escapeHtml(c.reasonCodes.join(" · "))}</p>
      ${shareLinkHtml(c, model.run.runId, apiBase)}
      <details>
        <summary>证据与解释</summary>
        <pre>${escapeHtml(model.annotations[c.candidateId] ?? JSON.stringify(c, null, 2))}</pre>
      </details>
    </article>`,
    )
    .join("\n");

  const listSection = (title: string, items: Candidate[]) => `
    <section>
      <h2>${escapeHtml(title)} (${items.length})</h2>
      <ul>
        ${items
          .map(
            (c) => `
          <li id="c-${escapeHtml(c.candidateId)}" data-status="${c.status}">
            <strong>${escapeHtml(c.title)}</strong>
            <span>${escapeHtml(c.reasonCodes.join(", "))}</span>
            ${shareLinkHtml(c, model.run.runId, apiBase)}
          </li>`,
          )
          .join("")}
      </ul>
    </section>`;

  const groupRows = model.groups
    .map(
      (g) => `
      <tr data-group="${escapeHtml(g.groupId)}">
        <td>${escapeHtml(g.candidateId)}</td>
        <td>${g.strictShopCount}</td>
        <td>${g.trusted ? "trusted" : "untrusted"}</td>
        <td>${g.members
          .map((m) =>
            m.shareUrl
              ? `<a href="${escapeHtml(m.shareUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(m.productId)}</a>`
              : escapeHtml(m.productId),
          )
          .join(", ")}</td>
      </tr>`,
    )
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
    :root { --bg:#f6f4ef; --ink:#1c1917; --accent:#0f766e; --warn:#b45309; --card:#fff; }
    body { font-family: "Segoe UI", "PingFang SC", sans-serif; margin:0; background:var(--bg); color:var(--ink); }
    header { padding:1.25rem 1.5rem; background:linear-gradient(120deg,#ecfdf5,#f6f4ef); border-bottom:1px solid #d6d3d1; }
    main { padding:1rem 1.5rem 3rem; max-width:1100px; margin:0 auto; }
    .cards { display:grid; gap:1rem; grid-template-columns:repeat(auto-fill,minmax(260px,1fr)); }
    .card { background:var(--card); border:1px solid #e7e5e4; border-radius:8px; padding:1rem; }
    .card:focus, .card.pinned { outline:2px solid var(--accent); }
    .share { display:flex; flex-wrap:wrap; gap:.5rem; align-items:center; margin:.5rem 0; font-size:.9rem; }
    .warn { color:var(--warn); }
    .banner { padding:.75rem 1rem; margin:.5rem 0; border-radius:6px; background:#fff7ed; border:1px solid #fed7aa; }
    .banner.alert { background:#fef2f2; border-color:#fecaca; }
    table { width:100%; border-collapse:collapse; background:var(--card); }
    th,td { border:1px solid #e7e5e4; padding:.5rem; text-align:left; }
    .filters { display:flex; gap:.5rem; flex-wrap:wrap; margin:1rem 0; }
    .filters button { padding:.35rem .75rem; border-radius:4px; border:1px solid #a8a29e; background:#fff; cursor:pointer; }
    .filters button[aria-pressed="true"] { background:var(--accent); color:#fff; border-color:var(--accent); }
    code.share-code { user-select:all; font-size:.8rem; }
  </style>
</head>
<body>
  <header>
    <h1>同行监控日报</h1>
    <p>日期 ${escapeHtml(model.run.reportDate)} · Run ${escapeHtml(model.run.runId)} · 状态 ${escapeHtml(model.run.status)}</p>
    <p>完整性: ${integrity.ok ? "OK" : escapeHtml(integrity.issues.join(", "))}</p>
    <p class="policy-note">相似货源仅作旁证，不能参与成本、利润、促销门槛与晋级判断。</p>
    ${maint}
    ${alerts}
    <div class="filters" role="toolbar" aria-label="筛选">
      <button type="button" data-filter="all" aria-pressed="true">全部</button>
      <button type="button" data-filter="actionable_recommendation">可执行</button>
      <button type="button" data-filter="watching">观察</button>
      <button type="button" data-filter="excluded">排除</button>
      <button type="button" data-filter="insufficient_history">历史不足</button>
    </div>
  </header>
  <main>
    <section>
      <h2>Top ${model.top5.length} 可执行推荐</h2>
      <div class="cards">${top5Cards || "<p>不足不补位：今日无合格可执行推荐。</p>"}</div>
    </section>
    ${listSection("继续观察", watching)}
    ${listSection("排除", excluded)}
    ${listSection("历史不足", insufficient)}
    <section>
      <h2>同款竞争群</h2>
      <table>
        <thead><tr><th>候选</th><th>严格店铺数</th><th>可信</th><th>成员</th></tr></thead>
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
    htmlRelativePath: path.posix.join(run.reportDate, run.runId, "index.html"),
    top5CandidateIds: opts.model.top5.map((c) => c.candidateId),
    candidateCount: opts.model.candidates.length,
    warnings: [...run.warnings, ...integrity.issues],
    evidenceRefs: [],
    shareUrlSchemaVersion: SHARE_URL_SCHEMA_VERSION,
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
