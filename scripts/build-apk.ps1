# 暖期 MoonCare 安卓本地一键打包脚本 (PowerShell)
$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

Write-Host "=== 1. 检查本机 Android SDK ===" -ForegroundColor Cyan
$sdkCandidates = @(
  $env:ANDROID_HOME,
  $env:ANDROID_SDK_ROOT,
  (Join-Path $env:LOCALAPPDATA "Android\Sdk")
) | Where-Object { $_ -and (Test-Path $_) }

if (-not $sdkCandidates) {
  Write-Host "[未检测到 Android SDK]" -ForegroundColor Yellow
  Write-Host "你可以选择以下任意一种方式获取 .apk："
  Write-Host "  方式 A（推荐，免装环境）：将本项目推送到 GitHub，在仓库 Actions 页面一键运行 'Build Android Debug APK' 并下载 app-debug.apk。"
  Write-Host "  方式 B（本机编译）：安装 Android Studio 并配置 Android SDK（Platform 34），然后重新运行本脚本。"
  exit 1
}

$sdkPath = $sdkCandidates[0]
$env:ANDROID_HOME = $sdkPath
$env:ANDROID_SDK_ROOT = $sdkPath
Write-Host "已找到 Android SDK: $sdkPath" -ForegroundColor Green

Write-Host "`n=== 2. 构建前端并同步到 Android 工程 ===" -ForegroundColor Cyan
npm run build
npx cap sync android

Write-Host "`n=== 3. 使用 Gradle 编译 Debug APK ===" -ForegroundColor Cyan
$androidDir = Join-Path $ProjectRoot "android"
Set-Location $androidDir
.\gradlew.bat assembleDebug

$apkPath = Join-Path $androidDir "app\build\outputs\apk\debug\app-debug.apk"
if (Test-Path $apkPath) {
  Write-Host "`n打包成功！APK 位置：$apkPath" -ForegroundColor Green
} else {
  Write-Host "未找到输出 APK，请检查上方 Gradle 日志。" -ForegroundColor Red
  exit 1
}
