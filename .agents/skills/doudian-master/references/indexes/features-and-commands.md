# Features And Commands

## NPM Commands

- `rtk npm run dev -- --feature=<id>`: run a feature.
- `rtk npm run dev -- --list`: list registered features.
- `rtk npm run smoke`: run `chain-smoke`.
- `rtk npm run xf:low-goods`: run `xf-ali-find-low-goods`.
- `rtk npm run ui:dev`: start API + Vite UI.
- `rtk npm run build`: TypeScript compile.
- `rtk npm run test`: compile + offline MCP contract verifier.
- `rtk npm run browser:install`: install Playwright Chromium.
- `rtk npm run codegen`: Playwright codegen.

## Feature Routing

- `login`: 抖店 login flow.
- `session-verify`: verify `storage-state`.
- `dashboard`: open 抖店 workbench.
- `feige-workspace`: open 飞鸽.
- `xf-ali-find-low-goods`: 晓风 low-goods selection. Read `.agents/skills/xiaofeng-uploader/SKILL.md`.
- `edit-draft-goods`: draft goods edit/publish. Read `references/runbooks/edit-draft-goods.md`.
- `set-direct-discount`: add product to direct-discount promotion.
- `set-coupon-goods`: add product to coupon template.
- `chain-smoke`: public smoke test.
- `competitor-monitor`: 同行监控日报（只读 observe）。Prefer `--workflow=competitor-monitor-daily`. Read `.agents/skills/competitor-monitor-operations/SKILL.md`.

## Workflow CLI

```bash
rtk npm run dev -- --workflow=competitor-monitor-daily --mode=observe --fixture=normal
rtk npm run dev -- --workflow=competitor-monitor-daily --action=status --runId=<id>
rtk npm run test:competitor-monitor
```

Web: `/operations/today`, `/operations/competitor-monitor`, `/operations/runs/:runId`, `/operations/reports`.

## Common Feature Invocations

Single draft product:

```powershell
$env:DOUDIAN_PRODUCT_ID='<product_id>'
$env:DOUDIAN_PRODUCT_IDS=''
$env:PLAYWRIGHT_HEADED='1'
rtk npm run dev -- --feature=edit-draft-goods
```

Multiple explicit draft products:

```powershell
$env:DOUDIAN_PRODUCT_IDS='id1,id2,id3'
$env:PLAYWRIGHT_HEADED='1'
rtk npm run dev -- --feature=edit-draft-goods
```

Direct discount:

```powershell
$env:DOUDIAN_PRODUCT_ID='<product_id>'
rtk npm run dev -- --feature=set-direct-discount
```

Coupon add-product:

```powershell
$env:DOUDIAN_PRODUCT_ID='<product_id>'
rtk npm run dev -- --feature=set-coupon-goods
```

## Feature Env Summary

- `DOUDIAN_PRODUCT_ID`, `DOUDIAN_PRODUCT_IDS`: explicit product targeting.
- `EDIT_DRAFT_PREFIX`: default `【福利款】`.
- `EDIT_DRAFT_KEEP_IMAGES`: default `3`.
- `EDIT_DRAFT_MAX_RETRIES`: default `3`.
- `RESET_PRODUCT_ID`: clear one ID from draft-edit retry/failed state.
- `EDGE_USER_DATA_DIR`: `system`, `auto`, `.data/edge-profile`, or absolute profile path.
- `XF_*`: 晓风 low-goods/service-market options; inspect source before using.
