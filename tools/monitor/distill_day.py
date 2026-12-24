"""Prepare daily monitor media/events for Agent distillation and safely clean up bulky media files.

Usage:
    python tools/monitor/distill_day.py prepare --date 2026-12-02 [--max-frames 24]
    python tools/monitor/distill_day.py cleanup --date 2026-12-02 [--dry-run] [--keep-recordings]
    python tools/monitor/distill_day.py status [--date 2026-12-02]
"""

from __future__ import annotations

import argparse
import json
import shutil
import sqlite3
import sys
from contextlib import closing
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
CONFIG_PATH = ROOT_DIR / "config" / "monitor-config.json"
SHOP_RULES_PATH = ROOT_DIR / "config" / "shop-rules.json"


def load_paths() -> tuple[Path, Path]:
    cfg = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    storage = cfg.get("storage", {})
    base_dir = ROOT_DIR / storage.get("base_dir", "data/monitor")
    db_path = ROOT_DIR / storage.get("db_path", "data/ops_data.db")
    return base_dir, db_path


def load_operation_cutoff() -> str:
    if SHOP_RULES_PATH.exists():
        try:
            rules = json.loads(SHOP_RULES_PATH.read_text(encoding="utf-8"))
            cutoff = str(rules.get("operation_day_cutoff", "")).strip()
            if cutoff:
                return cutoff
        except (OSError, json.JSONDecodeError):
            pass
    return "04:00"


def parse_cutoff(cutoff_str: str) -> tuple[int, int]:
    parts = cutoff_str.strip().split(":")
    if len(parts) != 2:
        raise ValueError(f"Invalid cutoff format '{cutoff_str}', expected HH:MM")
    hour, minute = int(parts[0]), int(parts[1])
    if not (0 <= hour <= 23 and 0 <= minute <= 59):
        raise ValueError(f"Invalid cutoff time '{cutoff_str}'")
    return hour, minute


def get_business_window(date_str: str, cutoff_str: str) -> tuple[datetime, datetime, list[str]]:
    """Return [start_dt, end_dt) and calendar dates spanning that window."""
    base_dt = datetime.strptime(date_str, "%Y-%m-%d")
    hour, minute = parse_cutoff(cutoff_str)
    start_dt = base_dt.replace(hour=hour, minute=minute, second=0, microsecond=0)
    end_dt = start_dt + timedelta(days=1)
    if hour == 0 and minute == 0:
        return start_dt, end_dt, [date_str]
    next_date_str = (base_dt + timedelta(days=1)).strftime("%Y-%m-%d")
    return start_dt, end_dt, [date_str, next_date_str]


def parse_iso_dt(ts: str | None) -> datetime | None:
    if not ts:
        return None
    try:
        dt = datetime.fromisoformat(ts.replace("Z", "+00:00"))
        return dt.replace(tzinfo=None) if dt.tzinfo is not None else dt
    except ValueError:
        return None


def in_window(ts: str | None, start_dt: datetime, end_dt: datetime) -> bool:
    dt = parse_iso_dt(ts)
    if dt is None:
        return False
    return start_dt <= dt < end_dt


def resolve_local_media(raw_path: str | None, storage_base: Path, kind: str, candidate_dates: list[str]) -> Path | None:
    """Resolve a media path, preferring the current workspace storage_base over legacy paths."""
    if not raw_path:
        return None
    p = Path(raw_path)
    parts = p.parts
    if kind in parts:
        idx = parts.index(kind)
        candidate = storage_base.joinpath(*parts[idx:])
        if candidate.exists():
            return candidate
    # Fallback: match by filename inside current storage_base date folders
    for dt in candidate_dates:
        date_dir = storage_base / kind / dt
        if date_dir.exists():
            matches = list(date_dir.rglob(p.name))
            if matches:
                return matches[0]
    if p.exists():
        return p
    return None


def dir_stats(path: Path) -> tuple[int, int]:
    if not path.exists():
        return 0, 0
    files = [f for f in path.rglob("*") if f.is_file()]
    return len(files), sum(f.stat().st_size for f in files)


def format_mb(num_bytes: int) -> str:
    return f"{num_bytes / (1024 * 1024):.2f} MB"


