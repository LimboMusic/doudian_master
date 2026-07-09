"""Scrapling sidecar probe for public web pages.

This script is intentionally separate from the maintained Playwright features.
Use it to test whether Scrapling can extract stable data from public pages
before hardening a workflow into src/features.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Fetch a public page with Scrapling and dump extracted content.",
    )
    parser.add_argument("url", help="Target URL to fetch.")
    parser.add_argument(
        "--mode",
        choices=("get", "fetch", "stealthy"),
        default="get",
        help="get=HTTP, fetch=Chromium, stealthy=protected pages.",
    )
    parser.add_argument(
        "--selector",
        default="body::text",
        help="Scrapling CSS selector to extract. Use ::text or ::attr(name) as needed.",
    )
    parser.add_argument(
        "--output",
        default="",
        help="Optional output path. Defaults to stdout only.",
    )
    parser.add_argument(
        "--headless",
        action=argparse.BooleanOptionalAction,
        default=True,
        help="Run browser modes headless.",
    )
    parser.add_argument(
        "--network-idle",
        action=argparse.BooleanOptionalAction,
        default=True,
        help="Wait for network idle in browser modes.",
    )
    parser.add_argument(
        "--timeout",
        type=int,
        default=60_000,
        help="Timeout in milliseconds where supported.",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=20_000,
        help="Maximum characters to print/write for extracted text.",
    )
    return parser.parse_args()


def import_scrapling() -> tuple[Any, Any, Any]:
    try:
        from scrapling.fetchers import DynamicFetcher, Fetcher, StealthyFetcher
    except ModuleNotFoundError as exc:
        raise SystemExit(
            "Scrapling is not installed. Run:\n"
            "  rtk python -m pip install -r requirements-scrapling.txt\n"
            "  rtk python -m scrapling.cli install\n"
        ) from exc

    return Fetcher, DynamicFetcher, StealthyFetcher


def fetch_page(args: argparse.Namespace) -> Any:
    Fetcher, DynamicFetcher, StealthyFetcher = import_scrapling()

    if args.mode == "get":
        return Fetcher.get(args.url, timeout=args.timeout, stealthy_headers=True)

    if args.mode == "fetch":
        return DynamicFetcher.fetch(
            args.url,
            headless=args.headless,
            network_idle=args.network_idle,
            timeout=args.timeout,
        )

    return StealthyFetcher.fetch(
        args.url,
        headless=args.headless,
        network_idle=args.network_idle,
        timeout=args.timeout,
    )


def extract(page: Any, selector: str) -> list[str]:
    matches = page.css(selector).getall()
    return [str(item).strip() for item in matches if str(item).strip()]


def main() -> int:
    args = parse_args()
    page = fetch_page(args)
    extracted = extract(page, args.selector)
    text = "\n".join(extracted)
    if args.limit > 0:
        text = text[: args.limit]

    payload = {
        "url": args.url,
        "mode": args.mode,
        "selector": args.selector,
        "count": len(extracted),
        "text": text,
    }

    rendered = json.dumps(payload, ensure_ascii=False, indent=2)
    print(rendered)

    if args.output:
        out = Path(args.output)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(rendered + "\n", encoding="utf-8")
        print(f"[scrapling-probe] wrote {out}", file=sys.stderr)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
