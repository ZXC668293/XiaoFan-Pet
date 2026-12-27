# 分平台交付计划

平台实现由各自开发者在单独目录维护。共享渲染代码继续以当前可运行版本为准，先验证必要改动，再决定是否拆分模块。禁止在多个分支同时大改 `player.mjs`。

## 第一阶段 · Android

[Android 工程和构建说明](https://github.com/ZXC668293/XiaoFan-Pet/tree/android-dev/platforms/android)在 android-dev 分支。早期的[应用内原型计划](../platforms/android/README.md)仅供回顾。[v0.2.7 发行页](https://github.com/ZXC668293/XiaoFan-Pet/releases/tag/v0.2.7)已有 Android 13 及以上可用的安装包。开发分支单独验证服务交接、权限撤销和退出清理，发版时另行核对 APK。

> 实施现状：Android 开发分支已在应用内原型之外加入悬浮窗实验实现。用户开启无障碍服务时使用可信悬浮窗，拒绝时回退普通悬浮窗；透明区域逐帧穿透依赖 API 33 的公开触摸区域接口。权限、限制和当前验证记录见 [Android 开发版说明](../platforms/android/README.md)。

## 第二阶段 · Linux

Linux x64 适配已放在 `platforms/linux/`，工程说明、构建方法和验证记录见 [Linux 版说明](../platforms/linux/README.md)。提供三种分发形式：

- **AppImage**：Electron 桌面版免安装包，内置 Electron 45.7.0 运行时与固定版本 AppImage type2 runtime。
- **.deb**：Debian/Ubuntu 安装包，安装启动脚本、desktop 入口、图标与许可文档，`postinst` 修正 `chrome-sandbox` 权限。
- **.plasmoid**：KDE Plasma 6 组件，内嵌同一播放器页面；Wayland 下用 `wlr-layer-shell` 全屏透明窗口 + 逐帧输入区域蒙版，X11 下用置顶透明窗口；缺少 Layer Shell/蒙版插件时退回桌面小组件模式。

主进程按平台检测能力：Linux 在存在 `DISPLAY` 的 Wayland 会话中由启动脚本/命令附加 `--ozone-platform=x11` 走 XWayland，保持窗口定位、全局光标轮询和逐帧点击穿透；纯 Wayland 或 `--fan-wayland` 无法定位顶层窗口，打开普通可缩放窗口加载离线互动页面作为降级。不会提权、记录全局按键或关闭沙箱。Linux 托盘改用 `setContextMenu` 并在状态变化后重挂菜单。

已验证 Debian 13 x86_64、KDE Plasma 6.3.6、Wayland + XWayland、Electron 45.7.0、Qt 6.8.2 下的构建、资源校验与包结构检查；完整 GUI 手工回归（特别是 plasmoid 的 Layer Shell 输入蒙版与菜单）仍待在有桌面的环境逐项确认，Windows 共享播放器改动也需 Windows 桌面回归。

## Windows 回归要求

Windows 开发者负责桌面行为和现有打包。跨平台 PR 涉及播放器、命中数据、共享资源或依赖时，至少重跑基础测试、网页构建和 Windows 桌面自测，再按[回归清单](development.md)做手工核验。Android 或 Linux 失败不得覆盖当前正式版本。
