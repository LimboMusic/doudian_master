# Login And Profiles

## Storage State

- `STORAGE_STATE_PATH` defaults to `.data/storage-state.json`.
- This is enough for most `fxg.jinritemai.com` 抖店 pages.
- If edit pages redirect to `/login/common`, refresh storage-state before retrying.

## Save Session Modes

Manual Chromium:

```powershell
rtk npm run dev -- --save-session
```

Watch mode:

```powershell
$env:PLAYWRIGHT_HEADED='1'
rtk npm run dev -- --save-session=watch
```

Edge persistent export:

```powershell
$env:EDGE_USER_DATA_DIR='.data/edge-profile'
rtk npm run dev -- --save-session=edge
```

System Edge profile:

```powershell
$env:EDGE_USER_DATA_DIR='system'
rtk npm run dev -- --save-session=edge
```

System Edge requires `msedge.exe` fully closed first.

## 晓风 / 1688 Difference

`storage-state.json` usually does not carry 晓风/1688/plugin state. If 晓风 shows `无法获取店铺信息`, `插件尚未安装`, or an empty move list, use system Edge persistent profile.

## Process Handling

Kill browser Edge only:

```powershell
rtk powershell -NoProfile -Command "Get-Process msedge -ErrorAction SilentlyContinue | Stop-Process -Force"
```

Do not kill `msedgewebview2` casually; desktop apps may own it.

## Cross-Domain Session Export Lessons

- When a task needs Compass, 服务市场, Xiaofeng, or 1688 in addition to 抖店, export from the same Edge persistent profile with `EDGE_USER_DATA_DIR=.data/edge-profile` and `rtk npm run dev -- --save-session=edge`.
- A root `session.json` is preferred by the repo config when present. It can carry cross-domain cookies that the legacy `.data/storage-state.json` does not; keep it local and gitignored.
- Xiaofeng must be entered through the Doudian workbench service market in the same context. Opening `xfdyorder.zzbtool.com` directly can produce an unbound shop even when the page itself loads.
- Reaching the Compass page and having valid cookies does not prove the rank API is usable. Record the actual `market_hot_sale` response; `st/code=11001` means rate-limited/degraded and must not be converted to a successful empty report.
