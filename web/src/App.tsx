import { useCallback, useEffect, useRef, useState } from "react";

type FeatureRow = { id: string; displayName: string };

type SessionMeta = {
  path: string;
  exists: boolean;
  validJson: boolean;
  size: number | null;
  parseError?: string;
};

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
