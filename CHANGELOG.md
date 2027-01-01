# 版本记录

## 2027-01-01 · [v0.3.0](https://github.com/ZXC668293/XiaoFan-Pet/releases/tag/v0.3.0)

- **待机、开屏与退场**：新增短待机随机玩耍（三形态独立动作池）、15 分钟无互动自动入睡、睡梦中头顶 3 只发光粉色小酒杯 3D 环绕旋转、开屏从天而降说「你好」与分时段问候、退出挥手告别动画。
- **三形态深度升级、8 向自由行走与社区 MOD**：
  - 「原版·原作服装」扩展至 **40 段 24fps 透明动画（19 独立姿态）**，支持全屏 8 向自由行走、四斜向巡游，新增酒诡倒扣杯、万魔殿金钥、小酌微醺、吃醋眨眼、享受摸头、举杯比耶、驻唱主唱等。
  - 「丰饶女神」全面重做为 **纯白无骨羽翼 + 无恶魔龙尾 + 白玫瑰遮左眼** 的神圣形态，扩展至 **41 段透明动画（19 独立姿态）**，支持全屏 8 向圣洁浮游、古希腊金竖琴、圣咏主唱、丰饶赐福、捧星赐愿、描绘星轨、轻抿甘露与实时金色圣光。
  - 保留「Q版·小梵」默认形态，新增 [社区换装与资料扩展指南](docs/skins-modding.md)。
- **三形态点歌台与本机自训 P2 原创日语曲**：Windows / Linux 配备双黑兔环抱黑粉菜单与点歌台；使用本机离线 Apache 2.0 `ACE-Step-v1-3.5B` + `Demucs htdemucs_ft` + `Qwen3-TTS-VoiceDesign` 与自训 10,000 步 `DDSP-SVC 6.3` P2 唱模合成 **3 首 100% 原创日语歌曲** 内置进四端点歌台，支持拖入本地音频开唱、节拍律动与说话压低音量 30%。
- **可选 AI 伴聊接口（默认离线关闭）**：新增双黑兔「和小梵聊天」窗口，支持本地 Ollama 与用户自有 HTTPS OpenAI 兼容 API，回复同步桌面气泡并联动动作；切换地址自动清空旧密钥与上下文、非本机限 HTTPS 且禁止跳转、扩展 `lore/` 资料默认关闭、密钥仅经系统 `safeStorage` 加密存储绝不明文落盘。
- **原作 8 款真酒幸运杯、237 句 3 号配音与防裁切气泡**：累计 41 个图鉴动作、101 种情境、237 句中文气泡与日语 3 号配音；「🎲 万魔殿幸运杯」对接《酒鬼女神的酒诡》原作 8 款真酒单（路西法苦艾酒、阿斯莫德杏仁酒、贝尔芬格蜂蜜酒、玛门君度、别西卜波本、撒旦伏特加、9 度地狱生命之水、-3 度醒酒水）；优化多行长气泡窗口边距与防裁切钳制；新增「🧊 递杯冰水醒酒」、高速抛掷回弹与头晕星星、定时讨酒小剧场、全屏防打扰一键隐身（`Ctrl+Shift+H` / 托盘恢复，移除了启动时的隐藏 PowerShell 轮询）与可选系统音乐跟拍摇摆。
- **性能优化、Android 8.0–15 与 iPhone 两步免安装**：优化渲染与命中检测；Android `minSdk` 降至 **26（Android 8.0）** 且保持 `targetSdk = 35`，沿用剧场版正式签名可原地覆盖更新；iPhone 端上线 [GitHub Pages 两步免安装网页版](https://zxc668293.github.io/XiaoFan-Pet/) 与单文件 `.scriptable` 离线直玩版（均含 3 只发光粉色小酒杯 SVG 与暂停原位续播，尚待 iPhone 真机实测）。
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
