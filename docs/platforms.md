# 分平台交付计划

平台实现由各自开发者在单独目录维护。共享渲染代码继续以当前可运行版本为准，先验证必要改动，再决定是否拆分模块。禁止在多个分支同时大改 `player.mjs`。

## 第一阶段 · Android

[Android 工程和构建说明](https://github.com/ZXC668293/XiaoFan-Pet/tree/android-dev/platforms/android)在 android-dev 分支。早期的[应用内原型计划](../platforms/android/README.md)仅供回顾。[v0.2.7 发行页](https://github.com/ZXC668293/XiaoFan-Pet/releases/tag/v0.2.7)已有 Android 13 及以上可用的安装包。开发分支单独验证服务交接、权限撤销和退出清理，发版时另行核对 APK。

> 实施现状：Android 开发分支已在应用内原型之外加入悬浮窗实验实现。用户开启无障碍服务时使用可信悬浮窗，拒绝时回退普通悬浮窗；透明区域逐帧穿透依赖 API 33 的公开触摸区域接口。权限、限制和当前验证记录见 [Android 开发版说明](../platforms/android/README.md)。

## 第二阶段 · Linux

Electron 可以在 Linux 上运行，当前 Windows 打包器会处理 PE 资源，必须单独准备 Linux 打包方式。先在一个明确版本的 X11 桌面验证，再记录 Wayland 的能力差异。预留 `platforms/linux/`，共享资源与路径不重复存储。

- 验证桌面透明、置顶、托盘、窗口定位、鼠标穿透、无托盘时找回和退出。当前主进程按主屏和光标位置切换穿透。Electron 的[屏幕 API](https://www.electronjs.org/docs/latest/api/screen)说明 Wayland 对全局光标位置有约束，需要能力检测。
- 无法获取全局位置时，优先给出应用内或可拖动窗口的降级方式。不可通过提权、全局按键记录或关闭沙箱来模拟系统能力。
- 分别记录 X11、Wayland、桌面环境、缩放和运行时版本。测试包和发版规则另行确定。

## Windows 回归要求

Windows 开发者负责桌面行为和现有打包。跨平台 PR 涉及播放器、命中数据、共享资源或依赖时，至少重跑基础测试、网页构建和 Windows 桌面自测，再按[回归清单](development.md)做手工核验。Android 或 Linux 失败不得覆盖当前正式版本。
