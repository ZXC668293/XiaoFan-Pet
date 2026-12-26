# 小梵桌宠 Linux 版

## 0.2.9 开发版

本分支用于验证 Linux 桌面和 Plasma 6，尚未发布 Linux 0.2.9 安装包。Electron 与 Plasma 使用同一个播放器。「桌面把戏」和「奇遇时刻」各 8 个动作，加上原有「小梵剧场」13 项，共 29 项。行走、回头、回原位也有对应气泡。

- 默认构建保留 60 种情境和 165 句中文气泡，源码不含配音。按[开发指南](../../docs/development.md#可选配音)恢复同版本音频后再构建，可逐句播放日语配音。首次启动静音。Electron 右键选择「日语配音 → 65%」。Plasma 在右键菜单「更多动作」里选择「日语配音」。无音频时隐藏该选项。
- Electron 支持手动检查更新，也可自愿开启每日检查。只有检查时才访问 GitHub，确认下载后校验大小和 SHA-256。AppImage 与 deb 各自匹配同类正式包，下载后只定位文件，不会代为执行或安装。Plasma 继续通过 KDE 渠道更新。

### Linux 复核步骤

1. 在干净目录按下方「从源码构建」安装依赖。先运行 `npm test`、`npm run build:web`、`npm run build:plasmoid`，再在 X11 或 XWayland 下运行 `npm run test:desktop:linux`。
2. 测试用 `npm run pack:linux` 和 `npm run pack:linux:plasmoid`，不加正式发布参数。分别检查 AppImage、deb 和 Plasma 组件，保留现有配置与旧安装包。
3. 检查 8 + 8 + 13 个动作按钮、透明区穿透与拖动。试听「变出猫耳」「左右往返」「回原位」。关闭气泡后仍应能听到已开启的语音，关闭配音后气泡仍可显示。
4. 在 KDE Wayland 下检查输入区域与菜单滚动，缺少 Layer Shell 时检查组件内回退。纯 Wayland 无 XWayland 时，Electron 退回普通窗口。
5. 保持每日检查关闭时不应自行联网。手动检查时忽略预发布、其他平台及旧版本。验收前请勿将测试包上传至正式发行页。

## 0.2.8 安装与运行示例

以下示例和历史测试记录仅适用于旧版本。

Linux x64 提供三种分发形式，共用仓库中的同一套离线播放器与资源：

| 形式 | 文件 | 适合 |
| --- | --- | --- |
| AppImage | `XiaoFan-0.2.8-x86_64.AppImage` | 任意带 X11/XWayland 的 x86_64 桌面，免安装 |
| Debian 包 | `XiaoFan-0.2.8-amd64.deb` | Debian 12/13、Ubuntu 等，集成桌面菜单与图标 |
| Plasma 组件 | `XiaoFan-0.2.8.plasmoid` | KDE Plasma 6 桌面挂件（Wayland 下使用 Layer Shell） |

KDE Store 发布字段、描述文案、图片准备和发布检查清单见 [STORE.md](plasmoid/STORE.md)。

0.2.8 应用离线运行，无语音、无遥测。正式版设置目录为 `~/.config/xiaofan-nocturne`，开发版为
`~/.config/xiaofan-pet-dev`，互不干扰。

## AppImage

```sh
chmod +x XiaoFan-0.2.8-x86_64.AppImage
./XiaoFan-0.2.8-x86_64.AppImage
```

- 已内置 Electron 45.7.0 运行时和全部素材，不需要安装 Node.js。
- 发行版需提供 Electron 的常规运行库（GTK 3、NSS、GBM、ASound 等）。Debian 13 可直接使用。
- AppImage 以 FUSE 挂载运行时需要 `libfuse2` 或 `fuse3`；没有 FUSE 时可执行
  `./XiaoFan-0.2.8-x86_64.AppImage --appimage-extract-and-run`。
- 沙箱保持开启。系统未启用非特权 user namespace 时，可改用 `.deb` 包（安装脚本会设置
  `chrome-sandbox`）；不要通过关闭沙箱来运行。
- AppImage 运行器来自项目固定的
  [AppImage/type2-runtime](https://github.com/AppImage/type2-runtime) `20251108` 版本（MIT），
  打包脚本会校验其 SHA-256。

## Debian 包

```sh
sudo apt install ./XiaoFan-0.2.8-amd64.deb
```

安装位置：

- `/usr/lib/xiaofan-pet/`：Electron 运行时与应用资源
- `/usr/bin/xiaofan-pet`：启动脚本（在 X11/XWayland 下自动附加 `--ozone-platform=x11`）
- `/usr/share/applications/xiaofan-pet.desktop` 与 `hicolor` 图标
- `/usr/share/doc/xiaofan-pet/`：GPL 许可与版权说明

卸载：`sudo apt remove xiaofan-pet`（配置目录保留，可自行删除）。安装脚本会为
`chrome-sandbox` 设置 SUID 权限，并在新版本覆盖后自动修正。

## Plasma 组件（plasmoid）

安装：

```sh
kpackagetool6 -t Plasma/Applet -i XiaoFan-0.2.8.plasmoid
```

升级已安装版本：

```sh
kpackagetool6 -t Plasma/Applet -u XiaoFan-0.2.8.plasmoid
```

卸载：

```sh
kpackagetool6 -t Plasma/Applet -r org.xiaofan.pet
```

也可以在「添加组件 → 从文件安装组件」中选择 `.plasmoid` 文件。安装后在桌面添加
「小梵桌宠」组件即可。

### 运行方式

- **Wayland（推荐）**：组件通过 `wlr-layer-shell` 创建全屏透明的 LayerTop 窗口，角色浮在所有
  普通窗口之上，位置不受工作区限制；每帧把点击区域限制在当前角色轮廓上，透明区域可以点击穿透。
  右键角色弹出独立 LayerOverlay 动作菜单，菜单项与 Electron 桌面版一致（互动、小梵剧场 13 个
  动作、睡觉、更多动作、散步、气泡与大小设置）。需要系统提供 `layer-shell-qt` 以及 Qt WebEngine
  和 WebChannel QML 模块：
  - Debian/Ubuntu：`sudo apt install layer-shell-qt qml6-module-qtwebengine qml6-module-qtwebchannel`
  - 组件包已自带 `layer-shell-qt` 的 QML 插件副本与输入区域插件，缺少 `libLayerShellQtInterface.so.6`
    时组件会自动退回桌面小组件模式，不会留下无法点击的透明全屏窗口。
- **X11**：使用一个全屏、置顶、透明、带输入区域蒙版的工具窗口实现同样的悬浮效果，需要合成器
  支持透明窗口。
- **回退桌面组件模式**：缺少 Layer Shell 模块或输入区域插件时，播放器改为在普通 Plasma 桌面
  小组件内运行；此时角色活动范围限于组件矩形，右键菜单以组件内浮层显示。

交互沿用共享播放器的实现：点击杯子/脸颊/裙子等部位、拖动、对话气泡、13 个剧场动作、爱心邀请、
点击指尖选择落脚点、Shift + 单击选择位置。设置页（组件右键菜单或桌面「编辑模式 → 设置」）可
调整角色大小、散步方式、对话气泡和鼠标停留回应；右键角色菜单中的快捷设置也会即时生效。

已知差异：

- 组件只显示在主屏，位置不跨会话保存（X11/Electron 版会保存位置）。
- 组件没有 Electron 版的系统闲置自动入睡计时与托盘图标；移除组件即可结束。
- 指针跟随与点击依赖 Qt WebEngine 的透明背景与 QWindow 输入蒙版，暂未在真机 Plasma 会话上
  完成全部交互手工回归，详见下方「验证记录」。

## 平台差异

Linux 上的 Electron 桌面版依赖 X11 协议进行窗口定位、全局光标轮询与逐帧点击穿透：

- 在 Wayland 会话且存在 XWayland（`DISPLAY` 非空）时，AppImage/启动脚本/`npm run start:linux`
  会附加 `--ozone-platform=x11`，通过 XWayland 提供与 X11 相同的完整体验。KDE Wayland 默认
  自带 XWayland。
- 纯 Wayland（没有 `DISPLAY`）或显式传入 `--fan-wayland` 时，无法定位顶层窗口或读取全局指针。
  程序会打开一个普通可缩放窗口，加载同一套离线互动页面（`preview.html`），仍可点按全部按钮
  互动，但不再悬浮在桌面上。不会通过提权、全局按键记录或关闭沙箱来模拟系统能力。
- 托盘在 Linux 通过 StatusNotifier/AppIndicator 显示：左键找回，右键或菜单键打开菜单；
  菜单项状态在变更后重新挂载更新。

## 从源码构建

先按根目录[开发指南](../../docs/development.md)准备 Node.js 24、`npm ci --ignore-scripts` 和
Electron 运行时：

```sh
node node_modules/electron/install.js
npm test
npm run build
```

Linux 格式打包（在仓库根目录执行）：

```sh
npm run pack:linux -- --release          # AppImage + deb
npm run pack:linux:appimage -- --release
npm run pack:linux:deb -- --release
npm run pack:linux:plasmoid -- --release # .plasmoid
```

产物写入 `dist/`，每个文件附带 `.sha256` 校验文件；同名的正式包已存在时会停止，不会覆盖。
不加 `--release` 时生成带时间戳和独立配置目录的开发包。

打包依赖：

- `mksquashfs`（`squashfs-tools`）与 `dpkg-deb`（`dpkg`）
- 重新构建 plasmoid 的输入区域插件需要 `g++`、`moc`、`pkg-config` 与 Qt6 开发文件
  （`qt6-base-dev`、`qt6-declarative-dev` 或发行版等价包，提供 `Qt6Core Qt6Gui Qt6Qml`）
- layer-shell QML 插件优先从系统已安装的 `qml6-module-org-kde-layershell` 复制；未安装时会尝试
  `apt-get download qml6-module-org-kde-layershell`（仅 Debian/Ubuntu，非 root）并缓存到
  `~/.cache/xiaofan-pet-linux/`。都不可用时仍可打包，但 Wayland 下会退回桌面组件模式。
- AppImage 运行时首次打包时从 GitHub 下载固定版本并校验 SHA-256，缓存在
  `~/.cache/xiaofan-pet-linux/`；也可用环境变量 `XIAOFAN_APPIMAGE_RUNTIME` 指定本地文件。

常用开发命令：

```sh
npm run start:linux            # 编译并在 Linux 启动 Electron 开发版（需要 X11/XWayland）
npm run test:desktop:linux     # 在真实桌面运行 Electron 自测，成功后输出 ROAM PASS
npm run build:web              # 生成网页预览
npm run build:plasmoid         # 生成 .build/plasmoid/
```

`test:desktop:linux` 需要可用的 X11/XWayland 桌面环境；纯 Wayland 无 XWayland 或没有显示器时
请在有显示服务的机器或虚拟显示器（例如 Xvfb）中运行。测试窗口会短暂出现在桌面上。

## 验证记录（2026-12-22）

环境：Debian 13 (trixie) x86_64，KDE Plasma 6.3.6，Wayland 会话 + XWayland，
Electron 45.7.0，Node.js 24.24.0，Qt 6.8.2。

已执行：

- `npm test`：资源校验、类型检查、方向/步态/转角/行走与 UI 数据检查全部通过
- `npm run build:web`、`npm run build`、`npm run build:plasmoid`：通过
- 一次 Linux X11 桌面自测（`electron .build/app --ozone-platform=x11 --roam-check`）在
  调整主进程前的版本上完整输出 `ROAM PASS`；加入 Linux 托盘重挂与点击穿透分支后的自测在
  真实桌面会话上未完整跑完，未作为通过记录
- `dist/XiaoFan-0.2.8-x86_64.AppImage`：AppImage 运行时 `--appimage-offset` 输出 944632，
  与内置 runtime 长度一致；`unsquashfs` 核对 AppRun、desktop、图标与资源目录
- `dist/XiaoFan-0.2.8-amd64.deb`：`dpkg-deb -I/-x`、`desktop-file-validate`、启动脚本
  `sh -n` 通过；依赖包名在 Debian 13 源中可解析
- `dist/XiaoFan-0.2.8.plasmoid`：zip 内容含元数据、QML、petmask 与 layershell 插件、播放器
  资源和许可证；`qmllint` 对自写 QML 无语法错误

未验证：

- 真实 KDE Plasma 桌面上安装/加载 plasmoid、Layer Shell 窗口、输入蒙版点击穿透、右键菜单与
  WebEngine 透明渲染的端到端手动测试
- AppImage/deb 在全新桌面会话中的完整交互手工回归
- Windows 桌面自测（共享播放器新增了可选的 `__FAN_APP__` 接口与 `window.__FAN_PICK__` 钩子，
  未在 Windows 上回归）

## 回退

- 运行问题：退出程序/移除组件即可；正式版与开发版配置目录独立。
- 源码回退：本平台改动集中在 `platforms/linux/`、`desktop/roam/plasma*.{html,mjs}`、
  `desktop/roam/plasmoid-bridge.mjs`，以及 `main.mjs`、`player.mjs`、`build.mjs`、
  `package.json` 中的带平台判断的小改动；可整体回退该提交，不影响 Windows/Android。
