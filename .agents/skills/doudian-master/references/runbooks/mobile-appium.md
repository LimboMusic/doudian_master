# Runbook: Mobile Appium

## Scripts

- `scripts/mobile-crawl.mjs`: crawl Douyin app search/content.
- `scripts/probe-douyin-sales.mjs`: probe Douyin sales/search.
- `scripts/probe-shop-nav.mjs`: inspect shop navigation.
- `scripts/mobile-dev.mjs`: start mobile helper.
- `scripts/run-appium-with-log.mjs`: Appium with logs.
- `scripts/run-with-android-sdk.mjs`: discover Android SDK env and run a command.

## Env

- `MOBILE_APPIUM_HOST`, default `127.0.0.1`.
- `MOBILE_APPIUM_PORT`, default `4723`.
- `MOBILE_UDID`, optional but recommended.
- `MOBILE_DOUYIN_APP_PACKAGE`, default `com.ss.android.ugc.aweme`.
- `MOBILE_ANDROID_SDK`, `ANDROID_SDK_ROOT`, `ANDROID_HOME` for SDK discovery.

## Basic Pattern

Start Appium or use the helper, confirm a device is attached, then run a probe with a narrow keyword:

```powershell
$env:MOBILE_UDID='<device_udid>'
rtk node scripts/probe-shop-nav.mjs 玩偶
```

Prefer probes before hardening UI selectors because mobile UI state varies heavily by account, app version, and device.
