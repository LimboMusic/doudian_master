#!/usr/bin/env bash
# 在 macOS (MacBook) 上将 doudian_master 的静态大资产目录软链接到 Google Drive 本地同步目录。
# 用法：
#   ./scripts/setup-links.sh
#   ./scripts/setup-links.sh "/Users/xxx/Library/CloudStorage/GoogleDrive-xxx@gmail.com/My Drive/doudian_master_assets"
#   ./scripts/setup-links.sh --migrate

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DRIVE_ROOT=""
MIGRATE=false

for arg in "$@"; do
  if [[ "$arg" == "--migrate" ]]; then
    MIGRATE=true
  elif [[ -z "$DRIVE_ROOT" ]]; then
    DRIVE_ROOT="$arg"
  fi
done

# 自动探测 macOS Google Drive for Desktop 路径
if [[ -z "$DRIVE_ROOT" ]]; then
  for candidate in \
    "$HOME"/Library/CloudStorage/GoogleDrive-*/"My Drive"/doudian_master_assets \
    "$HOME"/Library/CloudStorage/GoogleDrive-*/"我的云端硬盘"/doudian_master_assets \
    "$HOME"/"Google Drive"/doudian_master_assets; do
    if [[ -d "$candidate" ]]; then
      DRIVE_ROOT="$candidate"
      break
    fi
  done
fi

if [[ -z "$DRIVE_ROOT" || ! -d "$DRIVE_ROOT" ]]; then
  echo "未找到 Google Drive 本地同步目录 doudian_master_assets。" >&2
  echo "请先在 MacBook 上安装并登录 Google Drive for Desktop，或手动传入路径：" >&2
  echo "  ./scripts/setup-links.sh \"\$HOME/Library/CloudStorage/GoogleDrive-<你的邮箱>/My Drive/doudian_master_assets\"" >&2
  exit 1
fi

MAPPINGS=(
  "data/reports/pricing:reports/pricing"
  "data/reports/competitor:reports/competitor"
  "data/reports/competitor_shops:reports/competitor_shops"
  "data/review_compare:review_compare"
  "data/assets:assets"
)

echo "RepoRoot : $REPO_ROOT"
echo "DriveRoot: $DRIVE_ROOT"
echo ""

for entry in "${MAPPINGS[@]}"; do
  local_rel="${entry%%:*}"
  remote_rel="${entry##*:}"
  local_path="$REPO_ROOT/$local_rel"
  remote_path="$DRIVE_ROOT/$remote_rel"

  mkdir -p "$remote_path"
  mkdir -p "$(dirname "$local_path")"

  if [[ -L "$local_path" ]]; then
    echo "[OK] 已是软链接: $local_rel -> $(readlink "$local_path")"
    continue
  fi

  if [[ -d "$local_path" ]]; then
    if [[ -n "$(ls -A "$local_path")" ]]; then
      if [[ "$MIGRATE" != "true" ]]; then
        echo "[SKIP] 本地目录非空，跳过以防数据覆盖: $local_rel（如需自动迁入云盘请加 --migrate）"
        continue
      fi
      echo "[MIGRATE] 正在将 $local_rel 云盘缺失的文件安全增量迁入（跳过云盘已有文件）..."
      rsync -a --ignore-existing "$local_path/" "$remote_path/"
    fi
    rm -rf "$local_path"
  fi

  ln -s "$remote_path" "$local_path"
  echo "[LINKED] $local_rel -> $remote_path"
done

echo ""
echo "完成！所有静态大资产目录已软链接到 Google Drive。"
