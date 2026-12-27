# 开发与构建（0.4.9-xuyuan）

本仓库同时保留官方 v0.2.9 的 TypeScript 工程和 0.4.9-xuyuan 发布包中的 AI 运行时源码。默认构建目标是 0.4.9-xuyuan；需要官方基线时使用 `build:upstream`。官方开发文档副本见 [upstream/development-v0.2.9.md](upstream/development-v0.2.9.md)。

## 准备

使用 Node.js 24 LTS（最低 22.12）与 npm 11 或更高版本。已验证的环境为 Node.js 24.21.0、npm 11.17.0、Electron 45.7.0。桌面运行和 Windows 打包限定 Windows x64；基础测试和网页构建可在其他系统进行。构建不需要 Python、FFmpeg 或原片工程。

在新的克隆/解压目录中操作：

```sh
node --version
npm --version
npm install --ignore-scripts --no-audit --no-fund
npm test
npm run build
```

`npm ci --ignore-scripts --no-audit --no-fund` 也会按 `package-lock.json` 重建 `node_modules`。安装时请审查脚本与依赖变动；锁文件使用 npm 官方源。`esbuild` 需要本平台的可选二进制包，不要使用只安装生产依赖或 `--omit=optional` 的方式。

## 构建入口

| 命令 | 输出 | 说明 |
| --- | --- | --- |
| `npm run build` | `.build/app/` | 0.4.9-xuyuan AI 版；复制 `desktop/xuyuan/` 运行时和 `assets/` 中的动作/图集/语音，并生成入口 `package.json` |
| `npm run build:upstream` | `.build/app/` | 官方 0.2.9 TypeScript 基线；上游脚本不会清理旧输出，切换模式前先删除 `.build/` |
| `npm run build:web` | `.build/web/index.html` | 官方网页预览 |
| `npm run build:plasmoid` | `.build/plasmoid/` | 上游 Linux Plasma 组件构建 |
| `npm run build:ios` | `.build/ios/` | 上游 iPhone 口袋剧场脚本（需要 FFmpeg） |

`npm run build` 会检查运行时文件是否齐全、素材清单和 165 个语音摘要；缺少文件会直接失败，不会静默生成残缺包。默认构建不需要 Electron 二进制文件，也不会发起网络请求。

## Windows 桌面运行与自测

```sh
node node_modules/electron/install.js
npm start
npm run test:desktop
```

- `npm start` 先执行默认 AI 版构建，再启动 `.build/app`。
- `npm run test:desktop` 启动 AI 版的隐藏桌面自测；需要可用的 Windows 桌面环境。若只验证上游 TypeScript 基线，使用 `npm run test:desktop:upstream`。
- 当前验证环境（Electron 45.7.0，Windows x64）下，隐藏桌面自测会在邀请回应段落失败：`Expected motion not observed {"label":"送你一颗心"}`。用同一 Electron 运行未修改的官方 v0.2.9 基线也会在同一段落失败（合成鼠标事件未触发邀请按钮的悬停/回应状态）。该结果不影响 `npm test` 与 `npm run build`，但不能据此宣称桌面 GUI 全量回归通过；真实桌面的邀请、关闭、取消与菜单位置仍需手动复核。
- 尚未完成桌面自测的环境，不应把“自动测试通过”扩大解释为桌面 GUI 全量回归通过。
- 开发运行与正式版共用 `%APPDATA%\xiaofan-nocturne` 用户目录；自测使用独立的 `%APPDATA%\xiaofan-nocturne-check`。不要把用户目录内容放进仓库。

## 测试

```sh
npm test
```

包含：

- 上游 `tools/verify.mjs`：资源名单、48 个动作、145 张动作图集 + 1 张总览图、59 组点击区域、语音文件摘要；
- `tsc --noEmit`：官方 TypeScript 源码类型检查；
- 上游八方向行走、连续改道、提起、回应数据、网页预览数据、更新检查与语音同步字幕测试；
- `tools/xuyuan-check.mjs`：运行时文件与语法、HTML 脚本接线、设置默认值与规范化、本地 API 鉴权/说话、主动搭话调度、人物设定提示词、配置示例和凭据扫描。

`tools/xuyuan-check.mjs` 不启动 Electron，也不访问真实大模型接口；API 测试使用本机临时端口和假回调。

## 0.4.9-xuyuan 的发布

```sh
node node_modules/electron/install.js
npm run pack:win
```

输出 `dist/XiaoFan-0.4.9-xuyuan-Win64.zip` 和 `.sha256` 文件。打包器从发布包名称生成 Windows x64 可执行文件、写入图标和版本资源，收集 Electron 运行时、`desktop/xuyuan/`、动作与语音资源，并附上许可、使用说明和 API 说明。`dist/` 与 `.build/` 不应提交。

官方基线打包仍可使用：

```sh
npm run pack:upstream:win
```

它调用上游 `tools/package-win.mjs`，产物是开发测试包；正式发布参数与流程见上游文档。

## 源码边界与维护建议

- 修改桌宠渲染/动作/语音播放器并希望同步到上游逻辑时，优先编辑 `desktop/roam/*.mjs`；如果要改变 0.4.9-xuyuan 的实际行为，需要同步维护 `desktop/xuyuan/main.cjs`、`desktop/xuyuan/player.js`。两者不是自动转换关系。
- `desktop/xuyuan/player.js` 是压缩后的发布运行文件；`desktop/xuyuan/main.cjs` 是带模块注释的合并文件。改动后运行 `npm run build` 和 `npm test`，并检查两个入口的交互差异。
- 新增资源时同步更新 `assets/manifest.json` 或 `assets/voices/manifest.json`，并让 `tools/verify.mjs` 的校验继续通过；不要为了让测试通过而绕过摘要检查。
- 不提交 API Key、Token、用户配置、聊天记录、日志、签名材料、本机路径、`node_modules/`、`.build/`、`dist/` 或生成的可执行文件。

## 配置

- 本地 HTTP API：参考 `config/api-config.example.json` 和 `.env.example`，默认只监听 `127.0.0.1:17827`；非本机监听必须配置 token。
- AI 对话、人物设定、主动搭话与真实互动感：通过应用内设置窗口维护，保存在用户目录；不在仓库中提供真实凭据。
- 语音素材：`assets/voices/` 随本 fork 保存，但默认音量为静音；语音仅限个人、非商业使用，说明见 `COPYRIGHT.md`。

## 常见问题

- **找不到 `esbuild` 或 `@napi-rs/canvas`**：确认使用正确的 Node 架构、没有删除可选依赖，并且 `npm install --ignore-scripts` 正常完成。
- **启动时报缺少 Electron**：执行 `node node_modules/electron/install.js`；只跑 `npm run build` / `npm test` 不需要它。
- **Node 不在 PATH**：`npm run` 的子脚本依赖 PATH 中的 `node`。先启动一个已配置 Node 的终端，或把 Node 安装目录加入 PATH。
- **配置或用户目录被写进 git**：检查 `.gitignore`，移除 `api-config.json`、`.env`、`llm.json`、`preferences.json`、`chat-history.json`、`dialogue-profile.json` 和日志后再提交。
- **打包时 Electron 版本不匹配**：确认 `node_modules/electron/package.json` 的版本与根 `package.json` 的 `devDependencies.electron` 相同，并重新运行安装脚本。
