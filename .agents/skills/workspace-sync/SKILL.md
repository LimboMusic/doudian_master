---
name: workspace-sync
description: >-
  跨机双向同步工作区（GitHub + Google Drive）。调用后严格按四步顺序执行：
  1) git pull --rebase --autostash 拉取远端代码与数据；
  2) 从 Google 云盘（优先本地挂载盘 doudian_master_assets，自动校验 5 个大资产联接/软链接并增量拉取 data_backup/；未挂载时提示或降级 gdrive CLI）拉取更新到本地；
  3) 若有本地或拉取后的变更则自动 git commit 并 git push 推送至 GitHub；
  4) 将本地最新 data/ 核心数据增量上传回 Google 云盘 data_backup/。
  当用户说「同步一下」「同步代码和云盘」「拉取并推送」「sync」「双向同步」「同步到 Google 云盘」「一键同步」时触发。
---

# Workspace Sync（GitHub + Google 云盘四步双向同步）

本 Skill 用于在 Windows 台式机与 macOS 笔记本之间安全、幂等地同步 `doudian_master` 工作区，覆盖 **Git 托管文件**（代码、Skills、配置、Obsidian 经营日志、轻量业务数据）与 **Google 云盘文件**（5 个大资产软链接目录 + `data_backup/` 核心数据备份）。

## 严格执行顺序

1. **Step 1 · `git pull`**：执行 `git pull --rebase --autostash` 拉取 GitHub 远端最新变更（遇 rebase 冲突立即中止并汇报冲突文件，绝不强行覆盖）。
2. **Step 2 · 拉取 Google 云盘到本地**：
   - 校验 5 个大资产目录联接/软链接（`data/reports/pricing`、`data/reports/competitor`、`data/reports/competitor_shops`、`data/review_compare`、`data/assets`），缺失时自动调用 `scripts/setup-links.ps1` / `scripts/setup-links.sh` 补建；
   - 从 `<DriveRoot>/data_backup/` **增量拉取**（仅复制云盘较新或本地缺失的文件，绝不覆盖本地较新文件、绝不删除本地文件）到本地 `data/`，自动排除软链接与机器私有目录（`recordings`、`keyframes`、`browser_profile*`、`chrome_profile`）。
3. **Step 3 · `git push`**：检查 `git status`，若有变更则自动 `git add -A` 并 `git commit -m "chore(sync): workspace sync YYYY-MM-DD HH:mm"`，随后 `git push` 推送至当前分支远端。
4. **Step 4 · 上传本地到 Google 云盘**：
   - 确认 5 个大资产目录联接健康（文件已实时位于 Google Drive 同步目录内）；
   - 将本地 `data/` 核心数据**增量上传**到 `<DriveRoot>/data_backup/`（仅覆盖较旧文件、跳过软链接/目录联接与机器私有/临时文件）。

## 快速执行（推荐）

直接运行跨平台同步脚本（支持 `-DryRun` / `--dry-run` 预演）：

### Windows (PowerShell 5.1+)

```powershell
# 标准四步同步
powershell -ExecutionPolicy Bypass -File .agents\skills\workspace-sync\scripts\sync.ps1

# 仅预演（不实际写入、不 commit/push）
powershell -ExecutionPolicy Bypass -File .agents\skills\workspace-sync\scripts\sync.ps1 -DryRun

# 指定自定义 commit 信息或手动指定云盘根目录
powershell -ExecutionPolicy Bypass -File .agents\skills\workspace-sync\scripts\sync.ps1 -CommitMessage "chore(sync): 晚间收工同步" -DriveRoot "G:\我的云端硬盘\doudian_master_assets"
```

### macOS / Linux (Bash)

```bash
# 标准四步同步
bash .agents/skills/workspace-sync/scripts/sync.sh

# 仅预演
bash .agents/skills/workspace-sync/scripts/sync.sh --dry-run

# 指定 commit 信息或云盘路径
bash .agents/skills/workspace-sync/scripts/sync.sh --message "chore(sync): mac sync" --drive-root "$HOME/Library/CloudStorage/GoogleDrive-<email>/My Drive/doudian_master_assets"
```

## 无本地 Google Drive 挂载盘时的降级流程（`gdrive` CLI）

若脚本报 `DRIVE_NOT_MOUNTED`（例如当前机器未安装或未启动 Google Drive for Desktop）：

1. 先提醒用户检查 Google Drive for Desktop 是否正在运行及挂载盘符是否存在；
2. 若用户确认无桌面端、希望通过 API 同步，先阅读 `gdrive` skill，再按以下最小步骤降级执行：
   - 定位云端目录 ID：`gdrive readonly search --name-exact "doudian_master_assets" --json`
   - 在其中查找 `data_backup` 子目录 ID，先用 `gdrive readonly ls <DATA_BACKUP_ID> --json` 对比修改时间；
   - **拉取**：对云端较新文件执行 `gdrive readonly download <FILE_ID> --out <LOCAL_PATH>`；
   - **Git**：执行 `git add -A`、`git commit`、`git push`；
   - **上传**：对本地较新文件执行 `gdrive mutate update <FILE_ID> <LOCAL_PATH>`（已有文件）或 `gdrive mutate upload <LOCAL_PATH> --parent <PARENT_ID>`（新增文件）。
   - 注意：若遇到 `403 rateLimitExceeded`，暂停并提醒用户稍后重试或改用 Google Drive 桌面端挂载盘。

## 安全红线

- **绝不强制推送**：严禁 `git push --force`；遇到 `git pull --rebase` 冲突时立刻停止并列出冲突文件交由用户决策。
- **绝不同步机器私有文件**：严禁把 `data/monitor/recordings/`、`data/monitor/keyframes/`、`data/browser_profile*`、`data/chrome_profile/`、`.env`、`session.json`、`*_raw_collected.json` 或 Excel 锁文件（`~$*`）推入 Git 或云盘。
- **绝不递归拷贝联接目录**：Windows 使用 `robocopy /XJ`、macOS 使用 `rsync --no-links` 并显式排除 5 个大资产目录，防止把 `assets/` 等大目录重复复制进 `data_backup/`。
- **Office 文件占用提醒**：若 Excel（如 `销售日报.xlsx`、`抱抱玩具屋_动销记录表.xlsx`）正在打开被占用，提示用户先保存关闭后再重试。

## 汇报格式

执行完成后，向用户输出简洁的四步状态汇总：
1. **Step 1 (`git pull`)**：当前分支、拉取结果（已是最新 / 合并了 N 个提交）。
2. **Step 2 (云盘 → 本地)**：使用的通道（本地挂载盘路径 / `gdrive` CLI）、5 个大资产联接状态、从 `data_backup/` 拉取更新的文件数。
3. **Step 3 (`git push`)**：提交哈希与 commit 信息（或“无新改动无需提交”）、推送结果。
4. **Step 4 (本地 → 云盘)**：上传至 `data_backup/` 的更新文件数与跳过情况。
