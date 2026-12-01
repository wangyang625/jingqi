# 暖期 · MoonCare（安卓 App & PWA 伴侣经期关怀助手）

专为记录女朋友经期、提前准备照顾与保护隐私设计的移动端应用，支持 **Android 原生 APK** 与 **手机浏览器 PWA** 两种使用方式。

## 核心功能
- **经期记录与周期预测**：一键记录大姨妈开始/结束；自动统计平均周期（自动过滤异常超长漏记间隔），推算未来 3 个周期的经期、排卵日、易孕期与经前关怀期（PMS）。
- **暖心关怀指南**：按当前所处阶段（经期初/中后期、PMS 经前期、排卵期、卵泡恢复期、推迟期）生成实用照顾清单与避坑提示，支持每日打卡。
- **每日状态记录**：记录经期流量、痛经等级、情绪、身体症状、饮品/习惯与暖心备注，日历圆点标记一目了然。
- **统计与隐私保护**：周期长度与经期天数趋势图、高频症状统计、4 位数字密码锁（SHA-256 哈希）、低调标题伪装、JSON 备份导入导出、Excel 兼容 CSV 导出、`.ics` 系统日历提醒导出。

---

## 获取安卓安装包（`.apk`）的两种方式

### 方式一：GitHub Actions 云端免费自动打包（推荐，本机无需安装 Android Studio）
1. 将本文件夹初始化 Git 并推送到你的 GitHub 仓库（`main` 分支）：
   ```bash
   git init
   git add .
   git commit -m "feat: init MoonCare Android"
   git branch -M main
   git remote add origin <你的仓库地址>
   git push -u origin main
   ```
2. 打开 GitHub 仓库顶部的 **Actions** 标签页，等待 **Build Android Debug APK** 运行完成（也可以点击 **Run workflow** 手动触发）。
3. 在运行结果页面的 **Artifacts** 区域下载 `mooncare-android-debug-apk`，解压得到 `app-debug.apk` 发到安卓手机安装即可。

### 方式二：本机安装 Android Studio 后直接打包
1. 确保本机已安装 Java 17 与 Android Studio（含 Android SDK）。
2. 在项目根目录执行 PowerShell 脚本：
   ```powershell
   .\scripts\build-apk.ps1
   ```
3. 打包完成后，APK 输出位于 `android/app/build/outputs/apk/debug/app-debug.apk`。

---

## 本地网页 / PWA 开发运行
```bash
npm install
npm run dev      # 启动本地开发服务器
npm test         # 运行核心周期引擎与备份/加密单元测试
npm run build    # 类型检查并构建生产包 (dist/)
```
