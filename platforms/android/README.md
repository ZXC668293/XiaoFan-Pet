# Android 版（小梵桌宠·剧场）

> **发布状态与版本区分**：GitHub 公开最新正式版仍为 **[v0.2.9（0.2.9-android.8，API 33+）](https://github.com/ZXC668293/XiaoFan-Pet/releases/tag/v0.2.9)**。当前源码版本为 **`0.3.1-android.10`（`versionCode = 10`，本地候选修订版，尚未公开发布）**，用于接续构建 9 的升级序列并保留应用 ID `dev.xiaofan.pet.theatre` 与正式签名连续性。本地测试若无单独正式签名授权，应使用隔离测试包名（`dev.xiaofan.pet.test`）安装，切勿用调试签名覆盖或卸载正式剧场版。

## 0.3.1 候选版（android.10）主要变更

- **系统兼容范围（区分最低要求与实机已测）**：
  - **最低系统要求**：`minSdk = 26`（**Android 8.0**），`targetSdk = 35`（**Android 15**）。
  - **实机已测系统**：历史真机测过 **Android 15**（0.2.7–0.2.8 应用内与无障碍穿透）与 **Android 17**（0.2.9 构建 8 → 0.3.0 构建 9 同签保留数据升级及应用内复测）。
  - **待真机验证范围**：**Android 8.0–14 真机**，以及 **Android 17 真机上 0.3.1 的内置点歌、SAF 本地导入、三形态缩略图与跨应用普通/无障碍悬浮** 仍待独立真机复测。
- **三形态换装与菜单/点歌台对应**：
  - 支持「Q版·小梵（默认）」「原版·原作服装（40 段动作）」「丰饶女神（41 段动作，纯白无骨羽翼、无尾）」，三形态均支持 8 向自由行走、行走配音与防裁切气泡。
  - 「菜单 → 动作」与「菜单 → 点歌」随当前形态同步切换动作名、专属缩略图（`skins/original/gallery.webp`、`skins/goddess/gallery.webp`）与可用演出风格（如女神形态显示「古希腊金竖琴」与对应金竖琴缩略图），自动隐藏无对应表演的选项并过滤随机轮换，切回 Q 版后完整恢复。
- **内置点歌台与 SAF 本地单次导入**：
  - `LocalAssetWebViewClient` 仅放行 `songs/songs.json` 与清单中声明的有效内置曲目（3 首本机离线开源模型制作的原创日语曲），正确处理文件名编码、`audio/mpeg` MIME 与 HTTP `206 Partial Content` 分段读取；歌单或音频加载失败时显示明确错误提示与「重试加载」按钮，不再静默为空。
  - 支持上一首、播放/暂停原位续播（不归零）、下一首、播完自动切歌、音量滑条、节拍动画与停止；点击「退出桌宠」或页面退出时自动停止播放并清理临时缓存。
  - 「导入本机歌曲（仅本次播放）」通过系统 SAF 文件选择器（`Intent.ACTION_OPEN_DOCUMENT`）或 `WebChromeClient.onShowFileChooser` 仅读取用户主动选中的音频，**不申请全盘存储读取权限、不上传**；内置格式与单文件大小校验（≤ 50 MiB），正确处理取消、异常文件、再次导入与后台/退出临时缓存释放；若在跨应用悬浮窗中触发导入，会明确引导返回应用内点歌台操作。
- **配音与互动**：有声体验包内置 **101 种情境、237 句 3 号日语配音**（首次运行默认关闭，应用内与悬浮窗口共用），含原作 8 款酒水「万魔殿幸运杯」、递杯冰水醒酒、短待机自嗨与睡梦三只发光粉色小酒杯环绕；公开源码可直接构建静音版。

### 历史公开版（0.2.9 / 0.2.8）

- **[v0.2.9（android.8）](https://github.com/ZXC668293/XiaoFan-Pet/releases/tag/v0.2.9)**：当前 GitHub 公开最新版，要求 Android 13 及以上，含 60 情境 165 句日语配音。
- **[v0.2.8（android.4）](https://github.com/ZXC668293/XiaoFan-Pet/releases/tag/v0.2.8)**：剧场版首发，使用独立应用 ID `dev.xiaofan.pet.theatre`，可与 [v0.2.7（android.2）](https://github.com/ZXC668293/XiaoFan-Pet/releases/tag/v0.2.7) 共存，设置与权限独立。Kotlin 命名空间仍为 `dev.xiaofan.pet`。

## 窗口与菜单

Android 原生外壳负责窗口、权限和设置，共享播放器处理动画与声音。

- **应用内模式**：打开应用时在自带背景上显示桌宠和菜单，无需任何悬浮权限。
- **无障碍悬浮模式**：用户主动开启无障碍服务后，桌宠可显示在其他应用和桌面之上。无障碍窗口被系统视为可信窗口，角色保持不透明。
- **普通悬浮模式**：需要「显示在其他应用上层」权限；Android 12+ 下为了符合系统触摸穿透阈值，角色会略微透明。
- **Android 13+ 与 Android 8.0–12 兼容策略**：
  - **Android 13（API 33）及以上**：使用公开 `AttachedSurfaceControl.setTouchableRegion(Region)` 将当前帧 64×64 命中位图与右侧菜单标签合并为窗口触摸区域，实现全屏逐帧轮廓点击穿透（点击透明区域交给下方应用，打开菜单/选点/邀请时临时全屏接管）。
  - **Android 8.0–12（API 26–32）**：系统不提供 `setTouchableRegion` 公开接口，因此跨应用悬浮自动回退为紧凑贴合角色尺寸的可拖拽普通悬浮窗（不覆盖整屏），点击右侧手柄展开菜单；也可始终使用应用内模式。
- **双模式交接**：偏好无障碍悬浮且同时允许普通悬浮时，普通服务在前台待命；无障碍断开时由普通服务接手，重连后再交还窗口，全程至多显示一只小梵。关闭「始终悬浮在最上层」后仅在应用内显示；点击「退出桌宠」后停止悬浮窗口、普通前台服务、点歌播放并清空导入音频缓存。

## 首次运行与权限

首次启动时，没有开启无障碍服务的用户可选「去设置」或「其他方式」（优先已授权的普通悬浮，否则可「仅在应用内」）。两种权限都不开也可以在应用里完整互动与点歌。

本应用声明的权限（最小权限原则）：

- `BIND_ACCESSIBILITY_SERVICE`（通过无障碍服务组件声明）：创建可信悬浮窗。配置已关闭 `canRetrieveWindowContent`，不读取屏幕内容。
- `SYSTEM_ALERT_WINDOW`：普通悬浮模式的回退；无障碍悬浮模式不需要它。
- `FOREGROUND_SERVICE`、`FOREGROUND_SERVICE_SPECIAL_USE`：普通悬浮模式维持前台服务。
- `INTERNET`：仅用于原生端在用户主动触发或开启每日检查时访问 GitHub 正式发行列表。

**未申请任何存储读取权限**（`READ_EXTERNAL_STORAGE` / `READ_MEDIA_AUDIO` 均未声明），不申请开机启动、麦克风、摄像头、读取通知或安装未知应用权限。WebView 禁止文件访问、内容 URI 访问、外部导航和新窗口；本地导入歌曲仅在用户通过系统 SAF 选中后复制到应用私有缓存并以会话随机令牌 `/imported/<token>` 局部放行，退出时清除。

## 构建

前置条件：

- Node.js 22.12 或更高版本，先按仓库根目录说明执行 `npm ci --ignore-scripts`。
- Android SDK Platform 35（`compileSdk = 35`、`targetSdk = 35`、`minSdk = 26`），JDK 17 或更高版本。
- 先在仓库根目录执行 `npm run build:web`，生成 `.build/web/`（含 `player.js`、`clips/`、`skins/`、`songs/` 等只读运行资源）。

### Android Studio / Gradle

```sh
cd platforms/android
gradle :app:assembleDebug
```

`app/build.gradle.kts` 会把仓库根目录的 `.build/web` 加入 assets，并在构建前检查 `player.js` 和 `clips/` 是否存在。WebM、WebP、PNG、WAV、MP3、OGG 均使用 `noCompress`，以支持本地音视频的 Range 分段读取。

### 本地命令行 / Termux 构建

```sh
ANDROID_JAR=/path/to/android-35/android.jar \
KOTLINC=/path/to/kotlinc/bin/kotlinc \
SKIP_WEB_BUILD=1 \
bash platforms/android/tools/build-local.sh
```

本地调试签名密钥仅用于测试，不能覆盖正式剧场版。正式发布沿用 `dev.xiaofan.pet.theatre` 应用 ID 与剧场版发布证书；请勿提交任何密钥文件。

## 自动化测试与历史真机记录

- **WebView 菜单、点歌、导入与三形态回归**：
  ```sh
  node platforms/android/tools/menu-check.mjs "<解压目录或assets目录>" "<Chromium/Edge可执行文件>"
  ```
  检查多档视口（含 320px 窄屏与低高度屏）、应用内与悬浮页面、内置 3 首曲目加载/播放/暂停原位续播/上下曲/播完切换/音量/停止、清单异常错误提示与重试、本地音频导入取消/重选/播放且保留原歌单、悬浮态导入引导、以及 Q 版 / 原版 / 丰饶女神三形态标签、缩略图与点歌台风格联动。
- **Kotlin 本地白名单与悬浮交接测试**：
  - `tools/OverlayHandoffCheck.kt`：验证无障碍/普通悬浮交接顺序与单实例约束。
  - `tools/PetReleasesCheck.kt`：验证版本筛选与离线快照匹配，不主动联网。
  - `tools/AssetPathCheck.kt`：验证 `LocalAssetWebViewClient` 仅放行 `songs/songs.json`、清单声明曲目、`skins/*/gallery.webp` 与注册的 `imported/<token>`，拦截未声明文件与路径穿越，正确返回 `audio/mpeg` 等 MIME。
- **已执行过的历史真机验证**：
  - Android 15（0.2.7–0.2.8）：应用内启动、无障碍 `TRUSTED_OVERLAY` 悬浮、透明区点击穿透、角色区动作与气泡、菜单拖动保存与缩放保存均已实测通过。
  - Android 17（0.2.9 构建 8 → 0.3.0 构建 9）：同签原地升级保留数据实测通过；该次复测发现并暴露了内置点歌拦截、SAF 导入缺失及女神缩略图不匹配问题，已在 0.3.1 候选版中针对性整改，待独立真机复测确认。
- **仍待真机确认项**：
  - Android 8.0–14 实际机型兼容（特别是 API 26–32 紧凑悬浮窗拖拽与 WebView 媒体播放）。
  - Android 17 真机上 0.3.1 候选版的内置点歌、SAF 本机音频导入、三形态、普通/无障碍悬浮切换与退出清理。
  - 旋转、锁屏、系统回收、长时间运行耗电与厂商后台策略。

## 已知限制

- 无障碍悬浮模式依赖用户主动开启系统无障碍服务；部分应用商店对非无障碍用途有审核限制，侧载安装需用户理解并手动开启。
- 普通悬浮模式在 Android 12+ 下为了符合系统透明穿透阈值，角色会略微透明。
- 应用未实现开机自启；跨应用悬浮前提是用户已授权且后台服务未被系统或厂商清理。
- 悬浮窗内不直接调起系统文件选择器，点击「导入本机歌曲」会提示并返回应用内点歌台完成选择。
- 语音与内置原创曲均来自随包本地资源，不上传用户偏好或音频文件。
