"""Local HTTP collector backend for browser DOM events + media preview status page."""

from __future__ import annotations

import json
import logging
import mimetypes
import threading
from datetime import datetime
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Callable, Optional
from urllib.parse import parse_qs, quote, unquote, urlparse

logger = logging.getLogger("doudian_monitor.server")

STATUS_PAGE_HTML = """<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>doudian_monitor · 本地监控后端</title>
<style>
  body { margin:0; padding:20px; background:#0b1120; color:#e2e8f0; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif; font-size:13px; }
  .wrap { max-width:1200px; margin:0 auto; }
  .top { display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #1e293b; padding-bottom:12px; margin-bottom:16px; gap:12px; flex-wrap:wrap; }
  .badge { padding:4px 10px; border-radius:999px; font-weight:600; font-size:12px; }
  .on { background:#14532d; color:#86efac; } .idle { background:#1e293b; color:#94a3b8; }
  .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:10px; margin-bottom:16px; }
  .card { background:#111827; border:1px solid #1e293b; border-radius:10px; padding:12px; }
  .lbl { color:#94a3b8; font-size:12px; } .val { font-size:18px; font-weight:700; margin-top:4px; font-family:monospace; }
  .media-grid { display:grid; grid-template-columns:1fr 1.6fr; gap:12px; margin-bottom:16px; }
  @media (max-width:900px) { .media-grid { grid-template-columns:1fr; } }
  .rec-item { display:flex; justify-content:space-between; align-items:center; padding:8px 10px; border:1px solid #1e293b; border-radius:8px; margin-top:8px; background:#0f172a; }
  .rec-btn { background:#2563eb; color:#fff; border:0; border-radius:6px; padding:4px 10px; font-size:12px; cursor:pointer; }
  .thumbs { display:grid; grid-template-columns:repeat(auto-fill,minmax(130px,1fr)); gap:8px; margin-top:8px; max-height:220px; overflow-y:auto; }
  .thumb { border:1px solid #1e293b; border-radius:6px; overflow:hidden; cursor:pointer; background:#0f172a; }
  .thumb img { width:100%; height:76px; object-fit:cover; display:block; }
  .thumb div { padding:3px 6px; font-size:11px; color:#94a3b8; font-family:monospace; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  table { width:100%; border-collapse:collapse; background:#111827; border:1px solid #1e293b; border-radius:10px; overflow:hidden; font-size:12px; }
  th, td { padding:8px 10px; border-bottom:1px solid #1e293b; text-align:left; vertical-align:top; }
  th { background:#1e293b; color:#94a3b8; }
  code { color:#38bdf8; word-break:break-all; }
  .shot-link { display:inline-flex; align-items:center; gap:4px; margin-top:4px; color:#38bdf8; cursor:pointer; text-decoration:underline; font-size:11px; }
  .modal { display:none; position:fixed; inset:0; background:rgba(0,0,0,0.85); z-index:999; align-items:center; justify-content:center; padding:24px; }
  .modal.open { display:flex; }
  .modal-box { max-width:92vw; max-height:92vh; background:#111827; border:1px solid #334155; border-radius:12px; padding:12px; display:flex; flex-direction:column; gap:8px; }
  .modal-box img, .modal-box video { max-width:88vw; max-height:80vh; border-radius:8px; }
</style>
</head>
<body>
<div class="wrap">
  <div class="top">
    <div>
      <strong style="font-size:18px">doudian_monitor 本地监控后端</strong>
      <div id="storagePath" style="color:#94a3b8;font-size:12px;margin-top:2px">画面录屏 + DOM 元素操作实时采集服务</div>
    </div>
    <span id="stateBadge" class="badge idle">加载中...</span>
  </div>

  <div class="grid">
    <div class="card"><div class="lbl">当前会话 ID</div><div id="sid" class="val">—</div></div>
    <div class="card"><div class="lbl">今日 DOM 事件数</div><div id="evCount" class="val">0</div></div>
    <div class="card"><div class="lbl">本会话关键帧</div><div id="kfCount" class="val">0</div></div>
    <div class="card"><div class="lbl">最近活跃页面</div><div id="lastUrl" style="font-size:12px;margin-top:6px;word-break:break-all;color:#cbd5e1">—</div></div>
  </div>

  <div class="media-grid">
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <strong>🎬 今日录屏文件 (MP4)</strong>
        <span id="recCount" class="lbl">0 个</span>
      </div>
      <div id="recList"><div class="lbl" style="margin-top:10px">暂无录屏（录制中的会话结束 15 秒后可播放）</div></div>
    </div>

    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <strong>🖼 最新关键帧截图（点击放大）</strong>
        <span id="kfTotal" class="lbl">0 张</span>
      </div>
      <div id="thumbGrid" class="thumbs"></div>
    </div>
  </div>

  <table>
    <thead><tr><th>时间</th><th>类型</th><th>元素 / 文本</th><th>输入值 / 选择器</th><th>页面 / 截帧</th></tr></thead>
    <tbody id="rows"><tr><td colspan="5" style="text-align:center;color:#64748b;padding:20px">等待抖店/妙手页面事件上报...</td></tr></tbody>
  </table>
</div>

<div id="modal" class="modal" onclick="if(event.target===this)closeModal()">
  <div class="modal-box">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px">
      <span id="modalTitle" style="font-size:12px;color:#cbd5e1;font-family:monospace"></span>
      <button class="rec-btn" style="background:#334155" onclick="closeModal()">关闭</button>
    </div>
    <div id="modalBody"></div>
  </div>
</div>

<script>
function openImage(url, title) {
  modalTitle.textContent = title || url;
  modalBody.innerHTML = `<img src="${url}" alt="screenshot" />`;
  modal.classList.add('open');
}
function openVideo(url, title) {
  modalTitle.textContent = title || url;
  modalBody.innerHTML = `<video src="${url}" controls autoplay></video>`;
  modal.classList.add('open');
}
function closeModal() {
  modal.classList.remove('open');
  modalBody.innerHTML = '';
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

async function refresh() {
  try {
    const h = await (await fetch('/health')).json();
    stateBadge.textContent = h.recording ? '● 正在录制中' : '○ 待机监听中';
    stateBadge.className = 'badge ' + (h.recording ? 'on' : 'idle');
    sid.textContent = h.session_id || '—';
    evCount.textContent = h.today_events ?? 0;
    kfCount.textContent = h.session_keyframes ?? 0;
    lastUrl.textContent = h.last_url || '—';
    if (h.storage_dir) storagePath.textContent = '本地存储目录：' + h.storage_dir;

    const media = await (await fetch('/api/media')).json();
    recCount.textContent = `${media.recordings.length} 个`;
    recList.innerHTML = media.recordings.length ? media.recordings.map(r => `
      <div class="rec-item">
        <div>
          <div style="font-family:monospace;font-weight:600">${r.name}</div>
          <div class="lbl">${r.size_kb} KB · ${r.mtime}</div>
        </div>
        <button class="rec-btn" onclick="openVideo('${r.url}','${r.name}')">播放</button>
      </div>`).join('') : '<div class="lbl" style="margin-top:10px">暂无录屏</div>';

    kfTotal.textContent = `最新 ${media.keyframes.length} / 共 ${media.total_keyframes} 张`;
    thumbGrid.innerHTML = media.keyframes.length ? media.keyframes.map(k => `
      <div class="thumb" onclick="openImage('${k.url}','${k.session}/${k.name}')">
        <img src="${k.url}" loading="lazy" />
        <div>${k.name}</div>
      </div>`).join('') : '<div class="lbl" style="margin-top:10px">暂无截图</div>';

    const evs = await (await fetch('/api/events?limit=30')).json();
    rows.innerHTML = evs.events.length ? evs.events.map(e => `
      <tr>
        <td style="white-space:nowrap;font-family:monospace">${(e.timestamp||'').slice(11,19)}</td>
        <td><code>${e.event_type}</code></td>
        <td><strong>${e.element_tag||''}</strong> ${(e.element_text||'').slice(0,80)}</td>
        <td>${e.input_value ? '<div>值: <b>'+e.input_value+'</b></div>' : ''}<code>${(e.css_selector||'').slice(0,90)}</code></td>
        <td>
          <div>${(e.page_title||'').slice(0,40)}</div>
          ${e.keyframe_url ? `<span class="shot-link" onclick="openImage('${e.keyframe_url}','${(e.timestamp||'').slice(11,19)} ${e.event_type}')">🖼 点击查看截图</span>` : ''}
        </td>
      </tr>`).join('') : '<tr><td colspan="5" style="text-align:center;color:#64748b;padding:20px">今日暂无事件</td></tr>';
  } catch (err) {}
}
refresh(); setInterval(refresh, 3000);
</script>
</body>
</html>
"""


