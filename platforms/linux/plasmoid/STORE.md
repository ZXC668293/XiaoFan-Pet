# KDE Store 发布说明（小梵桌宠 Plasma 6 组件）

> 以下资料记录 0.2.8。准备 0.2.9 时，先在真实 Plasma 会话验收，按实际产物更新文件名、大小、校验值、动作数量与配音说明。

本文档用于把 KDE Plasma 6 组件发布到 <https://store.kde.org>。
表单字段可直接复制，下面的文案已经包含二创声明、英文/日文原作名、角色名、
依赖和安装方法。

## 1. 发布前准备

1. 确认源码已推送并可在公开仓库访问（默认使用 `linux-dev` 分支）：

   ```text
   https://github.com/ZXC668293/XiaoFan-Pet/tree/linux-dev
   ```

   如果 Linux 适配已经合入 `main`，可改为：

   ```text
   https://github.com/ZXC668293/XiaoFan-Pet
   ```

2. 在仓库根目录重新打包并检查：

   ```sh
   npm test
   npm run pack:linux:plasmoid -- --release
   sha256sum dist/XiaoFan-0.2.8.plasmoid
   ```

   产物：`dist/XiaoFan-0.2.8.plasmoid`（135 MiB 左右）。
   不要上传 `.sha256` 文件本身，只上传 `.plasmoid`。

3. 上传前确认包内是安全版本（必须有轮询桥接和安全蒙版）：

   ```sh
   unzip -p dist/XiaoFan-0.2.8.plasmoid contents/pet/plasmoid-bridge.js | grep -q 'poll'
   unzip -p dist/XiaoFan-0.2.8.plasmoid contents/ui/MaskBinder.qml | grep -q 'Qt.rect(0, 0, 1, 1)'
   ```

   - 旧版本 `e3a45a75...`（使用 QWebChannel 的版本）存在 Wayland 全屏点击拦截问题，**禁止再上传或发布**。
   - 修复后的版本（`34ee7292...`、`4668a294...` 起）已改为 `runJavaScript` 轮询桥接，并在收到有效角色蒙版前先使用 1×1 安全输入区域。

4. 准备 Logo 和 Gallery Pictures：

   ```sh
   mkdir -p /tmp/xiaofan-store
   cp assets/icon.png /tmp/xiaofan-store/logo.png
   ffmpeg -y -ss 2  -i Preview.mp4 -frames:v 1 -vf scale=1280:-2 -q:v 3 /tmp/xiaofan-store/gallery-1.jpg
   ffmpeg -y -ss 12 -i Preview.mp4 -frames:v 1 -vf scale=1280:-2 -q:v 3 /tmp/xiaofan-store/gallery-2.jpg
   ```

   也可以使用演示视频 `小梵桌宠_下一站你的屏幕_三端发布_横屏.mp4` 截取实际桌面画面。
   Logo 要求 20×20～2000×2000、≤2 MB；Gallery 最多 5 张、每张 ≤5 MB。

## 2. KDE Store 表单逐项填写

### Product Name（只允许字母数字和 `/ [ ] - _`，不能用中文和空格）

```text
XiaoFan-Femme-Soulee
```

备选：

```text
XiaoFan-Pet-Femme-Soulee
```

### Category

```text
Linux/Unix Desktops › Desktop Extensions › KDE Plasma Extensions › Plasma 6 Extensions › Plasma 6 Applets
```

### Version

```text
0.2.8
```

### Product Description

