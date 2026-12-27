# 小梵桌宠 · 版权与许可

Copyright (C) 2026 ZXC668293 and XiaoFan-Pet contributors

## 程序

本项目的原创程序代码、构建工具和测试按 **GNU 通用公共许可证第 3 版（GPL-3.0-only）** 发布。可以运行、研究、修改、复制和再发布，可以商用。无需向维护者申请许可。请遵守随附的 [GPLv3 英文原文](https://www.gnu.org/licenses/gpl-3.0.html)。仓库根目录的 `LICENSE` 和开发包的 `COPYING` 均为该协议全文。

发布受 GPLv3 覆盖的修改版时，请保留适用的版权声明和许可文本，标明修改及日期，并按 GPLv3 授权。对外提供可执行版本时，请依照第 6 条向接收者提供或使其能够取得相应版本的完整对应源码，包括构建所需的脚本。仅在本地修改使用，无需把修改上传到 GitHub。

程序按现状提供，在适用法律允许的范围内不作任何保证，包括适销性或特定用途适用性的保证。以上说明便于阅读，许可条件以 GPLv3 原文为准。

- 官方源码和构建说明　https://github.com/ZXC668293/XiaoFan-Pet
- 官方发行记录　https://github.com/ZXC668293/XiaoFan-Pet/releases

## 本修改版（0.4.9-xuyuan）

本仓库是 ZXC668293/XiaoFan-Pet v0.2.9 的非官方修改版，合并了 0.4.7-AI 分支及 0.4.9-xuyuan 发布包中的 AI 对话、人物设定、主动搭话、真实互动感、本地 HTTP API、自定义右键面板和官方 0.2.9 的动作/语音资源。修改日期：2026-12-27。完整的官方 TypeScript 源码保留在 `desktop/roam/`，发布包实际使用的运行时代码在 `desktop/xuyuan/`；后者中的 `main.cjs`、`player.js` 是从发行包回收的合并/压缩 JavaScript，并非 TypeScript 重构稿。修改部分的版权归各自作者所有；未单独署名的部分沿用上游声明。0.4.9-xuyuan 的修改按 GPL-3.0-only 发布，不改变上游原创程序、角色素材、语音和第三方组件的原授权边界。

对外分发本修改版的可执行文件时，请同时提供本仓库或等效的完整对应源码、构建脚本和许可说明，并保留上游与第三方的版权声明。

## 角色与素材

小梵桌宠为《酒鬼女神的酒诡》非官方二次创作。仓库已包含复现桌宠所需的运行资源。程序的 GPLv3 授权不代表维护者拥有或能再许可原作的角色、商标和美术等权利。角色动画、图片、图标、演示视频与其他非代码素材不在程序代码的许可范围内。涉及原作内容的使用请查阅[原作二创指南](https://alliance-arts.co.jp/zh-CN/news-detail/2795/)。部分动画使用 Gemini 与可灵 AI 制作。

欢迎在二创介绍中注明「小梵桌宠」及项目链接。此项致谢是自愿的，不给 GPLv3 增加条件。

## 第三方组件

依赖项及随运行时提供的第三方组件遵循各自许可证。开发包根目录的 `LICENSE` 和 `LICENSES.chromium.html` 分别保留 Electron 和 Chromium 相关声明，`COPYING` 为小梵桌宠的程序许可。重新打包时请保留适用的第三方声明。

Linux 分发包还包含：

- AppImage type2 runtime（https://github.com/AppImage/type2-runtime ，MIT License，Copyright probonopd），仅作为 AppImage 可执行文件的运行器，构建时固定版本并校验 SHA-256。
- Plasma 组件随附的 layer-shell-qt QML 插件副本（LGPL-3.0-only OR LGPL-3.0-or-later OR KDE Accepted LGPL）与许可文本，详见 `platforms/linux/plasmoid/THIRD_PARTY_NOTICES.md`。输入蒙版插件 `libpetmask.so` 由本仓库源码构建，采用 GPL-3.0-only。

## 可选的日语合成语音

配音使用 Breeze Blue 通过原创文字设计的日语声线，未使用游戏录音或真人参考音频。该批输出由免费方案生成，按[服务条款第 5.d 条](https://breezeblue.ai/zh/legal/terms)仅用于个人、非商业用途。本项目为个人免费同人作品。请勿将这些音频用于广告、变现或付费内容。音频不适用程序的 GPLv3 许可，程序代码的使用权不受此限。

公开源码可构建静音版。需要核对原版语音时，可参照[开发指南](docs/development.md)从对应发行包恢复已校验的音频文件。0.4.9-xuyuan 源码包的 `assets/voices/` 已随包保存 165 个 v3 音频和校验清单，均来自官方 0.2.9 发行包；它们默认不播放，`assets/voices/manifest.json` 可核对每个文件的 SHA-256。若向上游或公开仓库提交，请先确认目标仓库是否接受这批仅限个人非商业使用的音频。
