"""Cross-platform active browser window and URL/title watcher (Windows + macOS)."""

from __future__ import annotations

import platform
import subprocess
from dataclasses import dataclass
from typing import Optional

import psutil


@dataclass
class ActiveWindowInfo:
    process_name: str
    title: str
    url: str = ""
    bbox: Optional[tuple[int, int, int, int]] = None  # (left, top, width, height)


def _get_windows_active_window() -> Optional[ActiveWindowInfo]:
    import ctypes
    from ctypes import wintypes

    user32 = ctypes.windll.user32
    hwnd = user32.GetForegroundWindow()
    if not hwnd:
        return None

    length = user32.GetWindowTextLengthW(hwnd)
    buf = ctypes.create_unicode_buffer(length + 1)
    user32.GetWindowTextW(hwnd, buf, length + 1)
    title = buf.value.strip()

    pid = wintypes.DWORD()
    user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
    proc_name = ""
    try:
        proc_name = psutil.Process(pid.value).name().lower()
    except (psutil.NoSuchProcess, psutil.AccessDenied):
        return None

    rect = wintypes.RECT()
    bbox = None
    if user32.GetWindowRect(hwnd, ctypes.byref(rect)):
        width = max(0, rect.right - rect.left)
        height = max(0, rect.bottom - rect.top)
        if width > 100 and height > 100:
            bbox = (rect.left, rect.top, width, height)

    return ActiveWindowInfo(process_name=proc_name, title=title, url="", bbox=bbox)


def _get_macos_active_window() -> Optional[ActiveWindowInfo]:
    app_script = (
        'tell application "System Events" to get name of first application process '
        'whose frontmost is true'
    )
    try:
        app_name = subprocess.check_output(
            ["osascript", "-e", app_script], text=True, timeout=2
        ).strip()
    except Exception:
        return None

    title = ""
    url = ""
    lower = app_name.lower()

    if "edge" in lower or "chrome" in lower or "brave" in lower or "arc" in lower:
        tab_script = (
            f'tell application "{app_name}"\n'
            '  if (count of windows) > 0 then\n'
            '    set t to active tab of front window\n'
            '    return (title of t) & "|||" & (URL of t)\n'
            '  end if\n'
            'end tell'
        )
        try:
            out = subprocess.check_output(
                ["osascript", "-e", tab_script], text=True, timeout=2
            ).strip()
            if "|||" in out:
                title, url = out.split("|||", 1)
        except Exception:
            pass
    elif "safari" in lower:
        tab_script = (
            'tell application "Safari"\n'
            '  if (count of windows) > 0 then\n'
            '    return (name of current tab of front window) & "|||" & (URL of current tab of front window)\n'
            '  end if\n'
            'end tell'
        )
        try:
            out = subprocess.check_output(
                ["osascript", "-e", tab_script], text=True, timeout=2
            ).strip()
            if "|||" in out:
                title, url = out.split("|||", 1)
        except Exception:
            pass

    return ActiveWindowInfo(process_name=lower, title=title.strip(), url=url.strip())


def get_active_window() -> Optional[ActiveWindowInfo]:
    system = platform.system()
    if system == "Windows":
        return _get_windows_active_window()
    if system == "Darwin":
        return _get_macos_active_window()
    return None


def match_target_window(
    info: Optional[ActiveWindowInfo],
    watch_browsers: list[str],
    watch_domains: list[str],
    watch_title_keywords: list[str],
) -> Optional[str]:
    """Return the matched domain or keyword if the active window is a target page."""
    if info is None:
        return None

    proc = info.process_name.lower()
    if not any(b.lower() in proc for b in watch_browsers):
        return None

    haystack_url = info.url.lower()
    haystack_title = info.title.lower()

    for domain in watch_domains:
        d = domain.lower()
        if d in haystack_url or d in haystack_title:
            return f"domain:{domain}"

    for kw in watch_title_keywords:
        if kw.lower() in haystack_title or kw.lower() in haystack_url:
            return f"keyword:{kw}"

    return None
