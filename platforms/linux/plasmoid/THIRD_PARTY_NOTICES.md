# 第三方组件说明

## Layer Shell QML 插件

`contents/ui/layershell/` 来自 KDE 的
[layer-shell-qt](https://invent.kde.org/plasma/layer-shell-qt)（发行版包
`qml6-module-org-kde-layershell`，x86_64 构建）。

- 版权：2020–2023 Aleix Pol Gonzalez、2018 Drew DeVault 及其他贡献者
- 许可：LGPL-3.0-only OR LGPL-3.0-or-later OR KDE Accepted LGPL（LGPL-3+KDEeV）
- 完整许可文本：`LICENSES/LGPL-3.txt`、`LICENSES/layer-shell-qt-copyright.txt`
- 源码：https://invent.kde.org/plasma/layer-shell-qt

插件作为独立共享库由 Qt QML 引擎加载，链接系统库
`libLayerShellQtInterface.so.6`（包 `layer-shell-qt`）。缺少该包或
`qml6-module-org-kde-layershell` 时，组件会自动退回到桌面小组件模式。

## 输入区域插件

`contents/ui/petmask/libpetmask.so` 由本仓库
`platforms/linux/plasmoid/plugin/` 中的源码构建，用于调用
`QWindow::setMask` 把透明窗口的输入区域限制在桌宠轮廓上，遵循本项目的
GPL-3.0-only 许可。

## QtWebEngine 与 Qt

桌宠页面使用系统安装的 Qt WebEngine QML 模块加载本项目的离线播放器。
Qt 及其模块的版权和许可由发行版提供的 Qt 安装管理。本组件不访问网络，
页面使用本地文件和受限 CSP 运行。
