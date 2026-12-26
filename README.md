# 小梵桌宠 · 小梵剧场

> **Linux 0.2.9 开发分支**　[构建与实机复核](platforms/linux/README.md) · [配音导入](docs/development.md#可选配音) · [各平台公开版本](https://github.com/ZXC668293/XiaoFan-Pet/releases)。下文保留 0.2.8 的使用说明。

今晚，小梵把钢琴搬到了你的桌面。右键点她，打开「小梵剧场」，看她用气泡报幕，再让她画一片星空。

**[下载 Windows 版 v0.2.8](https://github.com/ZXC668293/XiaoFan-Pet/releases/download/v0.2.8/XiaoFan-0.2.8-Win64.zip)　·　[61 秒看完 13 个新动作](https://github.com/ZXC668293/XiaoFan-Pet/releases/download/v0.2.8/XiaoFan-0.2.8-Preview.mp4)　·　[历史版本](https://github.com/ZXC668293/XiaoFan-Pet/releases)**

**[下载 Android 13 及以上版本](https://github.com/ZXC668293/XiaoFan-Pet/releases/download/v0.2.8/XiaoFan-0.2.8-android.4.apk)　·　[APK 校验清单](https://github.com/ZXC668293/XiaoFan-Pet/releases/download/v0.2.8/SHA256SUMS.txt)　·　[Android 源码与构建说明](https://github.com/ZXC668293/XiaoFan-Pet/tree/android-dev/platforms/android)**

Windows x64 免安装版 v0.2.8 · Android 13 及以上 v0.2.8（独立安装）· 离线运行 · 中文气泡，无语音

**[程序源码 · GNU GPLv3](LICENSE)　·　[从零构建](docs/development.md)　·　[项目架构](docs/architecture.md)　·　[参与开发](CONTRIBUTING.md)**

电脑请选择 Windows 压缩包，手机请选择 Android APK。Linux 提供 AppImage、deb 与 KDE Plasma 6 组件（`.plasmoid`），构建与使用说明见 [Linux 版说明](platforms/linux/README.md)。Windows 源码在 `main`，Android 工程在 `android-dev`，Linux 适配在 `linux-dev` 的 `platforms/linux/`。开发分支可能包含尚未打包的改动。

## 二创请注明出处

欢迎在作品简介、视频片尾或项目 README 中附上项目名称和链接，方便大家找到原项目。这是对创作者的邀请，不额外限制 GPLv3 授予的权利。

> 本作品使用了「小梵桌宠」的内容 · <https://github.com/ZXC668293/XiaoFan-Pet>

## 手机上怎么玩

1. 在 Android 13 或更高版本的手机上安装 [小梵桌宠·剧场](https://github.com/ZXC668293/XiaoFan-Pet/releases/download/v0.2.8/XiaoFan-0.2.8-android.4.apk)。这是独立安装的新版，旧版可以保留。打开「菜单 → 动作」，前 13 项就是新表演。只在应用里玩可选「其他方式 → 仅在应用内」。
2. 想让小梵陪你切换应用，打开侧边菜单里的「设置」。普通悬浮需要允许「显示在其他应用上层」，角色略微透明。无障碍悬浮需要主动开启「小梵桌宠·剧场悬浮服务」，角色保持不透明。任选一种即可。
3. 只想在应用里见到她，可以关闭「始终悬浮在最上层」。想结束使用，选择「退出桌宠」。

剧场版与[旧版安卓桌宠](https://github.com/ZXC668293/XiaoFan-Pet/releases/tag/v0.2.7)的设置和权限相互独立。开启剧场版悬浮前，建议先退出旧版。安卓已通过构建、签名和页面模拟检查，尚未验证真机表现。

## 在 Windows 上第一次见面

1. 从上方的 Windows 下载入口获取 **`XiaoFan-0.2.8-Win64.zip`**（约 289 MiB）。在 [GitHub 版本页](https://github.com/ZXC668293/XiaoFan-Pet/releases/tag/v0.2.8) 选择这个文件，跳过自动生成的 Source code 压缩包。
2. 升级时先退出旧版。**完整解压到新文件夹**，打开解压后的文件夹，双击 **`小梵桌宠.exe`**。请把同目录的文件留在一起。
3. 等小梵站稳，点杯子、摸头，或者右键打开菜单。想把她挪开，按住拖动，松手就能放下。

Windows 程序未签名。可用 [SHA-256 清单](https://github.com/ZXC668293/XiaoFan-Pet/releases/download/v0.2.8/SHA256SUMS.txt) 核对程序包和演示视频。[夸克网盘](https://pan.quark.cn/s/66fb6f051b28) 保留以往的下载入口。

## 小梵剧场 · 13 个新动作

右键小梵，点「小梵剧场」。选一个动作，她演完会自己回到待机。钢琴是无声动画，星空和小箭头也只在动画里出现，不会修改壁纸或移动鼠标。

- **微醺时刻**　歪头敬你一杯、闭眼回味、吓一跳、单脚站稳、突然回神。
- **桌面小剧场**　钢琴独奏、爱心招手、画一片星空、转身赌气、眨眼暗号、蹭蹭冒心、小跳急刹、抓住小箭头。

![小梵桌宠 v0.2.7 碰杯版。轻点杯子，等她递出时再点杯沿。还有戳脸、指路、偷笑、保密手势、挥手和爱心邀请。](XiaoFan.png)

## 碰杯和日常互动

| 想看什么 | 可以这样试 |
| --- | --- |
| 碰个杯 | 点小梵手里的杯子，等她递过来时再点杯沿。也能右键选「和小梵碰杯」。故意让她等一会儿，看看她会说什么。 |
| 戳戳脸颊 | 轻点画面右侧、红眼下方的小腮红。 |
| 看那边 | 右键选「更多动作 → 看那边」，点她伸出的指尖，再点主屏上的落脚点。按 Esc 可取消。 |
| 嘘，替我保密 | 右键选「更多动作 → 嘘，替我保密」。她待机时关掉气泡，也会做这个手势。 |
| 被夸后偷笑 | 右键选「更多动作 → 夸夸她」，看看她还想让你夸几句。 |
| 明天见 | 在「更多动作」里选「明天见」。她会挥手、鞠躬，然后留下来陪你。 |

小梵现在会在 39 种情境里用 94 句中文短句回应你。气泡会跟着她走，几秒后自己消失，不挡鼠标。右键取消「显示对话气泡」就能安静陪伴，下次启动也会记住。

## 还有这些小秘密

- **再摸一次。** 摸头动作结束后，12 秒内再摸一次。点她的裙子可以小酌，30 秒内喝完两次还有另一种反应。
- **接住她的心。** 点胸前的铃铛，再点她送出的爱心。把鼠标移到「不需要」上，留意四周。按 Esc、点右键或点 × 可以取消邀请。
- **换个位置。** 按住 Shift 点小梵，再点主屏上的目标。途中可以改道，也能右键开启沿任务栏散步或桌面自由散步。
- **困了就睡。** 电脑空闲三分钟后她会自动睡着，恢复操作时醒来。右键可以调整睡眠设置。
- **找回与退出。** 在 Windows 任务栏通知区域找小梵头像。左键找回她，右键打开退出菜单。

## v0.2.7 的内存测试记录

v0.2.7 减少了切换动作时保留的视频和行走图集，修复了部分 Windows 缩放设置下反复移动会让透明窗口越变越大的问题。

在同一台 Windows 11 电脑、150% 显示缩放、标准大小下，连续六轮混合动作的进程组独占内存采样峰值从 317.6 MiB 降到 101.5 MiB，约下降 68%。打开爱心邀请等额外窗口时占用会更高。不同电脑和任务管理器显示的数值会有差异。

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

开发版的设置和正式版分开保存。`npm run pack:win` 生成 Windows 开发包。完整命令、故障排查和回归清单见[开发指南](docs/development.md)。

## 参与开发

- [项目架构](docs/architecture.md)介绍了 Electron 窗口、Canvas 2D 绘制、透明动画和点击判定。
- [协作规范](CONTRIBUTING.md)列出开发分支和合入流程。参与手机端开发请阅读 [Android 开发指南](https://github.com/ZXC668293/XiaoFan-Pet/tree/android-dev/platforms/android)。Linux 三种分发形式的构建说明见 [Linux 版](platforms/linux/README.md)，平台计划见[跨平台计划](docs/platforms.md)。
- [版本记录](CHANGELOG.md)和[发行页](https://github.com/ZXC668293/XiaoFan-Pet/releases)列明版本范围。历史发行标签保持不变，请根据平台选择源码分支。

## 许可

本项目原创程序采用 [GNU General Public License v3.0 only](LICENSE)（`GPL-3.0-only`）。你可以使用、修改、再发布和商用，无须事先向维护者申请。分发程序及其修改版时须遵守 GPLv3，提供相应的完整源码或符合协议的获取方式。角色和非代码素材、第三方组件的权利见[版权与素材说明](COPYRIGHT.md)。

---

本作品为《酒鬼女神的酒诡》的非官方二次创作，与原作开发商及发行商无隶属关系。部分动画由 Gemini 和可灵 AI 生成。素材使用请遵守[原作二创指南](https://alliance-arts.co.jp/zh-CN/news-detail/2795/)，本页不授予原作相关权利。
