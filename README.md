# 小梵桌宠 · 小梵剧场

> **当前发布状态说明**：GitHub 公开最新正式版仍为 **[v0.2.9](https://github.com/ZXC668293/XiaoFan-Pet/releases/tag/v0.2.9)**（[下载 Windows x64](https://github.com/ZXC668293/XiaoFan-Pet/releases/download/v0.2.9/XiaoFan-0.2.9-Win64.zip) · [下载 Android 0.2.9](https://github.com/ZXC668293/XiaoFan-Pet/releases/download/v0.2.9/XiaoFan-0.2.9-android.8.apk) · [0.2.9 校验文件](https://github.com/ZXC668293/XiaoFan-Pet/releases/download/v0.2.9/SHA256SUMS.txt) · [历史发行页](https://github.com/ZXC668293/XiaoFan-Pet/releases)）。下文 `0.3.1`（安卓构建号 `10`）为**本地开发修订候选版**，暂未在 GitHub Releases 发布安装包，请勿把尚未发布的版本直链当作可下载入口。

## 0.3.1 候选版（本地修订中，待复测验收）

**[公开正式版 v0.2.9](https://github.com/ZXC668293/XiaoFan-Pet/releases/tag/v0.2.9)　·　[iPhone 口袋剧场在线体验](https://zxc668293.github.io/XiaoFan-Pet/)　·　[历史版本列表](https://github.com/ZXC668293/XiaoFan-Pet/releases)　·　[本地修订说明](CHANGELOG.md)**

- **待机与开屏退场**：新增短待机随机玩耍（三形态独立动作池）、15 分钟无互动自动入睡、睡梦中头顶三只发光粉色小酒杯 3D 环绕旋转（三形态校准头顶锚点）、开屏从天而降说「你好」与分时段问候、以及平滑挥手退场动画。
- **三形态深度换装、8 向自由行走与社区 MOD 扩展**：保留默认「Q版·小梵」，扩充「原版·原作服装」（40 段原作酒馆微醺动作，含 8 向自由行走、酒诡倒扣杯、万魔殿金钥、仰头小酌、微醺摇晃、叉腰吃醋、眨眼暗号、享受摸头、举杯比耶与驻唱主唱）与「丰饶女神」（纯白无骨羽翼、无恶魔龙尾、白玫瑰遮左眼，41 段圣洁动作，含 8 向圣洁浮游、古希腊金竖琴、圣咏主唱、丰饶赐福、捧星赐愿、描绘星轨、羽翼怀抱、轻抿甘露与垂首受抚）。Windows 与 Android 菜单按当前形态同步更新动作名、缩略图（`skins/*/gallery.webp`）与点歌台风格，隐藏无对应表演的选项并过滤随机轮换，切回 Q 版后完整恢复。支持热加载 `skins/` 目录自定义换装，详见 [社区换装与资料扩展指南](docs/skins-modding.md)。
- **三形态点歌台与本机离线自训原创曲**：Windows 配备双黑兔环抱黑粉点歌台与右键菜单（支持切回经典菜单），Android 端内置「点歌」分页。内置 3 首由本机离线开源模型（`ACE-Step-v1-3.5B` 乐队编曲 + `Demucs htdemucs_ft` 净轨 + `Qwen3-TTS-VoiceDesign` 与自训 `DDSP-SVC 6.3` P2 唱模）制作的原创日语歌曲（仅供个人非商业体验，见 [COPYRIGHT.md](COPYRIGHT.md)）。Windows 支持把本地音频拖到小梵身上开唱与 WebAudio 节拍律动；Android 端支持内置歌单播放（分段加载 + 失败显式提示与重试）与通过系统文件选择器（SAF）单次导入本机音频（不申请全盘存储权限、不上传、退出清理临时缓存）。
- **可选 AI 伴聊接口（仅 Windows 桌面端 · 默认离线关闭）**：内置小梵角色档案（随形态、时段、碰杯次数与点歌状态动态联动），支持接入本机 Ollama（`http://127.0.0.1:11434/v1`）或用户自有 HTTPS OpenAI 兼容 API，回复同步桌面气泡并联动动作。**切换服务隐私保护**：预设切换与手动修改接口地址都会立即清空未保存的输入密钥、取消扩展 `lore/` 资料共享、明确显示新接收方并要求重新单独授权；主进程二次校验服务归属并丢弃迟到的过期响应，密钥仅经系统 `safeStorage` 加密存储，不明文落盘。
- **原作酒单幸运杯、237 句 3 号配音与防裁切气泡**：累计 41 个精选图鉴动作、101 种情境、237 句中文台词与日语 3 号配音（语音首次默认关闭，按需开启）；「🎲 万魔殿幸运杯」对接《酒鬼女神的酒诡》原作 8 款酒水（路西法苦艾酒、阿斯莫德杏仁酒、贝尔芬格蜂蜜酒、玛门君度、别西卜波本、撒旦伏特加、9 度地狱生命之水、-3 度醒酒水），并优化多行气泡防裁切。
- **一键隐身与各平台真实范围**：
  - **Windows x64**：新增「🧊 递杯冰水醒酒」、高速抛掷回弹与头晕星星、定时讨酒小剧场、可选系统音乐跟拍摇摆；全屏防打扰快捷键 `Ctrl+Shift+H`（已移除启动时的全屏 PowerShell 轮询，并检测快捷键占用）可同时隐藏桌宠、菜单、聊天框与点歌台，恢复时仅按不抢焦点方式还原此前可见且仍存在的窗口。
  - **Android 剧场版**：最低系统要求已降至 **Android 8.0（API 26）**，目标版本为 **Android 15（targetSdk 35）**。历史实机已测 **Android 15**（0.2.7–0.2.8 应用内与无障碍穿透）及 **Android 17**（0.2.9 构建 8 → 0.3.0 构建 9 同签升级与应用内复测）；**Android 8.0–14 真机与 0.3.1 新特性仍待真机实测**。详见 [Android 说明](platforms/android/README.md)。
  - **iPhone 口袋剧场（体验版）**：提供 [Safari 在线两步添主屏体验页](https://zxc668293.github.io/XiaoFan-Pet/) 与 [Scriptable 离线脚本](platforms/ios/README.md)（非系统桌面悬浮，含 40 动作、40 语音、3 只发光粉色小酒杯 SVG 与暂停续播），**尚待 iPhone 真机实测**。
  - **Linux 适配（仅源码）**：[Linux 适配](platforms/linux/README.md) 保留在源码中供开发者自行构建，**本轮不作为已发布安装包对外宣传**。
- **健康提示**：桌宠中的饮酒与碰杯仅为角色设定，**未成年人请勿饮酒**。

## 当前公开正式版 · v0.2.9

**[下载 Windows x64 (0.2.9)](https://github.com/ZXC668293/XiaoFan-Pet/releases/download/v0.2.9/XiaoFan-0.2.9-Win64.zip)　·　[下载 Android (0.2.9 / API 33+)](https://github.com/ZXC668293/XiaoFan-Pet/releases/download/v0.2.9/XiaoFan-0.2.9-android.8.apk)　·　[0.2.9 校验文件](https://github.com/ZXC668293/XiaoFan-Pet/releases/download/v0.2.9/SHA256SUMS.txt)　·　[历史版本](https://github.com/ZXC668293/XiaoFan-Pet/releases)**

已公开发布的 v0.2.9 详见 [0.2.9 改动与验收](docs/0.2.9.md)。本项目是个人免费同人作品，Breeze Blue 生成的合成配音及本机离线自训原创曲均仅供个人非商业体验，程序源码按 GNU GPLv3 开源，详见 [许可与素材说明](COPYRIGHT.md)。

**[程序源码 · GNU GPLv3](LICENSE)　·　[从零构建](docs/development.md)　·　[项目架构](docs/architecture.md)　·　[参与开发](CONTRIBUTING.md)**

## 二创请注明出处

欢迎在作品简介、视频片尾或项目 README 中附上项目名称和链接，方便大家找到原项目。这是对创作者的邀请，不额外限制 GPLv3 授予的权利。

> 本作品使用了「小梵桌宠」的内容 · <https://github.com/ZXC668293/XiaoFan-Pet>

## 手机上怎么玩（Android）

1. 当前公开正式安装包请前往 [GitHub 发行页](https://github.com/ZXC668293/XiaoFan-Pet/releases) 获取最新已发布 APK（当前公开为 v0.2.9，需 Android 13 及以上；0.3.1 候选版已将最低要求降至 **Android 8.0 / API 26**，待复测验收后另行发布）。正式剧场版沿用 `dev.xiaofan.pet.theatre` 应用 ID 与同一发布签名，已安装 0.2.8 / 0.2.9 剧场版时可保留数据原地更新。
2. 打开「菜单 → 动作 / 点歌 / 设置」可体验三形态换装、内置歌单与本机单次导入歌曲、幸运杯与全动作；只在应用里玩可选「其他方式 → 仅在应用内」。
3. 想让小梵陪你切换应用，打开侧边菜单里的「设置」：普通悬浮需要允许「显示在其他应用上层」（Android 12+ 略微透明以配合系统穿透要求）；无障碍悬浮需要主动开启「小梵桌宠·剧场悬浮服务」，角色保持不透明。任选一种即可；只想在应用里见到她可关闭「始终悬浮在最上层」。想结束使用，选择「退出桌宠」。

剧场版与[旧版安卓桌宠（0.2.7）](https://github.com/ZXC668293/XiaoFan-Pet/releases/tag/v0.2.7)的设置和权限相互独立。更多系统要求、权限边界与实机测试记录见 [Android 版说明](platforms/android/README.md)。

## 在 Windows 上第一次见面

1. 前往 [GitHub 发行页](https://github.com/ZXC668293/XiaoFan-Pet/releases) 下载最新公开正式版 Windows 压缩包（当前公开为 `XiaoFan-0.2.9-Win64.zip`，跳过自动生成的 Source code 压缩包；0.3.1 候选版暂仅限本地构建验收）。
2. 升级时先退出旧版。**完整解压到新文件夹**，打开解压后的文件夹，双击 **`小梵桌宠.exe`**（开发包为 `小梵桌宠-Dev.exe`）。请把同目录的文件留在一起。
3. 等小梵站稳，点杯子、摸头，或者右键打开双黑兔菜单。想把她挪开，按住拖动，松手就能放下。

Windows 程序未签名，下载正式版后请用同发行页附带的 `SHA256SUMS.txt` 核对哈希。[夸克网盘](https://pan.quark.cn/s/66fb6f051b28) 保留国内下载入口（以公开版本为准）。

## 小梵剧场 · 精选动作

右键小梵（或在 Android 打开「菜单 → 动作」），可体验**舞台演出**、**桌面把戏**、**奇遇时刻**与**小梵剧场**四大分组（Q 版共 41 个图鉴动作；原版与丰饶女神仅显示各自支持的对应动作与专属缩略图）。动画道具仅在画面内呈现，不会修改壁纸或劫持鼠标。

![小梵桌宠界面预览。轻点杯子、摸头、戳脸、送心与多形态互动。](XiaoFan.png)

## 碰杯和日常互动

| 想看什么 | 可以这样试 |
| --- | --- |
| 碰个杯 / 丰饶赐福 | Q 版与原版点小梵手里的杯子，或在菜单选「和小梵碰杯 / 举杯敬酒」；丰饶女神形态提供「丰饶赐福」。 |
| 戳戳脸颊 | 轻点画面右侧、红眼下方的小腮红（或在「更多动作」触发）。 |
| 看那边 | Q 版右键选「更多动作 → 看那边」，点她伸出的指尖，再点主屏上的落脚点。按 Esc 可取消。 |
| 嘘，替我保密 | Q 版与原版右键选「更多动作 → 嘘，替我保密」。Q 版待机时关掉气泡也会做这个手势。 |
| 万魔殿幸运杯 | 在菜单点「🎲 万魔殿幸运杯」，从原作 8 款经典饮品中随机抽取互动。 |
| 明天见 | 在「更多动作」里选「明天见 / 圣光挥手」。 |

0.3.1 候选版内置 **101 种情境、237 句中文短句**（有声包同步配套 237 句 3 号日语配音，默认关闭）。气泡会跟着她走，自动避让窗口边缘防裁切，几秒后消失、不挡鼠标。右键取消「显示对话气泡」就能安静陪伴，下次启动也会记住。

## 还有这些小秘密

- **再摸一次。** 摸头动作结束后，12 秒内再摸一次。点她的裙子可以小酌，30 秒内喝完两次还有微醺反应。
- **接住她的心。** 点胸前的铃铛，再点她送出的爱心。把鼠标移到「不需要」上，留意四周。按 Esc、点右键或点 × 可以取消邀请。
- **换个位置。** 按住 Shift 点小梵，再点主屏上的目标；也可开启沿任务栏散步或桌面自由散步（Q 版、原版、丰饶女神三形态均支持全向 2D 行走与行走配音）。
- **困了就睡。** 电脑空闲三分钟或 15 分钟无互动后她会自动睡着（头顶三只发光粉色小酒杯环绕），恢复操作或点击即可醒来。
- **一键隐身与找回退出。** Windows 端按 `Ctrl+Shift+H` 可同时隐藏桌宠、菜单、聊天框与点歌台，再按或左键通知区域托盘图标即可不抢焦点恢复；右键托盘图标可打开退出菜单。

## v0.2.7 的内存测试记录

v0.2.7 减少了切换动作时保留的视频和行走图集，修复了部分 Windows 缩放设置下反复移动会让透明窗口越变越大的问题。在同一台 Windows 11 电脑、150% 显示缩放、标准大小下，连续六轮混合动作的进程组独占内存采样峰值从 317.6 MiB 降到 101.5 MiB，约下降 68%。打开额外窗口时占用会更高，不同电脑与任务管理器显示的数值会有差异。

## 从源码运行 Windows 和网页预览

需要 Git、Node.js 22.12 或更高版本，推荐 Node.js 24 LTS 和 npm 11。请在新的目录操作。

```sh
git clone https://github.com/ZXC668293/XiaoFan-Pet.git
cd XiaoFan-Pet
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run build:web
```

打开 `.build/web/index.html` 可以体验离线交互预览。在 Windows x64 上要启动桌面开发版，继续执行以下命令。

```sh
node node_modules/electron/install.js
npm start
```

开发版的设置和正式版分开保存。`npm run pack:win` 生成 Windows 开发包。完整命令、故障排查和回归清单见 [开发指南](docs/development.md)。

## 参与开发

- [项目架构](docs/architecture.md) 介绍了 Electron 窗口、Canvas 2D 绘制、透明动画和点击判定。
- [协作规范](CONTRIBUTING.md) 列出开发分支和合入流程。参与手机端开发请阅读 [Android 开发指南](platforms/android/README.md)。Linux 三种分发形式的构建说明见 [Linux 版](platforms/linux/README.md)，平台计划见 [跨平台计划](docs/platforms.md)。
- [版本记录](CHANGELOG.md) 和 [发行页](https://github.com/ZXC668293/XiaoFan-Pet/releases) 列明版本范围。历史发行标签保持不变，请根据平台选择源码分支。

## 社区衍生项目

[小梵桌宠 · AI 对话版（Windows）](https://github.com/DSH130/XiaoFan-Pet/tree/ai-update) 由 DSH130 独立开发和维护，支持接入 AI 服务与小梵聊天。使用说明和问题反馈请前往作者仓库。

> 试用提醒：该版本可能与原版共用本机设置。试用前请先退出原版并备份设置。

## 许可

本项目原创程序采用 [GNU General Public License v3.0 only](LICENSE)（`GPL-3.0-only`）。你可以使用、修改、再发布和商用，无须事先向维护者申请。分发程序及其修改版时须遵守 GPLv3，提供相应的完整源码或符合协议的获取方式。角色和非代码素材、第三方组件的权利见 [版权与素材说明](COPYRIGHT.md)。

---

本作品为《酒鬼女神的酒诡》的非官方二次创作，与原作开发商及发行商无隶属关系。部分动画由 AI 辅助制作。素材使用请遵守 [原作二创指南](https://alliance-arts.co.jp/zh-CN/news-detail/2795/)，本页不授予原作相关权利。
