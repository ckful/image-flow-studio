# Image Flow Studio - 一键启动脚本
# 用法: powershell -ExecutionPolicy Bypass -File scripts/start.ps1

$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$pgBin = "D:\Program Files\PostgreSQL\17\bin"
$pgService = "postgresql-x64-17"
$pgUser = "postgres"
$pgPassword = "123456"
$pgDb = "image_flow"
$port = 3000

function Write-Step($text) {
    Write-Host $text -ForegroundColor Cyan
}

function Write-OK($text) {
    Write-Host $text -ForegroundColor Green
}

$hasNode = Get-Command node -ErrorAction SilentlyContinue
if ($hasNode) {
    Write-OK "Node.js 已就绪: $(node --version)"
}
else {
    Write-Host "未找到 Node.js" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Step "============================================"
Write-Step "  Image Flow Studio - 一键启动"
Write-Step "============================================"
Write-Host ""

$svc = Get-Service -Name $pgService -ErrorAction SilentlyContinue
if (-not $svc) {
    Write-Host "未找到 PostgreSQL 服务 ($pgService)" -ForegroundColor Yellow
}
elseif ($svc.Status -ne "Running") {
    Write-Host "正在启动 PostgreSQL 服务..." -ForegroundColor Yellow
    Start-Service -Name $pgService
    Start-Sleep -Seconds 2
    Write-OK "PostgreSQL 服务已启动。"
}
else {
    Write-OK "PostgreSQL 服务已在运行。"
}

$hasPsql = Test-Path "$pgBin\psql.exe"
if ($hasPsql) {
    $env:PGPASSWORD = $pgPassword
    $exists = & "$pgBin\psql.exe" -U $pgUser -tAc "SELECT 1 FROM pg_database WHERE datname='$pgDb'" 2>$null
    if ($exists -notmatch "1") {
        Write-Host "正在创建数据库 $pgDb ..." -ForegroundColor Yellow
        & "$pgBin\psql.exe" -U $pgUser -c "CREATE DATABASE $pgDb;" 2>$null
        Write-OK "数据库已创建。"
    }
    else {
        Write-OK "数据库 $pgDb 已存在。"
    }
}
else {
    Write-Host "未找到 psql.exe，跳过数据库检查。" -ForegroundColor Yellow
}

Write-Host ""
Write-Step "[1/3] 正在安装依赖..."
npm install
Write-Host ""

Write-Step "[2/3] 正在同步数据库..."
npx prisma migrate dev --name auto 2>$null
if ($LASTEXITCODE -ne 0) {
    Write-Host "  (迁移已是最新，无需变更)" -ForegroundColor Yellow
}
npx prisma generate
Write-Host ""

Write-Step "[3/3] 正在启动开发服务器..."
Write-Host ""
Write-OK "  地址: http://localhost:$port"
Write-Host "  按 Ctrl+C 停止" -ForegroundColor Gray
Write-Host ""

npm run dev -- --port $port
