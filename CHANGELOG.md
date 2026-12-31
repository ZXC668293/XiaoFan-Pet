# 版本记录

## 2026-12-31 · 0.3.0（本地开发版）

- **待机、开屏与退场**：新增短待机随机玩耍、15 分钟无互动自动入睡、睡梦中头顶 3 只原创矢量小酒杯 3D 环绕旋转、开屏从天而降说「你好」与分时段问候、退出挥手告别动画。
- **三形态换装与外部扩展**：新增「原版·原作服装」「丰饶女神」（含淡金圣洁气泡与隐藏台词）双形态各 8 段 24fps 透明动画，保留「Q版·小梵」默认形态，并支持热加载 `skins/` 目录自定义皮肤。
- **桌面 UI 换新与内置点歌台**：Windows / Linux 新增黑粉黑兔无边框 HTML 右键菜单（支持一键切回经典菜单）；新增黑粉内置点歌台，支持本地音频导入、WebAudio 节拍律动与说话时自动压低背景音量 30%；内置小梵原唱槽位标注「08 制作中」。
- **12 个新动作与 53 句新配音**：累计 41 个图鉴动作、86 种情境、218 句中文气泡与日语 3 号合成配音（Breeze Blue 仅限个人非商业体验）。
- **趣味玩法与防打扰**：新增高速度抛掷回弹与头晕星星、定时讨酒小剧场（含每日杯数阶梯与「梵诡」退出彩蛋）、Windows 全屏游戏/视频自动隐藏、可选 Windows 系统音频节拍晃动。
- **性能优化与 Android 8.0+ 向下兼容**：移除 `willReadFrequently`、增加同帧跳过/DPR 限幅/位图缓存与鼠标脏检查；Android `minSdk` 降至 **26（Android 8.0）** 且保持 `targetSdk = 35`（无隐藏 API 反射），API 26–32 使用紧凑可拖悬浮窗，API 33+ 优化 4 行合并触摸区域；iPhone 口袋剧场扩展至 5 组 40 个动作。
- **健康提示**：饮酒为角色设定，未成年人请勿饮酒。

## 2026-12-26 · 0.2.9

- Windows 与 Android 剧场版新增两组 16 个动作。60 种情境对应 165 条原创日语合成配音，首次运行默认关闭。安卓记住配音开关。
- 增加手动检查与可选每日更新提示。Windows 将新版放入独立目录。安卓保留剧场版签名，由用户确认安装。
- iPhone 口袋剧场提供 4 组 32 个互动动作，通过 Scriptable 单独分发。Linux 同步共享播放器，本轮未发布 Linux 安装包。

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
