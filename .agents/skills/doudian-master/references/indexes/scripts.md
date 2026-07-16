# Scripts Index

Prefer `src/features/*` for maintained flows; use `scripts/*` for probes, legacy one-offs, or mobile utilities. For CLI features and package commands, read `references/indexes/features-and-commands.md`.

## Probe And Legacy Scripts

- `scripts/xf-draft-bulk.ts`: semi-automatic 晓风 batch-to-draft flow; auto filters/selects, holds for manual upload actions.
- `scripts/xf-probe-draft.ts`: dump 晓风/1688 frames, screenshots, HTML, clickable text.
- `scripts/xf-probe-move-list.ts`: inspect move list and extract draft product IDs/API hints.
- `scripts/set-direct-discount.ts`: legacy direct script for direct discount.
- `scripts/set-coupon-goods.ts`: legacy direct script for coupon add-product.
- `scripts/mobile-crawl.mjs`: Appium crawl in Douyin app.
- `scripts/probe-douyin-sales.mjs`: Appium probe for Douyin sales/search.
- `scripts/probe-shop-nav.mjs`: Appium shop navigation probe.
- `scripts/scrapling-mcp.ps1`: stdio launcher used by `.cursor/mcp.json` for Scrapling MCP.
- `scripts/scrapling-probe.ps1`: npm launcher for Scrapling probe; prefers `.data/scrapling-venv`.
- `scripts/scrapling_probe.py`: optional Python/Scrapling sidecar probe for public web pages; use before considering a new crawler feature.
- `scripts/mobile-dev.mjs`: start mobile/Appium development helper.
- `scripts/run-appium-with-log.mjs`: run Appium with logs.
- `scripts/run-with-android-sdk.mjs`: locate Android SDK and run a command with SDK env.

## Choosing A Tool

- Use a maintained feature when the action is already registered.
- Use a probe script when selectors, iframe topology, or login state are uncertain.
- Use `scripts/scrapling_probe.py` only for public web pages or competitor-page experiments; keep 抖店/晓风/plugin flows on Playwright/Edge/Appium.
- Use legacy direct scripts only when the feature path is broken or you need the exact older flow.
- For new workflows, write a small probe first, dump DOM/artifacts, then harden into `src/features`.