class CollectorHTTPServer:
    """Runs a local ThreadingHTTPServer in a daemon thread."""

    def __init__(
        self,
        host: str,
        port: int,
        on_event: Callable[[dict[str, Any]], dict[str, Any]],
        get_health: Callable[[], dict[str, Any]],
        get_events: Callable[[str, int], list[dict[str, Any]]],
        storage_base: Optional[Path] = None,
    ) -> None:
        self.host = host
        self.port = port
        self._on_event = on_event
        self._get_health = get_health
        self._get_events = get_events
        self._storage_base = storage_base.resolve() if storage_base else None
        self._httpd: ThreadingHTTPServer | None = None
        self._thread: threading.Thread | None = None

    def _path_to_media_url(self, file_path: Optional[str]) -> Optional[str]:
        if not file_path or self._storage_base is None:
            return None
        try:
            rel = Path(file_path).resolve().relative_to(self._storage_base)
            return "/media/" + quote(rel.as_posix())
        except Exception:
            return None

    def _list_media(self, date_str: str) -> dict[str, Any]:
        if self._storage_base is None:
            return {"date": date_str, "recordings": [], "keyframes": [], "total_keyframes": 0}

        rec_dir = self._storage_base / "recordings" / date_str
        recordings = []
        if rec_dir.exists():
            for p in sorted(rec_dir.glob("*.mp4"), key=lambda x: x.stat().st_mtime, reverse=True):
                st = p.stat()
                recordings.append(
                    {
                        "name": p.name,
                        "size_kb": round(st.st_size / 1024, 1),
                        "mtime": datetime.fromtimestamp(st.st_mtime).strftime("%H:%M:%S"),
                        "url": self._path_to_media_url(str(p)),
                    }
                )

        kf_dir = self._storage_base / "keyframes" / date_str
        all_kfs = []
        if kf_dir.exists():
            all_kfs = sorted(kf_dir.rglob("*.png"), key=lambda x: x.stat().st_mtime, reverse=True)

        keyframes = [
            {
                "name": p.name,
                "session": p.parent.name,
                "url": self._path_to_media_url(str(p)),
            }
            for p in all_kfs[:24]
        ]
        return {
            "date": date_str,
            "recordings": recordings,
            "keyframes": keyframes,
            "total_keyframes": len(all_kfs),
        }

    def start(self) -> None:
        outer = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, format: str, *args: Any) -> None:
                return

            def _send_cors(self) -> None:
                self.send_header("Access-Control-Allow-Origin", "*")
                self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
                self.send_header("Access-Control-Allow-Headers", "Content-Type")

            def _send_json(self, code: int, payload: dict[str, Any]) -> None:
                body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
                self.send_response(code)
                self._send_cors()
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def _serve_media(self, rel_url: str) -> None:
                if outer._storage_base is None:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "storage_unavailable"})
                    return
                rel_path = unquote(rel_url).lstrip("/")
                target = (outer._storage_base / rel_path).resolve()
                if not str(target).startswith(str(outer._storage_base)) or not target.is_file():
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "file_not_found"})
                    return

                ctype, _ = mimetypes.guess_type(str(target))
                ctype = ctype or "application/octet-stream"
                file_size = target.stat().st_size
                range_header = self.headers.get("Range")

                if range_header and range_header.startswith("bytes="):
                    try:
                        byte_range = range_header.split("=", 1)[1].split("-", 1)
                        start = int(byte_range[0]) if byte_range[0] else 0
                        end = int(byte_range[1]) if byte_range[1] else file_size - 1
                        end = min(end, file_size - 1)
                        length = max(0, end - start + 1)
                        with target.open("rb") as f:
                            f.seek(start)
                            chunk = f.read(length)
                        self.send_response(HTTPStatus.PARTIAL_CONTENT)
                        self._send_cors()
                        self.send_header("Content-Type", ctype)
                        self.send_header("Accept-Ranges", "bytes")
                        self.send_header("Content-Range", f"bytes {start}-{end}/{file_size}")
                        self.send_header("Content-Length", str(len(chunk)))
                        self.end_headers()
                        self.wfile.write(chunk)
                        return
                    except Exception:
                        pass

                data = target.read_bytes()
                self.send_response(HTTPStatus.OK)
                self._send_cors()
                self.send_header("Content-Type", ctype)
                self.send_header("Accept-Ranges", "bytes")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)

            def do_OPTIONS(self) -> None:
                self.send_response(HTTPStatus.NO_CONTENT)
                self._send_cors()
                self.end_headers()

            def do_GET(self) -> None:
                parsed = urlparse(self.path)
                if parsed.path == "/":
                    body = STATUS_PAGE_HTML.encode("utf-8")
                    self.send_response(HTTPStatus.OK)
                    self.send_header("Content-Type", "text/html; charset=utf-8")
                    self.send_header("Content-Length", str(len(body)))
                    self.end_headers()
                    self.wfile.write(body)
                    return

                if parsed.path == "/health":
                    health = outer._get_health()
                    if outer._storage_base is not None:
                        health["storage_dir"] = str(outer._storage_base)
                    self._send_json(HTTPStatus.OK, health)
                    return

                if parsed.path == "/api/media":
                    qs = parse_qs(parsed.query)
                    date_str = qs.get("date", [datetime.now().strftime("%Y-%m-%d")])[0]
                    self._send_json(HTTPStatus.OK, outer._list_media(date_str))
                    return

                if parsed.path == "/api/events":
                    qs = parse_qs(parsed.query)
                    date_str = qs.get("date", [datetime.now().strftime("%Y-%m-%d")])[0]
                    limit = min(200, max(1, int(qs.get("limit", ["50"])[0])))
                    events = outer._get_events(date_str, limit)
                    for e in events:
                        e["keyframe_url"] = outer._path_to_media_url(e.get("keyframe_path"))
                    self._send_json(HTTPStatus.OK, {"date": date_str, "count": len(events), "events": events})
                    return

                if parsed.path.startswith("/media/"):
                    self._serve_media(parsed.path[len("/media/"):])
                    return

                self._send_json(HTTPStatus.NOT_FOUND, {"error": "not_found"})

            def do_POST(self) -> None:
                parsed = urlparse(self.path)
                if parsed.path != "/api/event":
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "not_found"})
                    return

                try:
                    length = int(self.headers.get("Content-Length", "0"))
                    raw = self.rfile.read(length) if length > 0 else b"{}"
                    data = json.loads(raw.decode("utf-8"))
                    if not isinstance(data, dict):
                        raise ValueError("Payload must be a JSON object")
                except Exception as exc:
                    self._send_json(HTTPStatus.BAD_REQUEST, {"error": f"invalid_json: {exc}"})
                    return

                try:
                    res = outer._on_event(data)
                    self._send_json(HTTPStatus.OK, {"ok": True, **res})
                except Exception as exc:
                    logger.exception("Error handling /api/event")
                    self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "error": str(exc)})

        self._httpd = ThreadingHTTPServer((self.host, self.port), Handler)
        self._thread = threading.Thread(target=self._httpd.serve_forever, daemon=True, name="collector-http")
        self._thread.start()
        logger.info("Local collector HTTP server listening on http://%s:%d", self.host, self.port)

    def stop(self) -> None:
        if self._httpd is not None:
            self._httpd.shutdown()
            self._httpd.server_close()
            self._httpd = None
        if self._thread is not None:
            self._thread.join(timeout=3)
            self._thread = None
