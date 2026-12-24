"""Idempotent daily catch-up gate for Antigravity scheduled automations.

Usage:
    python daily_catchup_gate.py --state-file <path> [--tz-offset 8] [--force] -- <cmd> [args...]

Designed to pair with a high-frequency cron window (e.g. `CRON_TZ=Asia/Shanghai */5 21-23 * * *`):
- First tick of the day (at 21:00 if online, or within 5 minutes of opening Antigravity
  if missed at 21:00) runs the wrapped command and records today's date on exit code 0.
- Subsequent ticks on the same day exit 0 immediately without spawning extra conversations.
- If the wrapped command exits non-zero, today's date is NOT recorded so the next tick retries.
"""

from __future__ import annotations

import argparse
import datetime
import json
import os
import shutil
import subprocess
import sys


def load_last_date(state_file: str) -> str | None:
    if not os.path.exists(state_file):
        return None
    try:
        with open(state_file, "r", encoding="utf-8") as f:
            data = json.load(f)
        if isinstance(data, dict):
            val = data.get("last_triggered_date")
            return str(val) if val else None
    except Exception:
        return None
    return None


def save_last_date(state_file: str, date_str: str, now_iso: str) -> None:
    parent = os.path.dirname(os.path.abspath(state_file))
    if parent:
        os.makedirs(parent, exist_ok=True)
    tmp_path = f"{state_file}.tmp"
    payload = {
        "last_triggered_date": date_str,
        "last_triggered_at": now_iso,
    }
    with open(tmp_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    os.replace(tmp_path, state_file)


def main() -> int:
    argv = sys.argv[1:]
    if "--" not in argv:
        print("[gate] Missing '--' separator before target command.", file=sys.stderr)
        return 2

    sep_idx = argv.index("--")
    gate_args = argv[:sep_idx]
    cmd = argv[sep_idx + 1 :]
    if not cmd:
        print("[gate] No target command provided after '--'.", file=sys.stderr)
        return 2

    parser = argparse.ArgumentParser(add_help=False)
    parser.add_argument("--state-file", required=True)
    parser.add_argument("--tz-offset", type=float, default=8.0)
    parser.add_argument("--force", action="store_true")
    ns = parser.parse_args(gate_args)

    tz = datetime.timezone(datetime.timedelta(hours=ns.tz_offset))
    now = datetime.datetime.now(tz)
    today = now.strftime("%Y-%m-%d")

    last_date = load_last_date(ns.state_file)
    if not ns.force and last_date == today:
        print(f"[gate] Already triggered for {today}; skipping.", flush=True)
        return 0

    exe = shutil.which(cmd[0]) or cmd[0]
    full_cmd = [exe] + cmd[1:]
    print(f"[gate] Triggering for {today} at {now.isoformat()}", flush=True)

    try:
        proc = subprocess.run(full_cmd)
    except OSError as exc:
        print(f"[gate] Failed to launch {full_cmd[0]}: {exc}", file=sys.stderr, flush=True)
        return 127

    if proc.returncode == 0:
        save_last_date(ns.state_file, today, now.isoformat())
        print(f"[gate] Recorded successful trigger for {today}.", flush=True)
    else:
        print(
            f"[gate] Command exited {proc.returncode}; not recording {today} so next tick will retry.",
            file=sys.stderr,
            flush=True,
        )

    return proc.returncode


if __name__ == "__main__":
    sys.exit(main())
