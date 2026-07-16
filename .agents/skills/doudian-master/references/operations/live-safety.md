# Live Safety

## Before Running Live Automation

1. Identify the exact target IDs and count.
2. Echo relevant env vars before running.
3. Confirm logs show the intended mode. For draft edit, require `手动模式：共 N 个商品` unless the user explicitly asks for batch.
4. Keep runs headed (`PLAYWRIGHT_HEADED=1`) while debugging live pages.
5. After a failed or unexpected run, inspect state/artifacts before continuing.

## PowerShell Env Pattern

Use direct statements:

```powershell
$env:DOUDIAN_PRODUCT_ID='3827032385321566603'
$env:DOUDIAN_PRODUCT_IDS=''
$env:PLAYWRIGHT_HEADED='1'
Write-Host "DOUDIAN_PRODUCT_ID=$env:DOUDIAN_PRODUCT_ID"
rtk npm run dev -- --feature=edit-draft-goods
```

Avoid nested `powershell -Command "... $env:FOO=..."` unless escaping is carefully verified; bad quoting can drop env vars and trigger batch mode.

## Edge Process Handling

- To unlock system Edge profile, kill only `msedge.exe` unless the user explicitly asks for more:

```powershell
rtk powershell -NoProfile -Command "Get-Process msedge -ErrorAction SilentlyContinue | Stop-Process -Force"
```

- `msedgewebview2` may belong to desktop apps; do not kill it casually.
- If no debugging port is open (`127.0.0.1:9222`), you cannot attach to the user's already-running Edge; close Edge and relaunch persistent profile instead.

## Recovery After Accidental Batch

1. Stop immediately.
2. Read `.data/edit-draft-state.json`.
3. Report exact `done`, `retries`, and `failed` IDs.
4. Do not rerun batch. Continue only with explicit `DOUDIAN_PRODUCT_ID(S)`.
5. If partial live edits may have been applied, tell the user which IDs need manual platform inspection.
