import { useCallback, useEffect, useRef, useState } from "react";

type FeatureRow = { id: string; displayName: string };

type SessionMeta = {
  path: string;
  exists: boolean;
  validJson: boolean;
  size: number | null;
  parseError?: string;
};

const HOOK_EVENT_COLORS = [
  "#2563eb",
  "#16a34a",
  "#ca8a04",
  "#dc2626",
  "#9333ea",
  "#0891b2",
  "#ea580c",
  "#db2777",
];

type HookAgg = {
  event: string;
  script: string;
  invocations: number;
  failures: number;
  total_duration_ms: number;
  last_at: string | null;
  last_exit_code: number | null;
};

type HookRunRow = {
  at: string;
  event: string;
  script: string;
  duration_ms: number;
  exit_code: number;
  ok?: boolean;
};

function sumInvocationsByEvent(aggregates: Record<string, HookAgg>): Map<string, number> {
  const m = new Map<string, number>();
  for (const a of Object.values(aggregates)) {
    m.set(a.event, (m.get(a.event) ?? 0) + a.invocations);
  }
  return m;
}

function conicByEvent(byEvent: Map<string, number>): string {
  const total = [...byEvent.values()].reduce((s, n) => s + n, 0);
  if (total <= 0) return "#e5e7eb";
  const sorted = [...byEvent.entries()].sort((a, b) => b[1] - a[1]);
  let acc = 0;
  const parts: string[] = [];
  sorted.forEach(([evt, count], i) => {
    const start = (acc / total) * 100;
    acc += count;
    const end = (acc / total) * 100;
    parts.push(`${HOOK_EVENT_COLORS[i % HOOK_EVENT_COLORS.length]} ${start}% ${end}%`);
  });
  return `conic-gradient(${parts.join(", ")})`;
}

