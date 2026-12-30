#!/usr/bin/env bash
# doudian_master 四步双向同步脚本（macOS / Linux）：
#   1. git pull --rebase --autostash
#   2. 从 Google 云盘（doudian_master_assets）校验软链接并增量拉取 data_backup/ 到本地 data/
#   3. 自动 git commit（如有改动）并 git push
#   4. 将本地 data/ 核心数据增量上传回 Google 云盘 data_backup/
#
# 用法：
#   bash .agents/skills/workspace-sync/scripts/sync.sh
#   bash .agents/skills/workspace-sync/scripts/sync.sh --dry-run
#   bash .agents/skills/workspace-sync/scripts/sync.sh --message "chore(sync): mac sync" --drive-root "/path/to/doudian_master_assets"

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../../../.." && pwd)"
cd "$REPO_ROOT"

DRIVE_ROOT=""
COMMIT_MSG=""
DRY_RUN=false
SKIP_DRIVE=false

while [[ $# -gt 0 ]]; do
  case "$1" in
    --drive-root) DRIVE_ROOT="$2"; shift 2 ;;
    --message|-m) COMMIT_MSG="$2"; shift 2 ;;
    --dry-run)    DRY_RUN=true; shift ;;
    --skip-drive) SKIP_DRIVE=true; shift ;;
    *) echo "未知参数: $1" >&2; exit 1 ;;
  esac
done

resolve_drive_root() {
  if [[ -n "$DRIVE_ROOT" ]]; then
    [[ -d "$DRIVE_ROOT" ]] && echo "$DRIVE_ROOT" && return 0
    return 1
  fi
  for candidate in \
    "$HOME"/Library/CloudStorage/GoogleDrive-*/"My Drive"/doudian_master_assets \
    "$HOME"/Library/CloudStorage/GoogleDrive-*/"我的云端硬盘"/doudian_master_assets \
    "$HOME"/"Google Drive"/doudian_master_assets; do
    if [[ -d "$candidate" ]]; then
      echo "$candidate"
      return 0
    fi
  done
  return 1
}

RSYNC_EXCLUDES=(
  "--exclude=pricing/"
  "--exclude=competitor/"
  "--exclude=competitor_shops/"
  "--exclude=review_compare/"
  "--exclude=assets/"
  "--exclude=recordings/"
  "--exclude=keyframes/"
  "--exclude=browser_profile/"
  "--exclude=browser_profiles/"
  "--exclude=chrome_profile/"
  "--exclude=*.tmp"
  "--exclude=*.lock"
  "--exclude=~$*"
  "--exclude=.DS_Store"
  "--exclude=Thumbs.db"
  "--exclude=Desktop.ini"
  "--exclude=*_raw_collected.json"
)

BRANCH="$(git rev-parse --abbrev-ref HEAD)"
echo "RepoRoot : $REPO_ROOT"
echo "Branch   : $BRANCH"
echo "Mode     : $( [[ "$DRY_RUN" == "true" ]] && echo 'DRY-RUN (仅预演)' || echo 'LIVE (实际执行)' )"

echo ""
echo "========================================"
echo " Step 1/4: Git Pull (origin/$BRANCH)"
echo "========================================"
if [[ "$DRY_RUN" == "true" ]]; then
  git fetch origin "$BRANCH"
  BEHIND="$(git rev-list --count "HEAD..origin/$BRANCH" 2>/dev/null || echo 0)"
  echo "[DRY-RUN] 远端领先提交数: $BEHIND（实际执行将运行 git pull --rebase --autostash origin $BRANCH）"
else
  git pull --rebase --autostash origin "$BRANCH"
  echo "[OK] git pull 完成"
fi

echo ""
echo "========================================"
echo " Step 2/4: 拉取 Google 云盘内容到本地"
echo "========================================"
RESOLVED_DRIVE=""
if [[ "$SKIP_DRIVE" == "true" ]]; then
  echo "[SKIP] 已指定 --skip-drive，跳过 Google 云盘拉取"
