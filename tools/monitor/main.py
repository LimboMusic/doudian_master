"""Always-on background daemon: visual screen recording + browser DOM event collector."""

from __future__ import annotations

import json
import logging
import signal
import sys
import threading
import time
from datetime import datetime
from pathlib import Path
from typing import Any, Optional

MONITOR_DIR = Path(__file__).resolve().parent
ROOT_DIR = MONITOR_DIR.parent.parent
DAILY_REPORT_DIR = ROOT_DIR / "tools" / "daily-report"
if str(MONITOR_DIR) not in sys.path:
    sys.path.insert(0, str(MONITOR_DIR))
if str(DAILY_REPORT_DIR) not in sys.path:
    sys.path.insert(0, str(DAILY_REPORT_DIR))

from db import OpsDatabase
from recorder.capture import SessionRecorder
from recorder.event_server import CollectorHTTPServer
from recorder.window_watcher import get_active_window, match_target_window

CONFIG_PATH = ROOT_DIR / "config" / "monitor-config.json"
LOG_DIR = ROOT_DIR / "logs"


def setup_logging() -> logging.Logger:
    LOG_DIR.mkdir(parents=True, exist_ok=True)
    log_file = LOG_DIR / f"monitor_{datetime.now().strftime('%Y-%m-%d')}.log"
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
        handlers=[
            logging.FileHandler(log_file, encoding="utf-8"),
            logging.StreamHandler(sys.stdout),
        ],
    )
    return logging.getLogger("doudian_monitor")


def load_config() -> dict:
    return json.loads(CONFIG_PATH.read_text(encoding="utf-8"))


class MonitorCoordinator:
    """Thread-safe coordinator binding visual SessionRecorder and DOM event ingestion."""

    def __init__(self, cfg: dict, db: OpsDatabase, storage_base: Path) -> None:
        self.cfg = cfg
        self.db = db
        self.storage_base = storage_base
        self.logger = logging.getLogger("doudian_monitor.coordinator")

        self.recording_cfg = cfg.get("recording", {})
        self.server_cfg = cfg.get("server", {})
        self.idle_stop_sec = float(cfg.get("idle_stop_sec", 15.0))
        self.capture_on_dom_event = bool(self.server_cfg.get("capture_on_dom_event", True))
        self.min_event_capture_interval = float(
            self.server_cfg.get("min_event_capture_interval_sec", 0.6)
        )

        self._lock = threading.RLock()
        self.active_recorder: Optional[SessionRecorder] = None
        self.active_meta: Optional[dict[str, Any]] = None
        self.last_match_ts: float = 0.0
        self.last_event_capture_ts: float = 0.0
        self.last_url: str = ""
        self.today_events_count: int = 0
        self._today_date: str = datetime.now().strftime("%Y-%m-%d")

    def _ensure_session_locked(self, browser: str, matched_rule: str) -> str:
        today = datetime.now().strftime("%Y-%m-%d")
        if today != self._today_date:
            self._today_date = today
            self.today_events_count = 0

        if self.active_recorder is not None and self.active_recorder.date_str != today:
            self._finalize_locked()

        if self.active_recorder is None:
            session_id = datetime.now().strftime("%Y%m%d_%H%M%S")
            self.active_recorder = SessionRecorder(
                session_id=session_id,
                date_str=today,
                storage_base=self.storage_base,
                recording_cfg=self.recording_cfg,
            )
            self.active_meta = {
                "session_id": session_id,
                "date": today,
                "started_at": datetime.now().isoformat(timespec="seconds"),
                "ended_at": None,
                "browser": browser,
                "matched_rule": matched_rule,
                "window_titles": [],
                "video_path": str(self.active_recorder.video_path) if self.active_recorder.video_path else None,
                "keyframe_dir": str(self.active_recorder.keyframe_dir),
                "keyframe_count": 0,
                "event_count": 0,
                "analyzed": 0,
            }
            self.db.save_session(self.active_meta)
            self.logger.info("Started session %s [%s | %s]", session_id, browser, matched_rule)
        return self.active_meta["session_id"]  # type: ignore[index]

    def _finalize_locked(self) -> None:
        if self.active_recorder is None or self.active_meta is None:
            return
        self.active_recorder.close()
        self.active_meta["ended_at"] = datetime.now().isoformat(timespec="seconds")
        self.active_meta["window_titles"] = self.active_recorder.window_titles
        self.active_meta["keyframe_count"] = len(self.active_recorder.keyframe_paths)
        self.active_meta["video_path"] = (
            str(self.active_recorder.video_path) if self.active_recorder.video_path else None
        )
        self.db.save_session(self.active_meta)
        self.logger.info(
            "Session %s saved (%d keyframes, %d DOM events).",
            self.active_meta["session_id"],
            self.active_meta["keyframe_count"],
            self.active_meta.get("event_count", 0),
        )
        self.active_recorder = None
        self.active_meta = None

    def on_window_tick(
        self,
        matched_rule: Optional[str],
        browser: str = "",
        title: str = "",
        bbox: Optional[tuple[int, int, int, int]] = None,
    ) -> bool:
        now_ts = time.time()
        with self._lock:
            if matched_rule:
                self.last_match_ts = now_ts
                self._ensure_session_locked(browser=browser, matched_rule=matched_rule)
                if self.active_recorder is not None:
                    self.active_recorder.capture_step(title=title, bbox=bbox)
                return True

            if self.active_recorder is not None and (now_ts - self.last_match_ts) >= self.idle_stop_sec:
                self._finalize_locked()
            return False

    def on_dom_event(self, payload: dict[str, Any]) -> dict[str, Any]:
        now = datetime.now()
        now_ts = time.time()
        date_str = now.strftime("%Y-%m-%d")
        event_type = str(payload.get("event_type", "unknown")).strip().lower()
        url = str(payload.get("url", "")).strip()
        page_title = str(payload.get("page_title", "")).strip()
        browser = str(payload.get("browser", "extension")).strip()

        with self._lock:
            self.last_match_ts = now_ts
            if url:
                self.last_url = url
            session_id = self._ensure_session_locked(
                browser=browser,
                matched_rule=f"ext:{url.split('/')[2] if '://' in url else 'dom'}",
            )

            # Heartbeat only keeps the session alive without polluting dom_events
            if event_type == "heartbeat":
                return {"session_id": session_id, "recorded": False}

            keyframe_path: Optional[str] = None
            if (
                self.capture_on_dom_event
                and self.active_recorder is not None
                and event_type in ("click", "change", "submit", "route", "snapshot")
                and (now_ts - self.last_event_capture_ts) >= self.min_event_capture_interval
            ):
                win = get_active_window()
                bbox = win.bbox if win else None
                keyframe_path = self.active_recorder.capture_step(
                    title=page_title or (win.title if win else ""),
                    bbox=bbox,
                    force_keyframe=True,
                    tag=event_type,
                )
                self.last_event_capture_ts = now_ts

            event_record = {
                "date": date_str,
                "timestamp": now.isoformat(timespec="milliseconds"),
                "session_id": session_id,
                "event_type": event_type,
                "url": url,
                "page_title": page_title,
                "element_tag": str(payload.get("element_tag", ""))[:40],
                "element_text": str(payload.get("element_text", ""))[:300],
                "css_selector": str(payload.get("css_selector", ""))[:300],
                "input_value": str(payload.get("input_value", ""))[:200],
                "extra": payload.get("extra") if isinstance(payload.get("extra"), dict) else {},
                "keyframe_path": keyframe_path,
            }
            event_id = self.db.save_dom_event(event_record)
            self.today_events_count += 1
            if self.active_meta is not None:
                self.active_meta["event_count"] = int(self.active_meta.get("event_count", 0)) + 1
            return {
                "session_id": session_id,
                "event_id": event_id,
                "keyframe_path": keyframe_path,
                "recorded": True,
            }

    def get_health(self) -> dict[str, Any]:
        with self._lock:
            return {
                "status": "ok",
                "recording": self.active_recorder is not None,
                "session_id": self.active_meta["session_id"] if self.active_meta else None,
                "session_keyframes": len(self.active_recorder.keyframe_paths) if self.active_recorder else 0,
                "today_events": self.today_events_count,
                "last_url": self.last_url,
                "time": datetime.now().isoformat(timespec="seconds"),
            }

    def shutdown(self) -> None:
        with self._lock:
            self._finalize_locked()


