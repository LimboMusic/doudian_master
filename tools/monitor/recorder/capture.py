"""Low-FPS screen recorder + visual-change keyframe extractor (Windows + macOS)."""

from __future__ import annotations

import logging
import platform
import shutil
import subprocess
import time
from datetime import datetime
from pathlib import Path
from typing import Optional

from PIL import Image, ImageChops, ImageDraw, ImageGrab

try:
    import mss
except ImportError:
    mss = None

logger = logging.getLogger("doudian_monitor.capture")

# Ensure physical pixel coordinates match between GetCursorPos, GetWindowRect, and ImageGrab on Windows
if platform.system() == "Windows":
    try:
        import ctypes

        try:
            ctypes.windll.user32.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))
        except Exception:
            ctypes.windll.user32.SetProcessDPIAware()
    except Exception:
        pass


def _get_cursor_pos() -> Optional[tuple[int, int]]:
    """Return current screen cursor position (x, y) in physical pixels on Windows."""
    if platform.system() != "Windows":
        return None
    try:
        import ctypes
        from ctypes import wintypes

        pt = wintypes.POINT()
        if ctypes.windll.user32.GetCursorPos(ctypes.byref(pt)):
            return (int(pt.x), int(pt.y))
    except Exception:
        return None
    return None


def _draw_cursor_overlay(
    img: Image.Image,
    origin_x: int,
    origin_y: int,
    highlight_click: bool = False,
) -> Image.Image:
    """Draw a visible mouse pointer (and optional click ring) onto the captured frame."""
    pos = _get_cursor_pos()
    if pos is None:
        return img

    x = pos[0] - origin_x
    y = pos[1] - origin_y
    if not (0 <= x < img.width and 0 <= y < img.height):
        return img

    out = img.copy()
    draw = ImageDraw.Draw(out)

    # Subtle ring around cursor (red-orange on click events, yellow normally for visibility)
    ring_r = 16 if highlight_click else 10
    ring_color = (239, 68, 68) if highlight_click else (250, 204, 21)
    draw.ellipse(
        [x - ring_r, y - ring_r, x + ring_r, y + ring_r],
        outline=ring_color,
        width=3 if highlight_click else 2,
    )

    # Classic pointer arrow polygon (white fill with black outline)
    arrow = [
        (x, y),
        (x, y + 20),
        (x + 5, y + 15),
        (x + 9, y + 23),
        (x + 12, y + 21),
        (x + 8, y + 13),
        (x + 14, y + 13),
    ]
    draw.polygon(arrow, fill=(255, 255, 255), outline=(15, 23, 42))
    return out


def _compute_image_diff(img_a: Image.Image, img_b: Image.Image) -> float:
    """Return normalized mean pixel difference [0.0, 1.0] between two small RGB images."""
    thumb_a = img_a.resize((160, 90)).convert("RGB")
    thumb_b = img_b.resize((160, 90)).convert("RGB")
    diff = ImageChops.difference(thumb_a, thumb_b)
    hist = diff.histogram()
    total_pixels = 160 * 90 * 3
    weighted_sum = sum((i % 256) * count for i, count in enumerate(hist))
    return weighted_sum / (total_pixels * 255.0)


