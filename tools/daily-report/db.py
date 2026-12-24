"""SQLite persistence, daily JSON session index, and DOM event JSONL store."""

from __future__ import annotations

import json
import sqlite3
from contextlib import closing
from datetime import datetime
from pathlib import Path
from typing import Any


class OpsDatabase:
    def __init__(self, storage_base: Path, db_path: Path | None = None) -> None:
        self.storage_base = storage_base
        self.storage_base.mkdir(parents=True, exist_ok=True)
        (self.storage_base / "recordings").mkdir(exist_ok=True)
        (self.storage_base / "keyframes").mkdir(exist_ok=True)
        (self.storage_base / "sessions").mkdir(exist_ok=True)
        (self.storage_base / "events").mkdir(exist_ok=True)

        self.db_path = db_path if db_path is not None else (self.storage_base.parent / "ops_data.db")
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, timeout=10.0)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_schema(self) -> None:
        with closing(self._connect()) as conn, conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS recording_sessions (
                    session_id TEXT PRIMARY KEY,
                    date TEXT NOT NULL,
                    started_at TEXT NOT NULL,
                    ended_at TEXT,
                    browser TEXT,
                    matched_rule TEXT,
                    window_titles_json TEXT DEFAULT '[]',
                    video_path TEXT,
                    keyframe_dir TEXT,
                    keyframe_count INTEGER DEFAULT 0,
                    event_count INTEGER DEFAULT 0,
                    analyzed INTEGER DEFAULT 0
                );

                CREATE TABLE IF NOT EXISTS dom_events (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    date TEXT NOT NULL,
                    timestamp TEXT NOT NULL,
                    session_id TEXT,
                    event_type TEXT NOT NULL,
                    url TEXT,
                    page_title TEXT,
                    element_tag TEXT,
                    element_text TEXT,
                    css_selector TEXT,
                    input_value TEXT,
                    extra_json TEXT,
                    keyframe_path TEXT
                );

                CREATE INDEX IF NOT EXISTS idx_dom_events_date ON dom_events(date);
                CREATE INDEX IF NOT EXISTS idx_dom_events_session ON dom_events(session_id);

                CREATE TABLE IF NOT EXISTS daily_metrics (
                    date TEXT PRIMARY KEY,
                    sales_revenue REAL,
                    ad_cost REAL,
                    product_cost REAL,
                    other_cost REAL,
                    total_cost REAL,
                    estimated_profit REAL,
                    summary TEXT,
                    report_path TEXT,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS product_daily_exposure (
                    date TEXT NOT NULL,
                    product_id TEXT NOT NULL,
                    product_name TEXT NOT NULL,
                    category TEXT NOT NULL DEFAULT 'top10',
                    listed_date TEXT DEFAULT '',
                    exposure INTEGER DEFAULT 0,
                    exposure_dod_pct REAL,
                    exposure_7d INTEGER,
                    clicks INTEGER DEFAULT 0,
                    ctr REAL,
                    orders INTEGER DEFAULT 0,
                    gmv REAL DEFAULT 0,
                    trend_note TEXT DEFAULT '',
                    updated_at TEXT NOT NULL,
                    PRIMARY KEY (date, product_id)
                );

                CREATE INDEX IF NOT EXISTS idx_pde_product_date
                    ON product_daily_exposure(product_id, date);
                CREATE INDEX IF NOT EXISTS idx_pde_date
                    ON product_daily_exposure(date);
                """
            )
            # Migrate older DBs that lack event_count column
            cols = {r["name"] for r in conn.execute("PRAGMA table_info(recording_sessions)").fetchall()}
            if "event_count" not in cols:
                conn.execute("ALTER TABLE recording_sessions ADD COLUMN event_count INTEGER DEFAULT 0")

    def save_session(self, session: dict[str, Any]) -> None:
        with closing(self._connect()) as conn, conn:
            conn.execute(
                """
                INSERT INTO recording_sessions (
                    session_id, date, started_at, ended_at, browser,
                    matched_rule, window_titles_json, video_path,
                    keyframe_dir, keyframe_count, event_count, analyzed
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(session_id) DO UPDATE SET
                    ended_at=excluded.ended_at,
                    window_titles_json=excluded.window_titles_json,
                    video_path=excluded.video_path,
                    keyframe_count=excluded.keyframe_count,
                    event_count=excluded.event_count
                """,
                (
                    session["session_id"],
                    session["date"],
                    session["started_at"],
                    session.get("ended_at"),
                    session.get("browser", ""),
                    session.get("matched_rule", ""),
                    json.dumps(session.get("window_titles", []), ensure_ascii=False),
                    session.get("video_path"),
                    session.get("keyframe_dir"),
                    session.get("keyframe_count", 0),
                    session.get("event_count", 0),
                    int(session.get("analyzed", 0)),
                ),
            )
        self._export_daily_index(session["date"])

    def save_dom_event(self, event: dict[str, Any]) -> int:
        date_str = event["date"]
        with closing(self._connect()) as conn, conn:
            cur = conn.execute(
                """
                INSERT INTO dom_events (
                    date, timestamp, session_id, event_type, url, page_title,
                    element_tag, element_text, css_selector, input_value,
                    extra_json, keyframe_path
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    date_str,
                    event["timestamp"],
                    event.get("session_id"),
                    event["event_type"],
                    event.get("url", ""),
                    event.get("page_title", ""),
                    event.get("element_tag", ""),
                    event.get("element_text", ""),
                    event.get("css_selector", ""),
                    event.get("input_value", ""),
                    json.dumps(event.get("extra") or {}, ensure_ascii=False),
                    event.get("keyframe_path"),
                ),
            )
            row_id = int(cur.lastrowid)

        # Append to human/agent-friendly daily JSONL stream
        jsonl_path = self.storage_base / "events" / f"{date_str}.jsonl"
        record = {"id": row_id, **event}
        with jsonl_path.open("a", encoding="utf-8") as f:
            f.write(json.dumps(record, ensure_ascii=False) + "\n")
        return row_id

    def get_recent_events(self, date_str: str, limit: int = 50) -> list[dict[str, Any]]:
        with closing(self._connect()) as conn:
            rows = conn.execute(
                "SELECT * FROM dom_events WHERE date = ? ORDER BY id DESC LIMIT ?",
                (date_str, limit),
            ).fetchall()
        result = []
        for r in rows:
            result.append(
                {
                    "id": r["id"],
                    "timestamp": r["timestamp"],
                    "session_id": r["session_id"],
                    "event_type": r["event_type"],
                    "url": r["url"],
                    "page_title": r["page_title"],
                    "element_tag": r["element_tag"],
                    "element_text": r["element_text"],
                    "css_selector": r["css_selector"],
                    "input_value": r["input_value"],
                    "extra": json.loads(r["extra_json"] or "{}"),
                    "keyframe_path": r["keyframe_path"],
                }
            )
        return result

    def _export_daily_index(self, date_str: str) -> None:
        with closing(self._connect()) as conn:
            rows = conn.execute(
                "SELECT * FROM recording_sessions WHERE date = ? ORDER BY started_at ASC",
                (date_str,),
            ).fetchall()

        sessions = []
        for r in rows:
            sessions.append(
                {
                    "session_id": r["session_id"],
                    "date": r["date"],
                    "started_at": r["started_at"],
                    "ended_at": r["ended_at"],
                    "browser": r["browser"],
                    "matched_rule": r["matched_rule"],
                    "window_titles": json.loads(r["window_titles_json"] or "[]"),
                    "video_path": r["video_path"],
                    "keyframe_dir": r["keyframe_dir"],
                    "keyframe_count": r["keyframe_count"],
                    "event_count": r["event_count"],
                    "analyzed": bool(r["analyzed"]),
                }
            )

        index_path = self.storage_base / "sessions" / f"{date_str}.json"
        index_path.write_text(
            json.dumps(
                {
                    "date": date_str,
                    "updated_at": datetime.now().isoformat(timespec="seconds"),
                    "total_sessions": len(sessions),
                    "sessions": sessions,
                },
                ensure_ascii=False,
                indent=2,
            ),
            encoding="utf-8",
        )