def run_daemon() -> None:
    logger = setup_logging()
    cfg = load_config()

    storage_base = (ROOT_DIR / cfg["storage"]["base_dir"]).resolve()
    db_path = (ROOT_DIR / cfg["storage"].get("db_path", "data/ops_data.db")).resolve()
    db = OpsDatabase(storage_base, db_path=db_path)
    coordinator = MonitorCoordinator(cfg=cfg, db=db, storage_base=storage_base)

    server_cfg = cfg.get("server", {})
    host = str(server_cfg.get("host", "127.0.0.1"))
    port = int(server_cfg.get("port", 18765))
    http_server = CollectorHTTPServer(
        host=host,
        port=port,
        on_event=coordinator.on_dom_event,
        get_health=coordinator.get_health,
        get_events=db.get_recent_events,
        storage_base=storage_base,
    )
    http_server.start()

    poll_interval = float(cfg.get("poll_interval_sec", 2.0))
    watch_browsers = cfg.get("watch_browsers", [])
    watch_domains = cfg.get("watch_domains", [])
    watch_keywords = cfg.get("watch_title_keywords", [])
    capture_interval = 1.0 / max(0.2, float(cfg.get("recording", {}).get("fps", 1.0)))

    running = True

    def _handle_stop(signum, _frame):
        nonlocal running
        logger.info("Received signal %s, shutting down gracefully...", signum)
        running = False

    signal.signal(signal.SIGINT, _handle_stop)
    signal.signal(signal.SIGTERM, _handle_stop)

    logger.info("doudian_monitor started. Storage: %s | Status UI: http://%s:%d/", storage_base, host, port)

    try:
        while running:
            win = get_active_window()
            matched_rule = match_target_window(win, watch_browsers, watch_domains, watch_keywords)
            is_active = coordinator.on_window_tick(
                matched_rule=matched_rule,
                browser=win.process_name if win else "",
                title=win.title if win else "",
                bbox=win.bbox if win else None,
            )
            time.sleep(capture_interval if is_active else poll_interval)
    finally:
        http_server.stop()
        coordinator.shutdown()
        logger.info("doudian_monitor stopped.")


if __name__ == "__main__":
    run_daemon()
