# Runbook: edit-draft-goods

## What It Does

`edit-draft-goods` edits draft products:

- Adds `【福利款】` prefix with platform character counting.
- Sets short title.
- Sets no brand.
- Clicks 3:4 smart crop.
- Optionally adopts discount.
- Sets `适用年龄` to `14周岁以上`.
- Keeps detail images at `EDIT_DRAFT_KEEP_IMAGES` (default 3).
- Clicks `发布商品`.

## Single Product Test

```powershell
$env:DOUDIAN_PRODUCT_ID='3827032385321566603'
$env:DOUDIAN_PRODUCT_IDS=''
$env:PLAYWRIGHT_HEADED='1'
Write-Host "DOUDIAN_PRODUCT_ID=$env:DOUDIAN_PRODUCT_ID"
rtk npm run dev -- --feature=edit-draft-goods
```

Require log:

```text
手动模式：共 1 个商品
```

If it does not appear, stop.

## Batch Mode

When neither `DOUDIAN_PRODUCT_ID` nor `DOUDIAN_PRODUCT_IDS` is set, the feature reads 晓风 move list and processes pending IDs from `.data/edit-draft-state.json`. Use only when the user explicitly asks for batch.

## 适用年龄

Correct selector strategy:

- Field root: `[attr-field-id="适用年龄"]`
- Existing selected values: `.ecom-g-select-selection-item-content`
- Clear old selections with `.ecom-g-select-selection-item-remove`
- Open `.ecom-g-select-selector`
- Click exact dropdown text `14周岁以上`
- Verify selected value includes exactly `14周岁以上`

Bad strategy: broad matching such as `14周岁`; the tree-select can keep old values such as `6周岁-8周岁`.

Expected good log:

```text
set_age_14_plus done: 14周岁以上
```

or:

```text
set_age_14_plus skipped: 已是: 14周岁以上
```

## Publish Status

Publishing may not show old success texts (`发布成功`, `审核中`, `商品已提交`). If the script logs `未检测到发布成功标志`, inspect final page text/URL before assuming failure.

If the page shows required-field errors, collect the field names from the validation panel and update `src/features/edit-draft-goods/index.ts`.

## Related Skill

For DOM/browser-operation detail, read `.agents/skills/doudian-draft-edit/SKILL.md`.
