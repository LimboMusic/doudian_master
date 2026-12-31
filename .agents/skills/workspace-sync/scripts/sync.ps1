<#
.SYNOPSIS
    doudian_master 四步双向同步脚本（Windows PowerShell 5.1+）：
    1. git pull --rebase --autostash
    2. 从 Google 云盘（doudian_master_assets）校验软链接并增量拉取 data_backup/ 到本地 data/
    3. 自动 git commit（如有改动）并 git push
    4. 将本地 data/ 核心数据增量上传回 Google 云盘 data_backup/

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .agents\skills\workspace-sync\scripts\sync.ps1
    powershell -ExecutionPolicy Bypass -File .agents\skills\workspace-sync\scripts\sync.ps1 -DryRun
    powershell -ExecutionPolicy Bypass -File .agents\skills\workspace-sync\scripts\sync.ps1 -CommitMessage "chore(sync): 晚间同步"
#>
param(
    [string]$DriveRoot = "",
    [string]$CommitMessage = "",
    [switch]$DryRun,
    [switch]$SkipDrive
)

$ErrorActionPreference = "Stop"

# 定位仓库根目录（scripts -> workspace-sync -> skills -> .agents -> RepoRoot）
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..\..\..")).Path
Set-Location $RepoRoot

function Write-Step([string]$Title) {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host " $Title" -ForegroundColor Cyan
    Write-Host "========================================" -ForegroundColor Cyan
}

function Resolve-DriveRoot([string]$ExplicitRoot) {
    if ($ExplicitRoot) {
        if (Test-Path $ExplicitRoot) { return $ExplicitRoot }
        return ""
    }
    $candidates = @(
        "G:\我的云端硬盘\doudian_master_assets",
        "G:\My Drive\doudian_master_assets",
        "$env:USERPROFILE\Google Drive\doudian_master_assets",
        "$env:USERPROFILE\我的云端硬盘\doudian_master_assets"
    )
    foreach ($c in $candidates) {
        if (Test-Path $c) { return $c }
    }
    return ""
}

function Invoke-RobocopySync {
    param(
        [string]$Source,
        [string]$Dest,
        [string[]]$ExcludeDirs,
        [string[]]$ExcludeFiles,
        [switch]$IsDryRun
    )
    if (-not (Test-Path $Source)) {
        Write-Host "[SKIP] 源目录不存在: $Source" -ForegroundColor Yellow
        return 0
    }
    if (-not $IsDryRun -and -not (Test-Path $Dest)) {
        New-Item -ItemType Directory -Path $Dest -Force | Out-Null
    }

    # /E: 包含子目录  /XO: 跳过较旧文件（仅增量复制更新或缺失文件）  /XJ: 排除目录联接防止循环拷贝
    $rcArgs = @($Source, $Dest, "/E", "/XO", "/XJ", "/R:2", "/W:1", "/NP", "/NDL", "/NJH")
    if ($ExcludeDirs.Count -gt 0) {
        $rcArgs += "/XD"
        $rcArgs += $ExcludeDirs
    }
    if ($ExcludeFiles.Count -gt 0) {
        $rcArgs += "/XF"
        $rcArgs += $ExcludeFiles
    }
    if ($IsDryRun) {
        $rcArgs += "/L"
    }

    $output = & robocopy @rcArgs
    $code = $LASTEXITCODE
    if ($code -ge 8) {
        Write-Host ($output -join "`n") -ForegroundColor Red
        throw "robocopy 同步失败（exit code $code）: $Source -> $Dest"
    }

    # 打印简要统计行
    $summaryLines = $output | Where-Object { $_ -match "^\s*(Files|Bytes|目录|文件|字节)\s*:" -or $_ -match "New File|Newer|新文件|较新" }
    if ($summaryLines) {
        $summaryLines | Select-Object -First 20 | ForEach-Object { Write-Host "  $_" }
    } else {
        Write-Host "  [OK] 无需要更新的文件" -ForegroundColor Green
    }
    return $code
}

$branch = (git rev-parse --abbrev-ref HEAD).Trim()
if ($LASTEXITCODE -ne 0 -or -not $branch) {
    Write-Error "当前目录不是有效的 Git 仓库: $RepoRoot"
    exit 1
}