else
  if ! RESOLVED_DRIVE="$(resolve_drive_root)"; then
    echo "[WARN] DRIVE_NOT_MOUNTED: 未找到 Google Drive 本地挂载目录 doudian_master_assets。" >&2
    echo "       请先启动 Google Drive for Desktop，或通过 --drive-root 指定路径，或使用 gdrive CLI 降级同步。" >&2
    exit 3
  fi
  echo "DriveRoot: $RESOLVED_DRIVE"

  NEED_LINKS=false
  for rel in \
    "data/reports/pricing" \
    "data/reports/competitor" \
    "data/reports/competitor_shops" \
    "data/review_compare" \
    "data/assets"; do
    if [[ -L "$REPO_ROOT/$rel" ]]; then
      echo "  [LINK OK] $rel"
    elif [[ ! -e "$REPO_ROOT/$rel" ]]; then
      echo "  [MISSING] 缺少软链接: $rel"
      NEED_LINKS=true
    else
      echo "  [WARN] $rel 是普通目录而非软链接（如需迁移请运行 ./scripts/setup-links.sh --migrate）"
    fi
  done

  if [[ "$NEED_LINKS" == "true" ]]; then
    if [[ "$DRY_RUN" == "true" ]]; then
      echo "  [DRY-RUN] 将调用 scripts/setup-links.sh 补建缺失软链接"
    else
      bash "$REPO_ROOT/scripts/setup-links.sh" "$RESOLVED_DRIVE"
    fi
  fi

  BACKUP_DIR="$RESOLVED_DRIVE/data_backup"
  if [[ -d "$BACKUP_DIR" ]]; then
    echo "正在从云盘 data_backup 增量拉取较新文件到 data/ ..."
    RSYNC_FLAGS=(-au --no-links --itemize-changes)
    [[ "$DRY_RUN" == "true" ]] && RSYNC_FLAGS+=(-n)
    rsync "${RSYNC_FLAGS[@]}" "${RSYNC_EXCLUDES[@]}" "$BACKUP_DIR/" "$REPO_ROOT/data/"
  else
    echo "[SKIP] 云盘尚无 data_backup 目录: $BACKUP_DIR"
  fi
fi

echo ""
echo "========================================"
echo " Step 3/4: Git Commit & Push (origin/$BRANCH)"
echo "========================================"
DIRTY="$(git status --porcelain)"
if [[ -n "$DIRTY" ]]; then
  if [[ -z "$COMMIT_MSG" ]]; then
    COMMIT_MSG="chore(sync): workspace sync $(date '+%Y-%m-%d %H:%M')"
  fi
  if [[ "$DRY_RUN" == "true" ]]; then
    echo "[DRY-RUN] 检测到待提交变更，将执行 commit ('$COMMIT_MSG') 并 push:"
    echo "$DIRTY" | head -n 15
  else
    git add -A
    git commit -m "$COMMIT_MSG"
    echo "[OK] 已提交变更: $COMMIT_MSG"
  fi
else
  echo "[OK] 工作区无未提交变更"
fi

AHEAD="$(git rev-list --count "origin/$BRANCH..HEAD" 2>/dev/null || echo 0)"
if [[ "$DRY_RUN" == "true" ]]; then
  echo "[DRY-RUN] 本地领先远端提交数: $AHEAD（实际执行将运行 git push origin $BRANCH）"
elif [[ "$AHEAD" -gt 0 ]]; then
  git push origin "$BRANCH"
  echo "[OK] 已推送 $AHEAD 个提交至 origin/$BRANCH"
else
  echo "[OK] 本地与 origin/$BRANCH 已同步，无需推送"
fi

echo ""
echo "========================================"
echo " Step 4/4: 上传本地最新内容到 Google 云盘"
echo "========================================"
if [[ "$SKIP_DRIVE" == "true" ]]; then
  echo "[SKIP] 已指定 --skip-drive，跳过 Google 云盘上传"
else
  BACKUP_DIR="$RESOLVED_DRIVE/data_backup"
  [[ "$DRY_RUN" != "true" ]] && mkdir -p "$BACKUP_DIR"
  echo "正在将本地 data/ 增量上传至云盘 data_backup/ ..."
  RSYNC_FLAGS=(-au --no-links --itemize-changes)
  [[ "$DRY_RUN" == "true" ]] && RSYNC_FLAGS+=(-n)
  rsync "${RSYNC_FLAGS[@]}" "${RSYNC_EXCLUDES[@]}" "$REPO_ROOT/data/" "$BACKUP_DIR/"
  echo "[OK] 5 个大资产目录已通过软链接实时写入 Google Drive，桌面端会自动完成云端同步。"
fi

echo ""
echo "全部 4 步同步完成！"
