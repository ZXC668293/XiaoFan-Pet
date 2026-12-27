# 小梵桌宠 · 碰杯（0.4.9-xuyuan 完整源码）

> 本作品使用了「小梵桌宠」的内容 · <https://github.com/ZXC668293/XiaoFan-Pet>
>
> 非官方修改版，基于 **ZXC668293/XiaoFan-Pet v0.2.9** 的完整 TypeScript 工程修改；角色与素材版权见 [COPYRIGHT.md](COPYRIGHT.md)，程序许可见 [LICENSE](LICENSE)（GPL-3.0-only）。

这是 Windows 桌面宠物「小梵桌宠 · 碰杯」**0.4.9-xuyuan** 的可构建源码包，不是只含文档的运行快照。它保留了上游完整的 `desktop/`、`character/`、`tools/`、`platforms/`、`assets/` 工程，并收回了发布包 `XiaoFan-0.4.9-xuyuan-Win64.zip` 实际使用的 AI 运行时源码。

## 相对上游改了什么

0.4.9-xuyuan 以官方 0.2.9 为基线，合入 0.4.7-AI 分支的能力与官方 0.2.9 的新动作、语音：

- AI 对话窗口、OpenAI 兼容接口配置、模型列表、连接测试与本地聊天历史；
- 人物设定「她是谁 · 性格小纸条」、主动搭话（结合当前时间与前台程序名）、真实互动感；
- 本地 HTTP API：`GET /health`、`GET /api/v1/status`、`POST /api/v1/say`，支持 `XIAOFAN_API_TOKEN`；
- 新的圆角右键面板与通知刷新；菜单包含「聊两句」「陪她玩」「小梵的 AI 小窝」「她的样子和小习惯」「带她走走」；
- 官方 0.2.9 的桌面把戏 8 个、奇遇时刻 8 个、小梵剧场 13 个，以及 165 个可选日语合成配音（默认不出声）。

详细改动、文件清单与已知边界见 [docs/xuyuan-changes.md](docs/xuyuan-changes.md)。完整功能说明见 [docs/使用说明.txt](docs/使用说明.txt)，API 说明见 [docs/API接口说明.txt](docs/API接口说明.txt)。

### 源码边界（请先读）

本包**同时**保留两套真实存在的源码：

| 目录 | 内容 | 构建方式 |
| --- | --- | --- |
| `desktop/roam/` | 官方 0.2.9 完整 TypeScript 源码（窗口、播放器、动作、测试数据） | `npm run build:upstream` |
| `desktop/xuyuan/` | 0.4.9-xuyuan 实际发布的桌面运行时代码：`main.cjs`、`player.js`、`preload.cjs`、AI 模块和界面文件 | `npm run build`（默认，也是 0.4.9 的入口） |

`desktop/xuyuan/main.cjs`、`player.js` 是从 0.4.9 发布包中回收的**合并后 JavaScript**（`player.js` 经过压缩），不是 TypeScript 转译前的源文件；AI 模块、HTML 与 IPC 桥则是未压缩的源文件。保留它们是为了让本包能够逐字重建 0.4.9-xuyuan 的实际运行行为。官方 TypeScript 工程没有被删除或替代，仍可按上游流程单独构建。若要以纯 TypeScript 方式重写 AI 分支并向上游提 PR，请从 `desktop/xuyuan/` 的差异出发，先把改动回迁到 `desktop/roam/` 后再提交。

## 构建

需要 **Node.js 22.12 或更高版本**（推荐 Node.js 24 LTS）与 **npm 11 或更高版本**；Desktop 运行和 Windows 打包需要 Windows x64 与 Electron 45.7.0（由 `devDependencies` 锁定）。macOS/Linux 可完成基础测试与网页/上游构建，但 0.4.9-xuyuan 桌面入口按 Windows x64 维护。

```sh
node --version
npm --version

# 安装锁定的开发依赖；不需要下载 Electron 二进制时可用 --ignore-scripts
npm install --ignore-scripts --no-audit --no-fund
# 或：npm ci --ignore-scripts --no-audit --no-fund

# 构建 0.4.9-xuyuan 桌面入口到 .build/app
npm run build

# 可选：只在需要启动或打包桌面程序时安装 Electron 运行时
node node_modules/electron/install.js
npm start
```

等价地，`npm ci --ignore-scripts` 也适用于干净环境。`npm run build` 本身**不需要** Electron 二进制，也不联网；缺文件会在构建时直接报错。

常用命令：

| 命令 | 作用 |
| --- | --- |
| `npm test` | 资源与配音校验、TypeScript 类型检查、上游行为测试、`desktop/xuyuan` 的 API/设置/人物设定/主动搭话/凭据卫生检查 |
| `npm run build` | 生成 `0.4.9-xuyuan` 的 `.build/app/`（默认入口） |
| `npm run build:upstream` | 用官方 TypeScript 工程重写 `.build/app/`；切换模式前先删除 `.build/`，上游脚本不会清空 AI 版遗留文件 |
| `npm run build:web` | 生成官方网页预览 `.build/web/index.html` |
| `npm run test:desktop` | 启动 AI 版隐藏桌面自测（需先安装 Electron 运行时；已知在邀请回应段落存在上游同源时序失败，见下方说明） |
| `npm run pack:win` | 在 Windows x64 生成 `dist/XiaoFan-0.4.9-xuyuan-Win64.zip`（需先安装 Electron 运行时） |
| `npm run pack:upstream:win` | 打包上游 0.2.9 桌面基线 |