Write-Host "RepoRoot : $RepoRoot" -ForegroundColor DarkCyan
Write-Host "Branch   : $branch" -ForegroundColor DarkCyan
Write-Host "Mode     : $(if ($DryRun) { 'DRY-RUN (仅预演)' } else { 'LIVE (实际执行)' })" -ForegroundColor DarkCyan

# ==============================================================================
# Step 1: git pull --rebase --autostash
# ==============================================================================
Write-Step "Step 1/4: Git Pull (origin/$branch)"
if ($DryRun) {
    git fetch origin $branch
    $behind = (git rev-list --count "HEAD..origin/$branch" 2>$null)
    Write-Host "[DRY-RUN] 远端领先提交数: $behind（实际执行将运行 git pull --rebase --autostash origin $branch）" -ForegroundColor Yellow
} else {
    git pull --rebase --autostash origin $branch
    if ($LASTEXITCODE -ne 0) {
        Write-Error "git pull --rebase 失败，可能存在合并冲突。请先解决冲突后再重新执行同步。"
        exit 2
    }
    Write-Host "[OK] git pull 完成" -ForegroundColor Green
}

# ==============================================================================
# Step 2: 从 Google 云盘拉取内容到本地
# ==============================================================================
Write-Step "Step 2/4: 拉取 Google 云盘内容到本地"
$resolvedDrive = ""
if ($SkipDrive) {
    Write-Host "[SKIP] 已指定 -SkipDrive，跳过 Google 云盘拉取" -ForegroundColor Yellow
} else {
    $resolvedDrive = Resolve-DriveRoot $DriveRoot
    if (-not $resolvedDrive) {
        Write-Host "[WARN] DRIVE_NOT_MOUNTED: 未找到 Google Drive 本地挂载目录 doudian_master_assets。" -ForegroundColor Red
        Write-Host "       请先启动 Google Drive for Desktop，或通过 -DriveRoot 指定路径，或使用 gdrive CLI 降级同步。" -ForegroundColor Yellow
        exit 3
    }
    Write-Host "DriveRoot: $resolvedDrive" -ForegroundColor DarkCyan

    # 2a. 校验 5 个大资产目录联接
    $linkPairs = @(
        @{ Local = "data\reports\pricing";          Remote = "reports\pricing" },
        @{ Local = "data\reports\competitor";       Remote = "reports\competitor" },
        @{ Local = "data\reports\competitor_shops"; Remote = "reports\competitor_shops" },
        @{ Local = "data\review_compare";           Remote = "review_compare" },
        @{ Local = "data\assets";                   Remote = "assets" }
    )
    $needSetupLinks = $false
    foreach ($p in $linkPairs) {
        $lp = Join-Path $RepoRoot $p.Local
        if (-not (Test-Path $lp)) {
            Write-Host "  [MISSING] 缺少联接: $($p.Local)" -ForegroundColor Yellow
            $needSetupLinks = $true
        } else {
            $item = Get-Item $lp -Force
            if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
                Write-Host "  [LINK OK] $($p.Local)" -ForegroundColor Green
            } else {
                Write-Host "  [WARN] $($p.Local) 是普通目录而非联接（跳过自动覆盖，如需迁移请运行 scripts\setup-links.ps1 -Migrate）" -ForegroundColor Yellow
            }
        }
    }
    if ($needSetupLinks) {
        if ($DryRun) {
            Write-Host "  [DRY-RUN] 将调用 scripts\setup-links.ps1 补建缺失联接" -ForegroundColor Yellow
        } else {
            & (Join-Path $RepoRoot "scripts\setup-links.ps1") -DriveRoot $resolvedDrive
        }
    }

    # 2b. 从 DriveRoot\data_backup 增量拉取较新文件到本地 data\
    $backupDir = Join-Path $resolvedDrive "data_backup"
    $localDataDir = Join-Path $RepoRoot "data"
    $excludeDirs = @(
        "pricing", "competitor", "competitor_shops", "review_compare", "assets",
        "recordings", "keyframes", "browser_profile", "browser_profiles", "chrome_profile"
    )
    $excludeFiles = @("*.tmp", "*.lock", "~$*", "Thumbs.db", "Desktop.ini", ".DS_Store", "*_raw_collected.json")

    Write-Host "正在从云盘 data_backup 增量拉取较新文件到 data\ ..." -ForegroundColor Cyan
    Invoke-RobocopySync -Source $backupDir -Dest $localDataDir -ExcludeDirs $excludeDirs -ExcludeFiles $excludeFiles -IsDryRun:$DryRun | Out-Null
}