def load_sessions(
    storage_base: Path,
    db_path: Path,
    calendar_dates: list[str],
    start_dt: datetime,
    end_dt: datetime,
) -> list[dict[str, Any]]:
    seen_ids: set[str] = set()
    collected: list[dict[str, Any]] = []

    for dt in calendar_dates:
        sessions_file = storage_base / "sessions" / f"{dt}.json"
        rows: list[dict[str, Any]] = []
        if sessions_file.exists():
            data = json.loads(sessions_file.read_text(encoding="utf-8"))
            rows = data.get("sessions", [])
        elif db_path.exists():
            with closing(sqlite3.connect(db_path, timeout=10.0)) as conn:
                conn.row_factory = sqlite3.Row
                db_rows = conn.execute(
                    "SELECT * FROM recording_sessions WHERE date = ? ORDER BY started_at ASC",
                    (dt,),
                ).fetchall()
                for r in db_rows:
                    d = dict(r)
                    d["window_titles"] = json.loads(d.pop("window_titles_json", "[]") or "[]")
                    d["analyzed"] = bool(d.get("analyzed"))
                    rows.append(d)

        for s in rows:
            sid = s.get("session_id")
            if sid and sid in seen_ids:
                continue
            if not in_window(s.get("started_at"), start_dt, end_dt):
                continue
            if sid:
                seen_ids.add(sid)
            collected.append(s)

    collected.sort(key=lambda s: s.get("started_at") or "")
    return collected


def load_events(
    storage_base: Path,
    db_path: Path,
    calendar_dates: list[str],
    start_dt: datetime,
    end_dt: datetime,
    valid_session_ids: set[str],
) -> list[dict[str, Any]]:
    events: list[dict[str, Any]] = []
    for dt in calendar_dates:
        events_file = storage_base / "events" / f"{dt}.jsonl"
        rows: list[dict[str, Any]] = []
        if events_file.exists():
            for line in events_file.read_text(encoding="utf-8").splitlines():
                line = line.strip()
                if not line:
                    continue
                try:
                    rows.append(json.loads(line))
                except json.JSONDecodeError:
                    continue
        elif db_path.exists():
            with closing(sqlite3.connect(db_path, timeout=10.0)) as conn:
                conn.row_factory = sqlite3.Row
                db_rows = conn.execute(
                    "SELECT * FROM dom_events WHERE date = ? ORDER BY id ASC",
                    (dt,),
                ).fetchall()
                for r in db_rows:
                    d = dict(r)
                    d["extra"] = json.loads(d.pop("extra_json", "{}") or "{}")
                    rows.append(d)

        for ev in rows:
            sid = ev.get("session_id")
            if sid in valid_session_ids or (not sid and in_window(ev.get("timestamp"), start_dt, end_dt)):
                events.append(ev)

    return events