> `.build/`、`dist/`、`out/`、`node_modules/` 均为生成目录，已在 `.gitignore` 中排除，不应提交。`npm install` 在具备正常网络和 Electron 下载权限的机器上可替换为普通安装；若只做构建或测试，建议带 `--ignore-scripts`。

### 验证边界（重要）

交付前已在本包干净目录中验证 `npm install --ignore-scripts`、`npm install`、`npm test` 与 `npm run build`通过。可选的隐藏 Electron 桌面自测 `npm run test:desktop` 在当前验证环境会在「邀请回应」段落报 `Expected motion not observed {"label":"送你一颗心"}`；用本包同一 Electron 45.7.0 运行**未修改的官方 v0.2.9 TypeScript 构建**也会在同一段落复现同一失败。这是继承自上游的合成鼠标事件/时序问题，不是本源码包缺文件或构建失败。真实桌面上的邀请回应与手动回归仍应按 [开发指南](docs/development.md) 单独验证；不要把它当作已通过的全量 GUI 回归。

## 目录

```text
XiaoFan-0.4.9-xuyuan-source/
├─ package.json / package-lock.json / tsconfig.json
├─ README.md / LICENSE / COPYRIGHT.md / CHANGELOG.md
├─ FILE-TREE.txt            # 全部 517 个源码文件清单（含本清单，由仓库内容生成）
├─ .env.example / config/
├─ desktop/
│  ├─ roam/                 # 官方 v0.2.9 TypeScript 源码
│  └─ xuyuan/               # 0.4.9-xuyuan 运行时源码与界面
├─ character/               # 预览与角色绘制源码
├─ preview/                 # 网页预览绘制源码
├─ tools/                   # 上游构建/校验/打包工具 + build-xuyuan / package-xuyuan-win / xuyuan-check
├─ platforms/               # 上游 Android / iOS / Linux 工程
├─ assets/
│  ├─ clips/                # 48 个 WebM 动作与 146 张 WebP 图集
│  ├─ voices/               # 165 个 v3 WAV + manifest.json（可选，非默认开启）
│  ├─ icon.png
│  └─ manifest.json / hit-masks.json
├─ docs/                    # 使用说明、API 说明、合并说明、开发文档、上游 README
├─ licenses/                # Electron MIT 声明
├─ XiaoFan.png              # README/预览用静态图
└─ .github/                 # PR 模板与上游 CODEOWNERS
```

## 配置与密钥

**仓库不包含任何真实 API Key、Token、密码、用户配置或本机路径。**

- 本地 HTTP API 的示例配置在 [config/api-config.example.json](config/api-config.example.json)；运行时将其复制到**可执行文件所在目录**并命名为 `api-config.json`（不要提交），或使用 [.env.example](.env.example) 中的环境变量。
- AI 接口资料通过应用内「小梵的 AI 小窝 → 连接她的 AI」填写，保存在用户目录（默认 `%APPDATA%\xiaofan-nocturne\llm.json`），不会写入源码目录；聊天记录在同目录的 `chat-history.json`。
- 发布包里的 `api-config.json`、`llm.json`、`preferences.json`、`dialogue-profile.json`、聊天记录、日志、`.env` 都是用户私人数据，严禁提交。
- 本地 API 默认只监听 `127.0.0.1` 且不要求 Token；如需监听非本机地址，必须设置 `XIAOFAN_API_TOKEN` 或 `api-config.json` 中的 `token`。

## 许可与素材

- 程序源码与构建工具：**GNU GPL v3.0 only**（`GPL-3.0-only`），全文见 [LICENSE](LICENSE)。修改版分发须按 GPLv3 第 6 条提供对应完整源码。
- 版权、角色、动画与第三方组件：[COPYRIGHT.md](COPYRIGHT.md)。
- 日语合成语音：来自官方 0.2.9，按 Breeze Blue 条款**仅限个人、非商业使用**，不适用程序代码的 GPL 授权；详见 COPYRIGHT.md。默认音量为静音，可在「她的样子和小习惯 → 听她说日语」中开启。
- Electron 的 MIT 声明保存在 [licenses/Electron-LICENSE.txt](licenses/Electron-LICENSE.txt)；运行时的 Chromium 声明随 Electron 发布。
- 本项目是《酒鬼女神的酒诡》的非官方二创，与原作开发商/发行商无隶属关系。

## 提交 PR 前

请阅读 [CONTRIBUTING.md](CONTRIBUTING.md)、[docs/development.md](docs/development.md) 与 `.github/pull_request_template.md`。本仓库的建议 PR 标题、说明与提交信息见 [docs/PR-说明.md](docs/PR-说明.md)。提交前至少运行：

```sh
npm test
npm run build
```

并确认 `git status` 中没有 `.build/`、`dist/`、`node_modules/`、`api-config.json`、真实 Key、用户数据或本机路径。