# ==============================================================================
# Step 3: 自动 commit（如有改动）并 git push
# ==============================================================================
Write-Step "Step 3/4: Git Commit & Push (origin/$branch)"
$dirty = git status --porcelain
if ($dirty) {
    $changedCount = ($dirty | Measure-Object).Count
    if (-not $CommitMessage) {
        $ts = Get-Date -Format "yyyy-MM-dd HH:mm"
        $CommitMessage = "chore(sync): workspace sync $ts"
    }
    if ($DryRun) {
        Write-Host "[DRY-RUN] 检测到 $changedCount 项待提交变更，将执行 commit ('$CommitMessage') 并 push" -ForegroundColor Yellow
        $dirty | Select-Object -First 15 | ForEach-Object { Write-Host "  $_" }
    } else {
        git add -A
        git diff --cached --quiet
        if ($LASTEXITCODE -eq 0) {
            Write-Host "[OK] 暂存区无实际内容变更，跳过提交" -ForegroundColor Green
        } else {
            git commit -m $CommitMessage
            if ($LASTEXITCODE -ne 0) {
                Write-Error "git commit 失败"
                exit 4
            }
            Write-Host "[OK] 已提交 $changedCount 项变更: $CommitMessage" -ForegroundColor Green
        }
    }
} else {
    Write-Host "[OK] 工作区无未提交变更" -ForegroundColor Green
}

$ahead = 0
$aheadRaw = git rev-list --count "origin/$branch..HEAD" 2>$null
if ($LASTEXITCODE -eq 0 -and $aheadRaw) { $ahead = [int]$aheadRaw.Trim() }

if ($DryRun) {
    Write-Host "[DRY-RUN] 本地领先远端提交数: $ahead（实际执行将运行 git push origin $branch）" -ForegroundColor Yellow
} elseif ($ahead -gt 0) {
    git push origin $branch
    if ($LASTEXITCODE -ne 0) {
        Write-Error "git push 失败，请检查网络或远端权限。"
        exit 5
    }
    Write-Host "[OK] 已推送 $ahead 个提交至 origin/$branch" -ForegroundColor Green
} else {
    Write-Host "[OK] 本地与 origin/$branch 已同步，无需推送" -ForegroundColor Green
}

# ==============================================================================
# Step 4: 将本地最新内容上传到 Google 云盘
# ==============================================================================
Write-Step "Step 4/4: 上传本地最新内容到 Google 云盘"
if ($SkipDrive) {
    Write-Host "[SKIP] 已指定 -SkipDrive，跳过 Google 云盘上传" -ForegroundColor Yellow
} else {
    $backupDir = Join-Path $resolvedDrive "data_backup"
    $localDataDir = Join-Path $RepoRoot "data"
    $excludeDirs = @(
        "pricing", "competitor", "competitor_shops", "review_compare", "assets",
        "recordings", "keyframes", "browser_profile", "browser_profiles", "chrome_profile"
    )
    $excludeFiles = @("*.tmp", "*.lock", "~$*", "Thumbs.db", "Desktop.ini", ".DS_Store", "*_raw_collected.json")

    Write-Host "正在将本地 data\ 增量上传至云盘 data_backup\ ..." -ForegroundColor Cyan
    Invoke-RobocopySync -Source $localDataDir -Dest $backupDir -ExcludeDirs $excludeDirs -ExcludeFiles $excludeFiles -IsDryRun:$DryRun | Out-Null
    Write-Host "[OK] 5 个大资产目录已通过目录联接实时写入 Google Drive，桌面端会自动完成云端同步。" -ForegroundColor Green
}

Write-Host ""
Write-Host "全部 4 步同步完成！" -ForegroundColor Green