function HookUsageCharts() {
  const [data, setData] = useState<{
    aggregates: Record<string, HookAgg>;
    runs: HookRunRow[];
  } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/hook-usage");
      const j = (await r.json()) as
        | { ok: true; aggregates?: Record<string, HookAgg>; runs?: HookRunRow[] }
        | { ok: false; error?: string };
      if (!r.ok || !("ok" in j) || !j.ok) {
        setErr(("error" in j && j.error) || `HTTP ${r.status}`);
        return;
      }
      setErr(null);
      setData({
        aggregates: j.aggregates ?? {},
        runs: Array.isArray(j.runs) ? j.runs : [],
      });
    } catch (e) {
      setErr(String(e));
    }
  }, []);

  useEffect(() => {
    void load();
    const id = window.setInterval(() => void load(), 8000);
    return () => window.clearInterval(id);
  }, [load]);

  if (err) {
    return (
      <p className="hooks-empty">
        无法加载 hook 统计：<strong>{err}</strong>（确认已启用 <code>harness/lib/run-hook.mjs</code> 且存在{" "}
        <code>.data/hook-usage.json</code>）
      </p>
    );
  }

  if (!data) {
    return <p className="hooks-empty">加载 hook 统计…</p>;
  }

  const rows = Object.values(data.aggregates).sort((a, b) => b.invocations - a.invocations);
  const maxInv = Math.max(1, ...rows.map((r) => r.invocations));
  const byEvent = sumInvocationsByEvent(data.aggregates);
  const totalCalls = [...byEvent.values()].reduce((s, n) => s + n, 0);
  const sortedEvents = [...byEvent.entries()].sort((a, b) => b[1] - a[1]);
  const recent = [...data.runs].slice(-18).reverse();

  return (
    <>
      <div className="hooks-toolbar">
        <button type="button" onClick={() => void load()}>
          刷新统计
        </button>
        <span style={{ fontSize: "0.78rem", color: "#64748b" }}>
          约每 8 秒自动刷新；数据来自 <code>.data/hook-usage.json</code>
        </span>
      </div>

      {rows.length === 0 ? (
        <p className="hooks-empty">尚无 hook 调用记录。在 Cursor 里触发几次 Agent / 保存文件后即可在此查看。</p>
      ) : (
        <>
          <div className="hooks-visual">
            <div>
              <p style={{ fontSize: "0.8rem", margin: "0 0 0.35rem", color: "#475569", textAlign: "center" }}>
                按 Cursor 事件（调用次数）
              </p>
              <div className="hooks-donut-wrap">
                <div className="hooks-donut" style={{ background: conicByEvent(byEvent) }} />
                <div className="hooks-donut-hole">
                  <strong>{totalCalls}</strong>
                  <span>次调用</span>
                </div>
              </div>
              <div className="hooks-legend">
                {sortedEvents.map(([evt, n], i) => (
                  <span key={evt}>
                    <span
                      className="hooks-swatch"
                      style={{ background: HOOK_EVENT_COLORS[i % HOOK_EVENT_COLORS.length] }}
                    />
                    {evt} ({n})
                  </span>
                ))}
              </div>
            </div>

            <div className="hooks-bars">
              <p style={{ fontSize: "0.8rem", margin: "0 0 0.35rem", color: "#475569" }}>
                各 Hook 脚本（条宽 = 相对调用量；绿 = 成功占比 / 红 = 失败占比）
              </p>
              {rows.map((a) => {
                const inv = a.invocations;
                const fail = Math.min(a.failures, inv);
                const ok = Math.max(0, inv - fail);
                const widthPct = (inv / maxInv) * 100;
                const avgMs = inv ? Math.round(a.total_duration_ms / inv) : 0;
                return (
                  <div key={`${a.event}-${a.script}`}>
                    <div className="hooks-bar-label">
                      <span>
                        <strong>{a.event}</strong>{" "}
                        <code>{a.script}</code>
                      </span>
                      <span className="hooks-bar-meta">
                        {inv} 次 · 失败 {fail} · 平均 {avgMs} ms
                      </span>
                    </div>
                    <div className="hooks-bar-track">
                      <div className="hooks-bar-fill" style={{ width: `${widthPct}%` }}>
                        {fail > 0 ? (
                          <>
                            <div className="hooks-bar-ok" style={{ flex: ok || 1 }} />
                            <div className="hooks-bar-fail" style={{ flex: fail }} />
                          </>
                        ) : (
                          <div className="hooks-bar-ok" style={{ flex: 1 }} />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {recent.length > 0 && (
            <div className="hooks-recent">
              <h3 style={{ fontSize: "0.95rem", margin: "0 0 0.4rem" }}>最近调用</h3>
              <table>
                <thead>
                  <tr>
                    <th>时间 (UTC)</th>
                    <th>事件</th>
                    <th>脚本</th>
                    <th>ms</th>
                    <th>退出码</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((r, i) => (
                    <tr key={`${r.at}-${i}`}>
                      <td title={r.at}>{r.at.slice(11, 19)}</td>
                      <td>{r.event}</td>
                      <td>
                        <code>{r.script}</code>
                      </td>
                      <td>{r.duration_ms}</td>
                      <td>
                        <span className={`badge ${r.exit_code === 0 ? "ok" : "bad"}`}>{r.exit_code}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  );
}

export default function App() {
  const [features, setFeatures] = useState<FeatureRow[]>([]);
  const [session, setSession] = useState<SessionMeta | null>(null);
  const [headed, setHeaded] = useState(true);
  const [logText, setLogText] = useState("");
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [saveJobId, setSaveJobId] = useState<string | null>(null);
  const esRef = useRef<EventSource | null>(null);

  const refreshSession = useCallback(async () => {
    const r = await fetch("/api/session");
    setSession(await r.json());
  }, []);

  useEffect(() => {
    fetch("/api/features")
      .then((r) => r.json())
      .then(setFeatures)
      .catch(() => setFeatures([]));
    refreshSession();
  }, [refreshSession]);

  const attachLogStream = useCallback((jobId: string) => {
    esRef.current?.close();
    setLogText("");
    const es = new EventSource(`/api/jobs/${jobId}/logs`);
    esRef.current = es;
    es.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data) as { type?: string; text?: string; exitCode?: number | null };
        if (msg.type === "log" && msg.text) setLogText((t) => t + msg.text);
        if (msg.type === "end") {
          setLogText((t) => t + `\n--- 结束 exitCode=${msg.exitCode ?? "?"} ---\n`);
          es.close();
          refreshSession();
        }
      } catch {
        /* ignore */
      }
    };
    es.onerror = () => {
      es.close();
    };
  }, [refreshSession]);

  async function runFeature(id: string) {
    setActiveJobId(null);
    const r = await fetch("/api/jobs/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ featureId: id, headed }),
    });
    const j = (await r.json()) as { jobId?: string; error?: string };
    if (!r.ok) {
      setLogText(`错误: ${j.error ?? r.status}`);
      return;
    }
    if (j.jobId) {
      setActiveJobId(j.jobId);
      attachLogStream(j.jobId);
    }
  }

  async function startSaveSession() {
    setSaveJobId(null);
    const r = await fetch("/api/jobs/save-session", { method: "POST" });
    const j = (await r.json()) as { jobId?: string; error?: string };
    if (!r.ok) {
      setLogText(`错误: ${j.error ?? r.status}`);
      return;
    }
    if (j.jobId) {
      setSaveJobId(j.jobId);
      attachLogStream(j.jobId);
    }
  }

  async function confirmSaveSession() {
    if (!saveJobId) return;
    const r = await fetch(`/api/jobs/${saveJobId}/save-session/confirm`, { method: "POST" });
    const j = (await r.json()) as { ok?: boolean; error?: string };
    if (!r.ok) setLogText((t) => t + `\n确认保存失败: ${j.error ?? r.status}\n`);
    refreshSession();
  }

  return (
    <div className="layout">
      <h1>doudian 本地控制台</h1>
      <p style={{ fontSize: "0.88rem", color: "#555", marginTop: "-0.25rem" }}>
        API 仅监听 127.0.0.1；勿将控制台暴露到公网。
      </p>

      <div className="card">
        <h2>Cursor Hooks 调用</h2>
        <p style={{ fontSize: "0.82rem", color: "#64748b", marginTop: "-0.35rem" }}>
          由 <code>run-hook.mjs</code> 写入统计；环形图为「按事件」聚合，条形图为各脚本调用量与成功/失败比例。
        </p>
        <HookUsageCharts />
      </div>

      <div className="card">
        <h2>登录态（storage-state）</h2>
        {session ? (
          <>
            <div className="meta-row">
              <strong>路径</strong> <code>{session.path}</code>
            </div>
            <div className="meta-row">
              <strong>存在</strong> {session.exists ? "是" : "否"}
              <span className={`badge ${session.validJson ? "ok" : "bad"}`}>
                JSON {session.validJson ? "可读" : "无效"}
              </span>
            </div>
            {session.size != null && (
              <div className="meta-row">
                <strong>大小</strong> {session.size} bytes
              </div>
            )}
            {session.parseError && (
              <div className="meta-row" style={{ color: "#991b1b", fontSize: "0.82rem" }}>
                {session.parseError.slice(0, 400)}
              </div>
            )}
          </>
        ) : (
          <div className="meta-row">加载中…</div>
        )}
        <div style={{ marginTop: "0.75rem", display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <button type="button" className="primary" onClick={startSaveSession}>
            开始保存登录态（headed）
          </button>
          <button type="button" onClick={confirmSaveSession} disabled={!saveJobId}>
            确认写入 storage（等同终端 Enter）
          </button>
          <button type="button" onClick={refreshSession}>
            刷新状态
          </button>
        </div>
        <p style={{ fontSize: "0.8rem", color: "#666", marginBottom: 0 }}>
          流程：点击「开始保存」→ 在弹出 Chromium 中登录抖店/晓风 → 回到此页点「确认写入」。
        </p>
      </div>

      <div className="card">
        <h2>Features</h2>
        <label className="headed">
          <input
            type="checkbox"
            checked={headed}
            onChange={(e) => setHeaded(e.target.checked)}
          />{" "}
          Playwright headed（显示浏览器）
        </label>
        <table>
          <thead>
            <tr>
              <th>id</th>
              <th>名称</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {features.map((f) => (
              <tr key={f.id}>
                <td>
                  <code>{f.id}</code>
                </td>
                <td>{f.displayName}</td>
                <td>
                  <button type="button" className="primary" onClick={() => runFeature(f.id)}>
                    运行
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {activeJobId && (
          <p style={{ fontSize: "0.82rem", color: "#555" }}>
            当前任务 jobId: <code>{activeJobId}</code>
          </p>
        )}
        {saveJobId && (
          <p style={{ fontSize: "0.82rem", color: "#555" }}>
            保存登录态 jobId: <code>{saveJobId}</code>
          </p>
        )}
        <h2>日志（SSE）</h2>
        <div className="log-box">{logText || "尚无输出"}</div>
      </div>
    </div>
  );
}
