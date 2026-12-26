# 版本记录

## Linux 0.2.9 · 待实机验收

- 新增「桌面把戏」「奇遇时刻」两组共 16 个动作，保留原 13 个剧场动作。桌面与 Plasma 共用 165 句气泡与可选的对应配音，默认静音。
- Electron 新增手动检查与可选每日检查。AppImage 与 deb 按格式分别选择，核验完成后交由用户安装。Plasma 仍使用 KDE 渠道。
- [Linux 构建与复核](platforms/linux/README.md) · [可选配音](docs/development.md#可选配音)。

## 2026-12-22 · Linux 跨平台适配

- 新增 `platforms/linux/`：Linux x64 可构建 AppImage、Debian `.deb` 和 KDE Plasma 6 `.plasmoid` 三种分发形式。
- Electron 桌面版在 Wayland 会话中通过 XWayland 运行，保留透明置顶、窗口定位和点击穿透；纯 Wayland 自动降级为应用内窗口并说明原因。Linux 托盘菜单随状态刷新。
- Plasma 组件复用同一离线播放器，Wayland 下通过 `wlr-layer-shell` 与逐帧输入区域蒙版实现桌面悬浮和透明区穿透，右键角色打开动作菜单；缺失插件时退回桌面小组件。
- 共享播放器新增可选的 `__FAN_APP__` 接口和 `window.__FAN_PICK__` 钩子，不影响 Windows/Android 现有行为。

## 2026-12-20 · [v0.2.8 小梵剧场](https://github.com/ZXC668293/XiaoFan-Pet/releases/tag/v0.2.8)

- Windows 右键菜单选「小梵剧场」，Android 打开「菜单 → 动作」。也可在网页预览里点同名按钮。每段播放一次后回到待机，新增 26 句气泡，保持静音。
- 安卓 13 及以上可安装「小梵桌宠·剧场」。新版与旧版并存，设置和权限独立。
- 微醺的邀约和无限续杯带来歪头敬你一杯、闭眼回味、吓一跳、单脚站稳、突然回神。原有的「和小梵碰杯」仍能点杯沿互动。
- 短剧造型带来钢琴独奏、爱心招手、画一片星空、转身赌气、眨眼暗号、蹭蹭冒心、小跳急刹、抓住小箭头。星空和箭头仅是动画，不会更改壁纸或移动鼠标。

## 2026-12-19 · [Android 下载](https://github.com/ZXC668293/XiaoFan-Pet/releases/tag/v0.2.7)

- v0.2.7 发行页现有 android.1 和 android.2 两个 APK，适用于 Android 13 及以上。推荐下载 [android.2](https://github.com/ZXC668293/XiaoFan-Pet/releases/download/v0.2.7/XiaoFan-0.2.7-android.2.apk)，可用[校验清单](https://github.com/ZXC668293/XiaoFan-Pet/releases/download/v0.2.7/SHA256SUMS-android.txt)核对。
- [Android 开发分支](https://github.com/ZXC668293/XiaoFan-Pet/tree/android-dev/platforms/android)单独维护。服务交接修复尚未发布。原 Windows 安装包和版本标签保持不变。

## 2026-12-19 · 公开程序源码

- 源码、开发分支、问题跟踪和 Windows 下载在同一个仓库维护。程序采用 [GNU GPLv3](LICENSE)，详见[版权与素材说明](COPYRIGHT.md)。
- 以 Windows 0.2.7 为功能基线，包含程序源码、自动检查、Web 预览、Windows 开发打包工具，以及经过校验的 19 段透明 WebM、145 张 WebP 图集、图标和 30 组点击区域。
- 开发运行和自动测试使用独立的设置目录。Windows 开发包保留第三方许可，另附本项目的 COPYING 与版权说明。
- 没有替换老版本、发行标签或下载文件。公开源码时 Android 和 Linux 尚未发布。

## 2026-12-17 · [v0.2.7 碰个杯吧！](https://github.com/ZXC668293/XiaoFan-Pet/releases/tag/v0.2.7)

Windows x64 离线版。新增碰杯、指路、偷笑、戳脸、保密和挥手鞠躬，提供 26 种情境和 68 句中文回应。

查看[所有已发布版本](https://github.com/ZXC668293/XiaoFan-Pet/releases)。公开源码前的历史标签保留当时的仓库内容。