def pick_representative_frames(
    session_id: str,
    session_events: list[dict[str, Any]],
    storage_base: Path,
    candidate_dates: list[str],
    quota: int,
) -> list[dict[str, Any]]:
    """Select the highest-signal keyframes for a session."""
    if quota <= 0:
        return []

    scored: list[tuple[int, str, dict[str, Any]]] = []
    seen_paths: set[str] = set()

    # 1. Frames directly tied to meaningful DOM events
    for ev in session_events:
        ev_type = ev.get("event_type", "")
        if ev_type == "heartbeat":
            continue
        resolved = resolve_local_media(ev.get("keyframe_path"), storage_base, "keyframes", candidate_dates)
        if not resolved:
            continue
        key = str(resolved.resolve())
        if key in seen_paths:
            continue
        seen_paths.add(key)

        priority = 2
        if ev_type in ("route", "submit", "snapshot"):
            priority = 4
        elif ev_type in ("change", "page_data"):
            priority = 3
        elif ev.get("element_text"):
            priority = 2
        else:
            priority = 1

        scored.append(
            (
                priority,
                ev.get("timestamp", ""),
                {
                    "path": key,
                    "timestamp": ev.get("timestamp", "")[11:19],
                    "event_type": ev_type,
                    "page_title": ev.get("page_title", ""),
                    "url": ev.get("url", ""),
                    "element_text": (ev.get("element_text") or "")[:80],
                    "input_value": (ev.get("input_value") or "")[:80],
                },
            )
        )

    # 2. If few/no DOM-tied frames exist, sample evenly from the session's keyframe folder(s)
    for dt in candidate_dates:
        kf_dir = storage_base / "keyframes" / dt / session_id
        if not kf_dir.exists():
            continue
        all_pngs = sorted(kf_dir.glob("*.png"))
        if not scored and all_pngs:
            step = max(1, len(all_pngs) // max(1, quota))
            picks = all_pngs[::step][:quota]
            if all_pngs[-1] not in picks and len(picks) < quota:
                picks.append(all_pngs[-1])
            for p in picks:
                key = str(p.resolve())
                if key in seen_paths:
                    continue
                seen_paths.add(key)
                scored.append(
                    (
                        2,
                        p.name,
                        {
                            "path": key,
                            "timestamp": p.name[:6],
                            "event_type": "visual_frame",
                            "page_title": "",
                            "url": "",
                            "element_text": "",
                            "input_value": "",
                        },
                    )
                )

    # Sort by priority desc, take top quota, then restore chronological order
    scored.sort(key=lambda x: (-x[0], x[1]))
    chosen = scored[:quota]
    chosen.sort(key=lambda x: x[1])
    return [item[2] for item in chosen]


def compact_events(raw_events: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Remove heartbeats and deduplicate consecutive identical clicks/routes."""
    out: list[dict[str, Any]] = []
    prev_sig: tuple[str, str, str, str] | None = None
    for ev in raw_events:
        ev_type = ev.get("event_type", "")
        if ev_type == "heartbeat":
            continue
        sig = (
            ev_type,
            ev.get("url", ""),
            ev.get("element_text", ""),
            ev.get("input_value", ""),
        )
        if sig == prev_sig and ev_type in ("click", "route"):
            continue
        prev_sig = sig
        item: dict[str, Any] = {
            "time": (ev.get("timestamp") or "")[:19].replace("T", " "),
            "type": ev_type,
            "url": ev.get("url", ""),
            "page_title": ev.get("page_title", ""),
            "tag": ev.get("element_tag", ""),
            "text": (ev.get("element_text") or "")[:120],
            "input": (ev.get("input_value") or "")[:120],
        }
        extra = ev.get("extra") if isinstance(ev.get("extra"), dict) else {}
        if isinstance(extra.get("page_data"), dict) and extra["page_data"]:
            item["page_data"] = extra["page_data"]
        out.append(item)
    return out


def collect_session_media(
    sessions: list[dict[str, Any]],
    storage_base: Path,
    candidate_dates: list[str],
) -> tuple[list[Path], list[Path], int, int, int, int]:
    """Collect keyframe directories and recording files belonging to the given sessions."""
    kf_dirs: list[Path] = []
    seen_kf_dirs: set[str] = set()
    rec_files: list[Path] = []
    seen_recs: set[str] = set()

    kf_count = 0
    kf_bytes = 0
    rec_count = 0
    rec_bytes = 0

    for s in sessions:
        sid = s.get("session_id", "")
        if sid:
            for dt in candidate_dates:
                kf_dir = storage_base / "keyframes" / dt / sid
                if kf_dir.exists() and str(kf_dir.resolve()) not in seen_kf_dirs:
                    seen_kf_dirs.add(str(kf_dir.resolve()))
                    kf_dirs.append(kf_dir)
                    c, b = dir_stats(kf_dir)
                    kf_count += c
                    kf_bytes += b

        rec_path = resolve_local_media(s.get("video_path"), storage_base, "recordings", candidate_dates)
        if rec_path and rec_path.exists() and str(rec_path.resolve()) not in seen_recs:
            seen_recs.add(str(rec_path.resolve()))
            rec_files.append(rec_path)
            rec_count += 1
            rec_bytes += rec_path.stat().st_size

    return kf_dirs, rec_files, kf_count, kf_bytes, rec_count, rec_bytes


def cmd_prepare(date_str: str, max_frames: int, cutoff_str: str) -> int:
    storage_base, db_path = load_paths()
    digests_dir = storage_base / "digests"
    digests_dir.mkdir(parents=True, exist_ok=True)

    start_dt, end_dt, candidate_dates = get_business_window(date_str, cutoff_str)
    sessions = load_sessions(storage_base, db_path, candidate_dates, start_dt, end_dt)
    valid_session_ids = {s["session_id"] for s in sessions if s.get("session_id")}
    events = load_events(storage_base, db_path, candidate_dates, start_dt, end_dt, valid_session_ids)

    events_by_session: dict[str, list[dict[str, Any]]] = {}
    for ev in events:
        sid = ev.get("session_id") or "_orphan"
        events_by_session.setdefault(sid, []).append(ev)

    _, _, kf_count, kf_bytes, rec_count, rec_bytes = collect_session_media(
        sessions, storage_base, candidate_dates
    )

    # Filter out trivial 0-event, 1-frame noise sessions unless they have real titles
    active_sessions = [
        s for s in sessions
        if s.get("event_count", 0) > 0 or s.get("keyframe_count", 0) >= 2
    ]
    if not active_sessions:
        active_sessions = sessions

    # Allocate frame budget proportionally across sessions
    total_weight = sum(max(1, s.get("event_count", 0) + (s.get("keyframe_count", 0) // 4)) for s in active_sessions) or 1
    session_summaries: list[dict[str, Any]] = []
    all_selected_frames: list[dict[str, Any]] = []
    domains_seen: set[str] = set()

    for s in active_sessions:
        sid = s["session_id"]
        s_events = events_by_session.get(sid, [])
        weight = max(1, s.get("event_count", 0) + (s.get("keyframe_count", 0) // 4))
        quota = max(1, round(max_frames * weight / total_weight))
        frames = pick_representative_frames(sid, s_events, storage_base, candidate_dates, quota)

        for ev in s_events:
            host = urlparse(ev.get("url", "")).netloc
            if host:
                domains_seen.add(host)

        video_resolved = resolve_local_media(s.get("video_path"), storage_base, "recordings", candidate_dates)
        compact = compact_events(s_events)

        session_summaries.append(
            {
                "session_id": sid,
                "started_at": s.get("started_at", ""),
                "ended_at": s.get("ended_at", ""),
                "matched_rule": s.get("matched_rule", ""),
                "window_titles": s.get("window_titles", [])[:8],
                "event_count": len(compact),
                "raw_keyframe_count": s.get("keyframe_count", 0),
                "video_path": str(video_resolved.resolve()) if video_resolved else None,
                "selected_frames": frames,
                "events": compact,
            }
        )
        all_selected_frames.extend(frames)

    # Cap total selected frames strictly to max_frames
    if len(all_selected_frames) > max_frames:
        step = len(all_selected_frames) / max_frames
        all_selected_frames = [all_selected_frames[int(i * step)] for i in range(max_frames)]

    prep_payload = {
        "date": date_str,
        "window": {
            "cutoff": cutoff_str,
            "start": start_dt.isoformat(timespec="seconds"),
            "end": end_dt.isoformat(timespec="seconds"),
            "calendar_dates": candidate_dates,
        },
        "generated_at": datetime.now().isoformat(timespec="seconds"),
        "target_digest_path": str((digests_dir / f"{date_str}_操作轨迹.md").resolve()),
        "media_stats": {
            "keyframe_files": kf_count,
            "keyframe_mb": round(kf_bytes / (1024 * 1024), 2),
            "recording_files": rec_count,
            "recording_mb": round(rec_bytes / (1024 * 1024), 2),
            "total_media_mb": round((kf_bytes + rec_bytes) / (1024 * 1024), 2),
        },
        "domains": sorted(domains_seen),
        "total_sessions": len(sessions),
        "active_sessions": len(active_sessions),
        "total_non_heartbeat_events": sum(len(s["events"]) for s in session_summaries),
        "selected_frames_for_vision": all_selected_frames,
        "sessions": session_summaries,
    }

    prep_path = digests_dir / f"{date_str}_prep.json"
    prep_path.write_text(json.dumps(prep_payload, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"Prepared distillation bundle for {date_str} (window: {start_dt.strftime('%Y-%m-%d %H:%M')} ~ {end_dt.strftime('%Y-%m-%d %H:%M')})")
    print(f"  Prep JSON     : {prep_path}")
    print(f"  Target Digest : {digests_dir / f'{date_str}_操作轨迹.md'}")
    print(f"  Sessions      : {len(active_sessions)} active / {len(sessions)} total")
    print(f"  DOM Events    : {prep_payload['total_non_heartbeat_events']} meaningful events")
    print(f"  Domains       : {', '.join(prep_payload['domains']) or '(none)'}")
    print(f"  Media Footprint: {kf_count} keyframes ({format_mb(kf_bytes)}) + {rec_count} recordings ({format_mb(rec_bytes)}) = {format_mb(kf_bytes + rec_bytes)}")
    print(f"  Selected Frames for Agent Vision ({len(all_selected_frames)}):")
    for idx, f in enumerate(all_selected_frames, 1):
        label = f["page_title"] or f["element_text"] or f["event_type"]
        print(f"    [{idx:02d}] {f['timestamp']} | {f['event_type']:12s} | {label[:40]} -> {f['path']}")
    return 0


def cmd_cleanup(date_str: str, keep_recordings: bool, dry_run: bool, force: bool, cutoff_str: str) -> int:
    storage_base, db_path = load_paths()
    digest_path = storage_base / "digests" / f"{date_str}_操作轨迹.md"
    prep_path = storage_base / "digests" / f"{date_str}_prep.json"

    if not force:
        if not digest_path.exists() or digest_path.stat().st_size < 100:
            print(
                f"ERROR: Refusing to delete media because digest is missing or too short: {digest_path}\n"
                "Generate the text digest first, or pass --force to override.",
                file=sys.stderr,
            )
            return 2

    start_dt, end_dt, candidate_dates = get_business_window(date_str, cutoff_str)
    sessions = load_sessions(storage_base, db_path, candidate_dates, start_dt, end_dt)
    session_ids = {s["session_id"] for s in sessions if s.get("session_id")}

    kf_dirs, rec_files, kf_count, kf_bytes, rec_count, rec_bytes = collect_session_media(
        sessions, storage_base, candidate_dates
    )
    reclaim_bytes = kf_bytes + (0 if keep_recordings else rec_bytes)

    if dry_run:
        print(f"[DRY RUN] Cleanup plan for {date_str} (window: {start_dt.strftime('%Y-%m-%d %H:%M')} ~ {end_dt.strftime('%Y-%m-%d %H:%M')}):")
        print(f"  Sessions matched : {len(sessions)}")
        print(f"  Delete keyframes : {len(kf_dirs)} session dirs ({kf_count} files, {format_mb(kf_bytes)})")
        if keep_recordings:
            print(f"  Keep recordings  : {rec_count} files ({format_mb(rec_bytes)})")
        else:
            print(f"  Delete recordings: {rec_count} files ({format_mb(rec_bytes)})")
        print(f"  Estimated reclaim: {format_mb(reclaim_bytes)}")
        return 0

    for kf_dir in kf_dirs:
        if kf_dir.exists():
            shutil.rmtree(kf_dir)
    if not keep_recordings:
        for rec_file in rec_files:
            if rec_file.exists():
                rec_file.unlink()
    for kind in ("keyframes", "recordings"):
        for dt in candidate_dates:
            date_dir = storage_base / kind / dt
            if date_dir.exists() and not any(date_dir.iterdir()):
                date_dir.rmdir()
    if prep_path.exists():
        prep_path.unlink()

    # Mark matched sessions as analyzed in SQLite & refresh sessions JSON
    if db_path.exists() and session_ids:
        placeholders = ",".join("?" for _ in session_ids)
        with closing(sqlite3.connect(db_path, timeout=10.0)) as conn, conn:
            conn.execute(
                f"UPDATE recording_sessions SET analyzed = 1 WHERE session_id IN ({placeholders})",
                tuple(session_ids),
            )
    for dt in candidate_dates:
        sessions_file = storage_base / "sessions" / f"{dt}.json"
        if not sessions_file.exists():
            continue
        data = json.loads(sessions_file.read_text(encoding="utf-8"))
        changed = False
        for s in data.get("sessions", []):
            if s.get("session_id") in session_ids:
                s["analyzed"] = True
                changed = True
        if changed:
            data["cleaned_at"] = datetime.now().isoformat(timespec="seconds")
            data["digest_path"] = str(digest_path.resolve())
            sessions_file.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"Cleanup completed for {date_str}.")
    print(f"  Reclaimed : {format_mb(reclaim_bytes)} (keyframes: {kf_count}, recordings: {0 if keep_recordings else rec_count})")
    print(f"  Preserved : {digest_path}")
    return 0


def cmd_status(date_str: str | None) -> int:
    storage_base, _ = load_paths()
    dates: set[str] = set()
    for sub in ("keyframes", "recordings", "events", "sessions", "digests"):
        d = storage_base / sub
        if not d.exists():
            continue
        for item in d.iterdir():
            name = item.name[:10]
            if len(name) == 10 and name[4] == "-" and name[7] == "-":
                dates.add(name)

    target_dates = [date_str] if date_str else sorted(dates)
    if not target_dates:
        print("No monitor data found.")
        return 0

    print(f"{'Date':12s} {'Keyframes':14s} {'Recordings':14s} {'Digest':10s}")
    print("-" * 56)
    for dt in target_dates:
        kfc, kfb = dir_stats(storage_base / "keyframes" / dt)
        recc, recb = dir_stats(storage_base / "recordings" / dt)
        digest_ok = (storage_base / "digests" / f"{dt}_操作轨迹.md").exists()
        print(
            f"{dt:12s} {f'{kfc} ({format_mb(kfb)})':14s} {f'{recc} ({format_mb(recb)})':14s} {'YES' if digest_ok else 'NO':10s}"
        )
    return 0


def default_operation_date(cutoff_str: str) -> str:
    now = datetime.now()
    hour, minute = parse_cutoff(cutoff_str)
    if (now.hour, now.minute) < (hour, minute):
        return (now - timedelta(days=1)).strftime("%Y-%m-%d")
    return now.strftime("%Y-%m-%d")


def main() -> int:
    parser = argparse.ArgumentParser(description="Distill daily monitor media into text logs and clean up disk space.")
    sub = parser.add_subparsers(dest="cmd", required=True)

    default_cutoff = load_operation_cutoff()
    default_today = default_operation_date(default_cutoff)

    p_prep = sub.add_parser("prepare", help="Build compact timeline + representative keyframes list for Agent vision.")
    p_prep.add_argument("--date", default=default_today, help="Target operation date YYYY-MM-DD (default: current operation day)")
    p_prep.add_argument("--max-frames", type=int, default=24, help="Max keyframes to select for vision inspection")
    p_prep.add_argument("--cutoff", default=default_cutoff, help=f"Day cutoff HH:MM (default: {default_cutoff}; e.g. 04:00 means D 04:00 ~ D+1 04:00)")

    p_clean = sub.add_parser("cleanup", help="Delete raw keyframes/recordings after text digest is verified.")
    p_clean.add_argument("--date", default=default_today, help="Target operation date YYYY-MM-DD (default: current operation day)")
    p_clean.add_argument("--keep-recordings", action="store_true", help="Keep MP4 videos and only delete PNG keyframes")
    p_clean.add_argument("--dry-run", action="store_true", help="Preview what would be deleted without deleting")
    p_clean.add_argument("--force", action="store_true", help="Delete even if digest markdown does not exist")
    p_clean.add_argument("--cutoff", default=default_cutoff, help=f"Day cutoff HH:MM (default: {default_cutoff}; e.g. 04:00 means D 04:00 ~ D+1 04:00)")

    p_stat = sub.add_parser("status", help="Show disk usage and digest status by date.")
    p_stat.add_argument("--date", default=None, help="Optional specific date YYYY-MM-DD")

    args = parser.parse_args()
    if args.cmd == "prepare":
        return cmd_prepare(args.date, args.max_frames, args.cutoff)
    if args.cmd == "cleanup":
        return cmd_cleanup(args.date, args.keep_recordings, args.dry_run, args.force, args.cutoff)
    if args.cmd == "status":
        return cmd_status(args.date)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
