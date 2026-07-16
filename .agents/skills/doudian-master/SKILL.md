---
name: doudian-master
description: "Comprehensive operating skill for the doudian_master repository: route requests across 抖店/晓风/飞鸽/活动/优惠券/草稿商品编辑/mobile Appium automation, choose the right src/features CLI or scripts entrypoint, preserve login/profile safety, debug Playwright/Edge/storage-state issues, and update project automation code. Use when the user mentions doudian_master, 抖店自动化, 晓风上货, 草稿箱商品, 低价好物, 单品直降, 优惠券加商品, 登录态, Edge profile, storage-state, Appium/mobile crawl, or asks which project script/feature to run."
---

# Doudian Master

Operate `doudian_master` by routing each request to the right existing feature, script, login/profile flow, or live-operation runbook. Keep this file as the navigation hub; load only the detail file needed for the task.

## Always Do

1. Prefix shell commands with `rtk`.
2. Read the specific source file before running or editing it.
3. For live 抖店/晓风 actions, run the narrowest possible test first and report exact product IDs/status.
4. Never run default batch mode when the user asked for one item, five items, or named IDs.

## Detail Map

- **Project architecture / feature contract**: read `references/architecture/project-map.md`.
- **CLI features and package commands**: read `references/indexes/features-and-commands.md`.
- **Standalone scripts and probes**: read `references/indexes/scripts.md`.
- **Login, storage-state, Edge profile**: read `references/operations/login-and-profiles.md`.
- **Live safety, PowerShell env, accidental batch recovery**: read `references/operations/live-safety.md`.
- **草稿商品编辑 / 适用年龄 / 发布状态**: read `references/runbooks/edit-draft-goods.md`, then `.agents/skills/doudian-draft-edit/SKILL.md` if DOM-level browser steps are needed.
- **晓风/1688上货**: read `.agents/skills/xiaofeng-uploader/SKILL.md`, then `references/indexes/scripts.md`.
- **Mobile/Appium flows**: read `references/runbooks/mobile-appium.md`.

## Quick Routing

- Need to choose what to run: start with `references/indexes/features-and-commands.md`.
- Need to debug login or "跳登录页": start with `references/operations/login-and-profiles.md`.
- Need to edit/publish draft goods: start with `references/runbooks/edit-draft-goods.md`.
- Need to inspect 晓风 move list or low-goods pages: start with `.agents/skills/xiaofeng-uploader/SKILL.md`.
- Need to update code: start with `references/architecture/project-map.md`, then the relevant feature/script file.

## Validation

- Code: `rtk npm run build`; broader check: `rtk npm run test`.
- Live single-product check: echo `DOUDIAN_PRODUCT_ID`, verify logs say `手动模式：共 1 个商品`.
- Skill check after edits: `PYTHONUTF8=1 rtk python C:\Users\Administrator\.codex\skills\.system\skill-creator\scripts\quick_validate.py .agents\skills\doudian-master`.
