# 0.4.9-xuyuan 改动与源码回收说明

## 来源与基线

- 发行输入：`XiaoFan-0.4.9-xuyuan-Win64.zip`，SHA-256 `ac3d9f090688823b1069154bf4f1f8007f5d2c9c4364cc8bb7ad17f153aad375`。
- 上游基线：[ZXC668293/XiaoFan-Pet](https://github.com/ZXC668293/XiaoFan-Pet) 标签 `v0.2.9`，完整 TypeScript 工程位于 `desktop/roam/`、`character/`、`preview/`、`tools/`、`platforms/`、`assets/`。
- AI 功能基线：0.4.7-AI（包含 AI 对话、人物设定、主动互动、真实互动感、本地 API、自定义右键面板）；本次再合并官方 0.2.9 的桌面把戏、奇遇时刻、小剧场动作更新与日语配音。
- 整理日期：2026-12-27。
- 应用显示版本由发布包的 `0.4.7` 统一命名为 `0.4.9-xuyuan`；构建产物 `package.json` 版本为 `0.4.9`。

## 源码组织

| 路径 | 说明 | 是否来自发布包 |
| --- | --- | --- |
| `desktop/roam/` | 官方 v0.2.9 TypeScript 桌面实现、资源时序与测试数据 | 否，完整保留上游 |
| `desktop/xuyuan/` | 0.4.9-xuyuan 桌面运行时：`main.cjs`、`player.js`、`preload.cjs`、AI 模块（`api-server.cjs`、`llm-client.cjs`、`settings.cjs`、`proactive.cjs`、`dialogue-profile.cjs`）与菜单/聊天/设置界面 | 是，从发布包的 `resources/app` 回收 |
| `desktop/xuyuan/choose.*`、`invite.*`、`pet.html`、`preview.html` | 与官方 0.2.9 一致的静态窗口文件/邀请脚本 | 是，发布包中与上游产物逐字或仅变量名不同 |
| `tools/build-xuyuan.mjs` | 默认构建：将 `desktop/xuyuan/` 与已验证资源组装为 `.build/app` | 新写 |
| `tools/package-xuyuan-win.mjs` | Windows x64 打包到 `dist/XiaoFan-0.4.9-xuyuan-Win64.zip` | 基于上游打包器改写 |
| `tools/xuyuan-check.mjs` | AI 模块、API、界面接线、敏感信息回归检查 | 新写 |
| `assets/voices/` | 官方 0.2.9 的 165 个 v3 WAV 与校验 manifest；来自发布包并逐文件校验，仅限个人非商业使用 | 是 |
| `assets/clips/`、`assets/clips/frames/` | 48 个动作 WebM 与 145 张动作图集 + 1 张总览图；哈希与官方 0.2.9 manifest 一致 | 上游提供 |

### 为什么保留合并后的 JS

`XiaoFan-0.4.9-xuyuan-Win64.zip` 只发布 Electron 成品，没有附带 AI 分支的 TypeScript 源文件。把 `resources/app` 中的 `main.cjs`、`player.js`、`preload.cjs`、AI CJS 模块和界面文件原样纳入后，本包可以**重建与发布包相同行为**的 `.build/app`。其中 `player.js` 是压缩后的播放器；若把它当作 TypeScript 源码审阅，应同时对照上游 `desktop/roam/player.mjs` 与 `desktop/xuyuan/player.js` 的差异。此结构的边界已在根 README 与 PR 说明里写明，避免被误认为完整 TypeScript 重构。

## 相对上游 v0.2.9 的新增与修改

### 新增

- `desktop/xuyuan/`：24 个运行时源码文件：
  `api-server.cjs`、`chat.cjs`、`chat.html`、`chat.js`、`choose.cjs`、`choose.html`、`dialogue-profile.cjs`、`edit.cjs`、`edit.html`、`edit.js`、`invite.cjs`、`invite.html`、`invite.js`、`llm-client.cjs`、`main.cjs`、`menu.cjs`、`menu.html`、`menu.js`、`pet.html`、`player.js`、`preload.cjs`、`preview.html`、`proactive.cjs`、`settings.cjs`。
- `tools/build-xuyuan.mjs`、`tools/package-xuyuan-win.mjs`、`tools/xuyuan-check.mjs`。
- `assets/voices/`：`manifest.json` 与 165 个 `v3_*.wav`。
- `.env.example`、`config/api-config.example.json`。
- `docs/xuyuan-changes.md`、`docs/PR-说明.md`、`docs/使用说明.txt`、`docs/API接口说明.txt`、`docs/合并说明.txt`、`docs/upstream/README-v0.2.9.md`、`licenses/Electron-LICENSE.txt`。
- `desktop/xuyuan/README.md`。

### 修改

- `package.json`、`package-lock.json`：项目名、版本、描述、脚本与 `xuyuan` 元数据；依赖未新增，仍锁定上游版本。
- `tools/verify.mjs`：允许素材 manifest 版本与 `0.2.9` 上游版本对应；说明 v3 语音包现在随 fork 一并保存。
- `README.md`：重写为 0.4.9-xuyuan 源码说明，保留上游署名与链接。
- `COPYRIGHT.md`：补充 0.4.9-xuyuan 修改、源码边界、语音与配置说明。
- `CHANGELOG.md`：追加 0.4.9-xuyuan 条目。
- `.gitignore`：允许 `.env.example`、示例配置和随包语音；继续排除本地配置、密钥、构建目录与日志。
- `docs/development.md`：补充 0.4.9-xuyuan 的默认构建路径与上游构建命令。

### 删除

- `Preview.mp4`（8.3 MiB 演示视频，按要求不进入源码包）。
- 上游用于核对发行附件的 `SHA256SUMS.txt`（其中的文件不在本源码包内，避免校验误导）。

### 未从 0.4.7-AI 移植到上游 TypeScript 的部分

- 未移植官方 0.2.9 的 GitHub 自动更新检查（会下载官方包，可能覆盖 AI 分支）；本地 API 仍在后台启动。
- 未移植官方 Linux/Wayland 后备界面；0.4.9-xuyuan 桌面入口面向 Windows x64。
- `desktop/xuyuan` 中的 AI 交互尚未重写为 TypeScript，`tsconfig.json` 的 `typecheck` 覆盖上游 TS 工程，`tools/xuyuan-check.mjs` 覆盖 AI 运行时契约。

## 配置与隐私

- 仓库不保存真实 API Key、Token、密码、用户配置、聊天历史、浏览器/Electron 缓存或本机绝对路径。
- 示例接口配置为 `config/api-config.example.json`；环境变量示例为 `.env.example`。
- 应用将 AI 设置写入用户目录 `llm.json`，聊天记录写入 `chat-history.json`，偏好写入 `preferences.json`，均不应提交。
- 真实 API 地址只在生成主动台词时读取当前前台程序名，不读取窗口标题、屏幕、键盘或剪贴板内容；具体说明见 `docs/使用说明.txt`。

## 验证

交付前已在干净的源码副本中执行：

```sh
npm install --ignore-scripts --no-audit --no-fund
npm test
npm run build
```

验证内容包括：上游资源/语音摘要、TypeScript 类型检查、上游双向行走与交互测试、AI 模块语法、设置规范化、API 鉴权与说话接口、主动搭话调度、人物设定提示词、配置示例和凭据扫描。另执行了纯 `npm install`（含 Electron 运行时安装）与 `npm run build`。

可选的隐藏桌面自测 `npm run test:desktop` 未通过：它在邀请回应段落报 `Expected motion not observed {"label":"送你一颗心"}`。使用同一 Electron 45.7.0 运行未修改的官方 v0.2.9 基线，也在同一步骤复现同一错误，因此记为继承自上游的合成鼠标事件/时序问题；没有为了通过该测试而改动 0.4.9 的发布运行时。真实桌面 GUI 全量回归仍需人工复核，本说明不将其声称为已通过。