class SessionRecorder:
    """Manages one continuous recording session (keyframes + optional FFmpeg MP4)."""

    def __init__(
        self,
        session_id: str,
        date_str: str,
        storage_base: Path,
        recording_cfg: dict,
    ) -> None:
        self.session_id = session_id
        self.date_str = date_str
        self.cfg = recording_cfg

        self.fps: float = float(recording_cfg.get("fps", 1.0))
        self.save_keyframes: bool = bool(recording_cfg.get("save_keyframes", True))
        self.record_video: bool = bool(recording_cfg.get("record_video", True))
        self.draw_cursor: bool = bool(recording_cfg.get("draw_cursor", True))
        self.diff_threshold: float = float(recording_cfg.get("keyframe_diff_threshold", 0.025))
        self.max_width: int = int(recording_cfg.get("max_keyframe_width", 1600))
        self.video_crf: int = int(recording_cfg.get("video_crf", 32))

        self.keyframe_dir = storage_base / "keyframes" / date_str / session_id
        self.recording_dir = storage_base / "recordings" / date_str
        self.keyframe_dir.mkdir(parents=True, exist_ok=True)
        self.recording_dir.mkdir(parents=True, exist_ok=True)

        self.video_path: Optional[Path] = (
            self.recording_dir / f"{session_id}.mp4" if self.record_video else None
        )
        self.keyframe_paths: list[str] = []
        self.window_titles: list[str] = []

        self._sct = mss.mss() if mss is not None else None
        self._last_keyframe: Optional[Image.Image] = None
        self._last_title: str = ""
        self._frame_index: int = 0
        self._ffmpeg_proc: Optional[subprocess.Popen] = None
        self._video_size: Optional[tuple[int, int]] = None

    def _start_ffmpeg(self, width: int, height: int) -> None:
        if not self.record_video or self.video_path is None:
            return
        if shutil.which("ffmpeg") is None:
            logger.warning("ffmpeg not found in PATH; skipping MP4 encoding.")
            self.record_video = False
            self.video_path = None
            return

        # H.264 requires even dimensions
        even_w = width - (width % 2)
        even_h = height - (height % 2)
        self._video_size = (even_w, even_h)

        cmd = [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-f",
            "rawvideo",
            "-vcodec",
            "rawvideo",
            "-pix_fmt",
            "rgb24",
            "-s",
            f"{even_w}x{even_h}",
            "-r",
            str(self.fps),
            "-i",
            "-",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            str(self.video_crf),
            "-pix_fmt",
            "yuv420p",
            str(self.video_path),
        ]
        self._ffmpeg_proc = subprocess.Popen(
            cmd,
            stdin=subprocess.PIPE,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
        )

    def _grab_screen(
        self,
        bbox: Optional[tuple[int, int, int, int]],
    ) -> tuple[Image.Image, int, int]:
        if self._sct is not None:
            monitor = self._sct.monitors[1]
            if bbox is not None:
                left, top, width, height = bbox
                region = {
                    "left": max(monitor["left"], left),
                    "top": max(monitor["top"], top),
                    "width": min(width, monitor["width"]),
                    "height": min(height, monitor["height"]),
                }
                if region["width"] > 200 and region["height"] > 200:
                    raw = self._sct.grab(region)
                    return Image.frombytes("RGB", raw.size, raw.bgra, "raw", "BGRX"), region["left"], region["top"]

            raw = self._sct.grab(monitor)
            return Image.frombytes("RGB", raw.size, raw.bgra, "raw", "BGRX"), monitor["left"], monitor["top"]

        # Fallback: Pillow ImageGrab (works natively on Windows & macOS)
        if bbox is not None:
            left, top, width, height = bbox
            if width > 200 and height > 200:
                img = ImageGrab.grab(bbox=(left, top, left + width, top + height)).convert("RGB")
                return img, left, top
        return ImageGrab.grab().convert("RGB"), 0, 0

    def capture_step(
        self,
        title: str,
        bbox: Optional[tuple[int, int, int, int]] = None,
        frame: Optional[Image.Image] = None,
        force_keyframe: bool = False,
        tag: str = "",
    ) -> Optional[str]:
        """Capture one frame; return saved keyframe path if saved, else None."""
        if frame is not None:
            img = frame.convert("RGB")
        else:
            try:
                img, origin_x, origin_y = self._grab_screen(bbox)
                if self.draw_cursor:
                    img = _draw_cursor_overlay(
                        img,
                        origin_x=origin_x,
                        origin_y=origin_y,
                        highlight_click=(tag == "click"),
                    )
            except OSError as exc:
                logger.warning("Screen grab skipped (e.g. locked screen / headless): %s", exc)
                return None
        self._frame_index += 1

        if title and (not self.window_titles or self.window_titles[-1] != title):
            self.window_titles.append(title)

        # Write to FFmpeg video pipe
        if self.record_video:
            if self._ffmpeg_proc is None:
                self._start_ffmpeg(img.width, img.height)
            if self._ffmpeg_proc is not None and self._ffmpeg_proc.stdin and self._video_size:
                video_frame = img if img.size == self._video_size else img.resize(self._video_size)
                try:
                    self._ffmpeg_proc.stdin.write(video_frame.tobytes())
                except BrokenPipeError:
                    logger.warning("FFmpeg pipe closed unexpectedly.")
                    self._ffmpeg_proc = None

        # Decide whether to save keyframe PNG
        saved_path: Optional[str] = None
        if self.save_keyframes:
            title_changed = bool(title and title != self._last_title)
            should_save = force_keyframe or self._last_keyframe is None or title_changed
            if not should_save and self._last_keyframe is not None:
                diff = _compute_image_diff(self._last_keyframe, img)
                if diff >= self.diff_threshold:
                    should_save = True

            if should_save:
                out_img = img
                if out_img.width > self.max_width:
                    ratio = self.max_width / float(out_img.width)
                    out_img = out_img.resize(
                        (self.max_width, int(out_img.height * ratio)),
                        Image.Resampling.LANCZOS,
                    )
                ts = datetime.now().strftime("%H%M%S")
                suffix = f"_{tag}" if tag else ""
                kf_path = self.keyframe_dir / f"{ts}_{len(self.keyframe_paths) + 1:04d}{suffix}.png"
                out_img.save(kf_path, format="PNG", optimize=True)
                saved_path = str(kf_path)
                self.keyframe_paths.append(saved_path)
                self._last_keyframe = img
                self._last_title = title

        return saved_path

    def close(self) -> None:
        if self._ffmpeg_proc is not None:
            try:
                if self._ffmpeg_proc.stdin:
                    self._ffmpeg_proc.stdin.close()
                self._ffmpeg_proc.wait(timeout=10)
            except Exception:
                self._ffmpeg_proc.kill()
            finally:
                self._ffmpeg_proc = None
        if self._sct is not None:
            try:
                self._sct.close()
            except Exception:
                pass
        time.sleep(0.05)
