# Project Map

## Core Shape

- CLI entry: `src/cli.ts`
- Feature registry: `src/features/index.ts`
- Feature contract: `src/features/types.ts`
- Browser/config/logging utilities: `src/utils/*`
- Optional local control UI: `src/server/main.ts` + `web/`
- Runtime data and artifacts: `.data/`

Run features with:

```powershell
rtk npm run dev -- --feature=<id>
```

List features with:

```powershell
rtk npm run dev -- --list
```

## Registered Features

- `chain-smoke`: public smoke test.
- `login`: 抖店 login flow, optionally password based.
- `dashboard`: open 抖店 workbench.
- `session-verify`: verify `storage-state` reaches workbench.
- `feige-workspace`: 飞鸽工作台.
- `xf-ali-find-low-goods`: 晓风低价好物筛选; uses Edge persistent engine.
- `set-direct-discount`: add product to common direct-discount promotion.
- `set-coupon-goods`: add product to 8折 coupon template.
- `edit-draft-goods`: edit/publish draft goods.

## Login And Profiles

- `STORAGE_STATE_PATH` defaults to `.data/storage-state.json`.
- `rtk npm run dev -- --save-session`: manual Chromium login, press Enter to save.
- `PLAYWRIGHT_HEADED=1 rtk npm run dev -- --save-session=watch`: auto-save after login detection.
- `EDGE_USER_DATA_DIR=.data/edge-profile rtk npm run dev -- --save-session=edge`: export login from an Edge persistent profile.
- `EDGE_USER_DATA_DIR=system` uses the real local Edge profile and requires `msedge.exe` to be fully closed.

Important split:

- 抖店 `fxg.jinritemai.com` can usually run from Chromium + storageState.
- 晓风/1688/plugin flows need real Edge profile state; storageState alone often shows "无法获取店铺信息", "插件尚未安装", or empty lists.

## Adding Or Changing Features

1. Add or edit `src/features/<id>/index.ts`.
2. Export a `FeatureModule` with `id`, `displayName`, and `run`.
3. Register it in `src/features/index.ts`.
4. Keep user-facing feature docs in `src/features/<id>/README.md` and test notes in `tests/mcp/features/<id>.md`.
5. Run `rtk npm run build`; for contracts run `rtk npm run test`.

## State Files

- `.data/edit-draft-state.json`: batch draft-edit state: `done`, `retries`, `failed`.
- `.data/feature-job-history.json`: older UI job history.
- `.data/ui-job-artifacts/*`: traces/videos/screenshots for UI-driven jobs.
- `.data/storage-state.json`: login cookies; secret.
