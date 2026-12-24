<#
.SYNOPSIS
    在 Windows 上将 doudian_master 的静态大资产目录联接（Junction）到 Google Drive 本地同步目录。

.EXAMPLE
    # 自动探测 Google Drive 路径并建立联接（不覆盖已有非空本地目录）
    .\scripts\setup-links.ps1

    # 首次迁移：把本地已有静态图移入 Google Drive 后再建联接
    .\scripts\setup-links.ps1 -DriveRoot "G:\我的云端硬盘\doudian_master_assets" -Migrate
#>
param(
    [string]$DriveRoot = "",
    [switch]$Migrate
)

$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path

# 自动探测常见 Google Drive for Desktop 挂载路径
if (-not $DriveRoot) {
    $candidates = @(
        "G:\我的云端硬盘\doudian_master_assets",
        "G:\My Drive\doudian_master_assets",
        "$env:USERPROFILE\Google Drive\doudian_master_assets",
        "$env:USERPROFILE\我的云端硬盘\doudian_master_assets"
    )
    foreach ($c in $candidates) {
        if (Test-Path $c) {
            $DriveRoot = $c
            break
        }
    }
}

if (-not $DriveRoot -or -not (Test-Path $DriveRoot)) {
    Write-Error @"
未找到 Google Drive 本地同步目录 doudian_master_assets。
请先安装并登录 Google Drive for Desktop，确认云盘已同步，然后显式传入路径：
  .\scripts\setup-links.ps1 -DriveRoot "G:\我的云端硬盘\doudian_master_assets"
（如果是首次把本机现有图片迁入云盘，请加上 -Migrate 参数）
"@
    exit 1
}

$mappings = @(
    @{ Local = "data\reports\pricing";          Remote = "reports\pricing" },
    @{ Local = "data\reports\competitor";       Remote = "reports\competitor" },
    @{ Local = "data\reports\competitor_shops"; Remote = "reports\competitor_shops" },
    @{ Local = "data\review_compare";           Remote = "review_compare" },
    @{ Local = "data\assets";                   Remote = "assets" }
)

Write-Host "RepoRoot : $RepoRoot" -ForegroundColor Cyan
Write-Host "DriveRoot: $DriveRoot" -ForegroundColor Cyan
Write-Host ""

foreach ($m in $mappings) {
    $localPath  = Join-Path $RepoRoot $m.Local
    $remotePath = Join-Path $DriveRoot $m.Remote

    if (-not (Test-Path $remotePath)) {
        New-Item -ItemType Directory -Path $remotePath -Force | Out-Null
    }

    $parentDir = Split-Path $localPath -Parent
    if (-not (Test-Path $parentDir)) {
        New-Item -ItemType Directory -Path $parentDir -Force | Out-Null
    }

    if (Test-Path $localPath) {
        $item = Get-Item $localPath -Force
        if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
            Write-Host "[OK] 已是目录联接: $($m.Local) -> $remotePath" -ForegroundColor Green
            continue
        }

        $hasFiles = (Get-ChildItem $localPath -Force | Measure-Object).Count -gt 0
        if ($hasFiles) {
            if (-not $Migrate) {
                Write-Host "[SKIP] 本地目录非空，跳过以防数据覆盖: $($m.Local)（如需自动迁入云盘请加 -Migrate）" -ForegroundColor Yellow
                continue
            }
            Write-Host "[MIGRATE] 正在将 $($m.Local) 内容同步至云盘..." -ForegroundColor Cyan
            robocopy $localPath $remotePath /E /COPY:DAT /R:2 /W:1 /NFL /NDL /NJH /NJS | Out-Null
            if ($LASTEXITCODE -ge 8) {
                Write-Error "robocopy 迁移失败（exit code $LASTEXITCODE）: $($m.Local)"
                exit 1
            }
        }
        Remove-Item $localPath -Recurse -Force
    }

    cmd /c mklink /J "`"$localPath`"" "`"$remotePath`"" | Out-Null
    if ($LASTEXITCODE -ne 0) {
        Write-Error "创建目录联接失败: $localPath -> $remotePath"
        exit 1
    }
    Write-Host "[LINKED] $($m.Local) -> $remotePath" -ForegroundColor Green
}

Write-Host ""
Write-Host "完成！所有静态大资产目录已联接到 Google Drive。" -ForegroundColor Green
