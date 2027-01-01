# 小梵桌宠 · 版权与许可

Copyright (C) 2026 ZXC668293 and XiaoFan-Pet contributors

## 程序

本项目的原创程序代码、构建工具和测试按 **GNU 通用公共许可证第 3 版（GPL-3.0-only）** 发布。可以运行、研究、修改、复制和再发布，可以商用。无需向维护者申请许可。请遵守随附的 [GPLv3 英文原文](https://www.gnu.org/licenses/gpl-3.0.html)。仓库根目录的 `LICENSE` 和开发包的 `COPYING` 均为该协议全文。

发布受 GPLv3 覆盖的修改版时，请保留适用的版权声明和许可文本，标明修改及日期，并按 GPLv3 授权。对外提供可执行版本时，请依照第 6 条向接收者提供或使其能够取得相应版本的完整对应源码，包括构建所需的脚本。仅在本地修改使用，无需把修改上传到 GitHub。

程序按现状提供，在适用法律允许的范围内不作任何保证，包括适销性或特定用途适用性的保证。以上说明便于阅读，许可条件以 GPLv3 原文为准。

- 源码和构建说明　https://github.com/ZXC668293/XiaoFan-Pet
- 发行记录　https://github.com/ZXC668293/XiaoFan-Pet/releases

## 角色与素材

小梵桌宠为《酒鬼女神的酒诡》非官方二次创作。仓库已包含复现桌宠所需的运行资源。程序的 GPLv3 授权不代表维护者拥有或能再许可原作的角色、商标和美术等权利。角色动画、图片、图标、演示视频与其他非代码素材不在程序代码的许可范围内。涉及原作内容的使用请查阅[原作二创指南](https://alliance-arts.co.jp/zh-CN/news-detail/2795/)。部分动画使用 Gemini、Nano Banana 与可灵 AI 制作。

> 提示：作品中的碰杯、讨酒与微醺表现仅为角色设定与趣味演出，**未成年人请勿饮酒**。

部分互动玩法设计（全屏防打扰、抛掷回弹、定时讨酒、退场告别与系统音乐节拍晃动）受 MIT 开源项目 [NagasakiS0y0/pukeygoddess-pet](https://github.com/NagasakiS0y0/pukeygoddess-pet) 启发，程序与美术均在本项目中独立实现，未复用对方代码或素材。Android 8.0–12 输入流读取兼容性参考了社区 Issue #9 的改进建议。

欢迎在二创介绍中注明「小梵桌宠」及项目链接。此项致谢是自愿的，不给 GPLv3 增加条件。

## 第三方组件

依赖项及随运行时提供的第三方组件遵循各自许可证。开发包根目录的 `LICENSE` 和 `LICENSES.chromium.html` 分别保留 Electron 和 Chromium 相关声明，`COPYING` 为小梵桌宠的程序许可。重新打包时请保留适用的第三方声明。

Linux 分发包还包含：

- AppImage type2 runtime（https://github.com/AppImage/type2-runtime ，MIT License，Copyright probonopd），仅作为 AppImage 可执行文件的运行器，构建时固定版本并校验 SHA-256。
- Plasma 组件随附的 layer-shell-qt QML 插件副本（LGPL-3.0-only OR LGPL-3.0-or-later OR KDE Accepted LGPL）与许可文本，详见 `platforms/linux/plasmoid/THIRD_PARTY_NOTICES.md`。输入蒙版插件 `libpetmask.so` 由本仓库源码构建，采用 GPL-3.0-only。

## 可选的日语合成语音与内置自训原创歌曲

- **动作语音**：动作对白配音使用 Breeze Blue 通过原创文字设计的日语声线，未使用游戏录音或真人参考音频。该批输出由免费方案生成，按[服务条款第 5.d 条](https://breezeblue.ai/zh/legal/terms)仅用于个人、非商业用途。本项目为个人免费同人作品。请勿将这些音频用于广告、变现或付费内容。音频不适用程序的 GPLv3 许可，程序代码的使用权不受此限。
- **点歌台内置原创歌曲（`assets/songs/`）**：点歌台内置的 3 首日语原创歌曲（作词均在本项目中 100% 原创制作，不含任何受版权保护的商业歌曲）使用开源音乐基础模型 **ACE-Step-v1-3.5B**（Apache 2.0 许可）离线编曲与生成导唱、经开源人声分离模型 **Demucs** 分离伴奏与干声后，由本机离线开源模型 **Qwen3-TTS-12Hz-1.7B-VoiceDesign**（Apache 2.0 许可，纯自然语言捏制原创声线，零游戏原声与真人克隆）构建 360 条高能/自然/轻柔平衡语料并在本机独立训练的 **DDSP-SVC 6.3（10,000 步）** 专属声模演唱合成，仅供本项目非商业同人体验。
- **可选 AI 伴聊与隐私说明**：AI 伴聊功能默认完全关闭且启动时不发起任何网络请求。仅当用户主动填写本地 Ollama 或自有 HTTPS OpenAI 兼容服务并点击发送时，才会将当前对话与已手动勾选的资料发往用户指定的服务；程序不内置任何 API 密钥，也不向第三方收集数据。

公开源码可构建静音版。需要核对原版语音时，请参照[开发指南](docs/development.md)从对应发行包恢复已校验的音频文件。