```text
XiaoFan-Pet (小梵桌宠) — a desktop pet for KDE Plasma 6.

IMPORTANT — Unofficial fan work:
This is an unofficial fan-made work based on the game "Drunken Goddess Reflux"
(Japanese original title: "PUNKEY GODDESS SHOT TRICK"), featuring the character
Femme Soulee (小梵). It is not affiliated with, sponsored by, or endorsed by the
original game's developer or publisher. The character, artwork and other
non-code assets are NOT covered by this project's GPL license; please follow
the original work's fan creation guidelines when reusing them:
https://alliance-arts.co.jp/zh-CN/news-detail/2795/

About this project:
A Linux/KDE Plasma 6 port of the XiaoFan-Pet project. She sits on your Plasma
desktop, reacts to clicks, walks, drinks with you, plays the 13 theatre actions,
and speaks in small Chinese speech bubbles.

Features:
- Right-click the pet to open the action menu: interactions, 13 theatre actions,
  sleep, walking modes, size, dialogue bubble and hover-response settings
- Wayland: wlr-layer-shell transparent always-on-top overlay with per-frame
  input masking, so transparent areas stay click-through
- X11: transparent always-on-top window with input masking
- Falls back to a normal Plasma desktop widget when Layer Shell or mask plugins
  are unavailable
- Fully offline, no telemetry, no voice, no network access
- Reuses the same offline player and assets as the Windows/Android XiaoFan-Pet
  app

Install:
kpackagetool6 -t Plasma/Applet -i XiaoFan-0.2.8.plasmoid
Then add "小梵桌宠" from the Plasma widget picker and place it on the desktop.
Right-click the pet to open the action menu.

Requirements:
KDE Plasma 6, Qt WebEngine and WebChannel QML modules, layer-shell-qt.
Debian/Ubuntu: sudo apt install layer-shell-qt qml6-module-qtwebengine qml6-module-qtwebchannel
The package bundles the layer-shell-qt QML plugin and its own input-mask plugin.
If the system lacks libLayerShellQtInterface.so.6, the applet falls back to
desktop widget mode instead of blocking the screen.

Credits and license:
- Original XiaoFan-Pet project and Windows version: ZXC668293
  https://github.com/ZXC668293/XiaoFan-Pet
- Linux/Plasma adaptation: maintained on the linux-dev branch
  https://github.com/ZXC668293/XiaoFan-Pet/tree/linux-dev
- Code license: GPL-3.0-only
- Bundled layer-shell-qt QML plugin: LGPL-3.0+ (license text included)
- Third-party notices and copyright information are included in the package;
  see LICENSES/ and THIRD_PARTY_NOTICES.md inside the .plasmoid archive.

中文说明：
小梵桌宠 KDE Plasma 6 组件。本作品为《酒鬼女神的酒诡》的非官方二次创作，
游戏英文名：Drunken Goddess Reflux
游戏日文版原名：PUNKEY GODDESS SHOT TRICK
小梵英文全名：Femme Soulee
与原作开发商及发行商无隶属关系，也未获其认可或赞助。角色、美术和其他非代码
素材不在本项目 GPL 许可范围内，使用角色素材请遵守原作二创指南：
https://alliance-arts.co.jp/zh-CN/news-detail/2795/

基于 XiaoFan-Pet 项目的 Linux/Plasma 适配，复用同一离线播放器与素材。
右键桌宠打开动作菜单，包含小梵剧场 13 个动作、睡觉、散步、气泡与大小设置；
Wayland 下使用 Layer Shell 透明置顶窗口与逐帧点击穿透，X11 下使用置顶透明
窗口；缺少 Layer Shell 或蒙版插件时自动退回普通桌面小组件。完全离线运行，
无语音、无遥测。安装更新后如未出现在组件列表，请重启 plasmashell 或重新登录。
```

### Link to Source/Code

```text
https://github.com/ZXC668293/XiaoFan-Pet/tree/linux-dev
```

（合入 `main` 后改用 `https://github.com/ZXC668293/XiaoFan-Pet`。）

### Product Original or Modification

```text
Modification
```

### License

```text
GPL-3.0-only
```

下拉框只有 `GPLv3` 时选 `GPLv3`，并在 Description 中保留 `GPL-3.0-only` 说明。

### Please add credit for CC-BY licenses here

留空。

### Tags

```text
plasma6, plasmoid, kde, desktop-pet, xiaofan, femme-soulee, 桌宠, wayland, layer-shell, offline, anime
```

### Product Logo

上传 `logo.png`（由 `assets/icon.png` 复制，128×128，约 34 KB）。
满足 20×20～2000×2000、最大 2 MB。

### Gallery Pictures（必填）

上传 2～5 张 1280×720 或桌面截图，每张 ≤5 MB。建议展示：
1. 桌面上小梵待机/互动画面
2. 右键动作菜单（粉色按钮版本）
3. 小梵剧场动作
4. 三端发布演示视频帧

### Link to your product homepage

```text
https://www.linxuhan.com/XiaoFan-Pet/
```

### Your Product on Facebook / X

留空。

### 附件

上传：

```text
dist/XiaoFan-0.2.8.plasmoid
```

### File Description（如上传文件时单独要求填写）

```text
XiaoFan-Pet Plasma 6 widget package (小梵桌宠组件包).
Install: kpackagetool6 -t Plasma/Applet -i XiaoFan-0.2.8.plasmoid
Requires KDE Plasma 6, Qt WebEngine/WebChannel QML modules and layer-shell-qt.
Includes bundled layer-shell-qt QML plugin, petmask input-region plugin,
offline player assets, GPL-3.0-only and third-party license notices.

小梵桌宠 KDE Plasma 6 桌面组件包。安装：
kpackagetool6 -t Plasma/Applet -i XiaoFan-0.2.8.plasmoid
需要 KDE Plasma 6、Qt WebEngine/WebChannel QML 模块与 layer-shell-qt。
包内含 layer-shell-qt QML 插件、输入蒙版插件、离线播放器素材及许可说明。
```

### Changelog / Release Notes

KDE Store 的 Changelog 字段可直接粘贴：

```text
0.2.8 (2026-12-23)

First KDE Plasma 6 release of the XiaoFan-Pet desktop widget.

- Wayland: transparent always-on-top Layer Shell overlay with per-frame input
  region masking, so clicks pass through transparent areas.
- X11: transparent always-on-top overlay with input masking.
- Falls back to a normal Plasma desktop widget when Layer Shell or mask plugins
  are missing.
- Right-click the pet to open the pink action menu with interactions, all 13
  theatre actions, sleep, walking modes, dialogue bubbles, hover response and
  pet size settings.
- Reuses the same offline player and verified assets as the Windows/Android
  XiaoFan-Pet app. Fully offline, no voice, no telemetry.
- Mask bridge fix: replaced QWebChannel/qrc loading with runJavaScript polling,
  added a 1x1 safe input region before the overlay is shown, never pushes an
  empty mask, and hides the overlay with a desktop-widget fallback if no valid
  mask arrives.
- Requires KDE Plasma 6, Qt WebEngine/WebChannel QML modules and layer-shell-qt.
  Bundled layer-shell-qt plugin and petmask plugin are included.

小梵桌宠 Plasma 6 组件首个版本。右键桌宠打开粉色动作菜单，支持小梵剧场 13 个动作、
日常互动、睡觉、散步、对话气泡与大小设置；Wayland 使用 Layer Shell 透明置顶与逐帧
点击穿透，X11 使用置顶透明窗口，缺少插件时退回桌面小组件。修复了输入蒙版桥接问题，
避免全屏透明窗口拦截桌面点击。完全离线，无语音，无遥测。
```

## 3. 发布后检查

- [ ] KDE Store 页面能正常打开
- [ ] 文件可下载且 SHA-256 与本地一致
- [ ] Description 中包含非官方二创声明、原作英/日文名、Femme Soulee
- [ ] 安装新版后重启 plasmashell 能看到「小梵桌宠」
- [ ] 测试：透明区点击穿透、右键粉色菜单、拖动、菜单项、Esc 取消选择落脚点
- [ ] 如果网页下载卡片需要同步，确认 `iamlinxuhan.github.io/XiaoFan-Pet/` 的链接失效时改用 KDE Store 链接

## 4. 常用维护命令

重新打包并替换桌面副本：

```sh
npm run pack:linux:plasmoid -- --release
cp dist/XiaoFan-0.2.8.plasmoid ~/桌面/XiaoFan-0.2.8.plasmoid
sha256sum dist/XiaoFan-0.2.8.plasmoid
```

本机升级窗口组件（保留桌面上的组件位置）：

```sh
kpackagetool6 -t Plasma/Applet -u ~/桌面/XiaoFan-0.2.8.plasmoid
systemctl --user restart plasma-plasmashell.service
```

如果组件出现在列表前需要刷新，也重启 `plasma-plasmashell.service`。卸载：

```sh
kpackagetool6 -t Plasma/Applet -r org.xiaofan.pet
```
