# PR 提交建议

## 建议标题

```text
feat: 合入 XiaoFan 0.4.9-xuyuan 完整源码（AI 互动 + 0.2.9 动作与语音）
```

也可按目标仓库习惯使用：

```text
feat(xuyuan): add complete 0.4.9 AI companion source on upstream v0.2.9
```

## 建议 PR 描述

```markdown
## 这次合入什么

- 以 `ZXC668293/XiaoFan-Pet` v0.2.9 为基线，保留完整可构建的 TypeScript 工程（`desktop/roam/`、`character/`、`tools/`、`platforms/`、`assets/`）。
- 收回 `XiaoFan-0.4.9-xuyuan-Win64.zip` 实际使用的 AI 运行时源码：`desktop/xuyuan/`，包含 AI 对话、人物设定、主动搭话、真实互动感、本地 HTTP API、自定义右键面板和界面文件。
- 随包提供官方 0.2.9 的 48 个动作 WebM、145 张动作图集 + 1 张总览图、165 个 v3 日语配音及哈希清单。
- 默认 `npm run build` 构建 0.4.9-xuyuan 桌面入口；`npm run build:upstream` 保留官方 0.2.9 构建路径。新增校验与 Windows 打包脚本，并补全配置示例、许可和隐私说明。

## 用户可见变化

- 新增 AI 对话与 OpenAI 兼容接口设置（Base URL、API Key、模型、连接测试）。
- 新增人物设定「她是谁 · 性格小纸条」、主动搭话（结合当前时间与前台程序名）、真实互动感。
- 新增本地 API：`GET /health`、`GET /api/v1/status`、`POST /api/v1/say`，支持 Bearer / `X-API-Key`。
- 合并官方 0.2.9 的桌面把戏、奇遇时刻、扩展小剧场和默认静音的可选日语配音。
- 使用新的圆角右键面板；菜单点选后保持打开并即时刷新。

## 源码与构建说明

- `desktop/roam/` 是官方 v0.2.9 TypeScript 源码，未删除或替换。
- `desktop/xuyuan/` 是从 0.4.9 发布包回收的实际运行时代码。`main.cjs`、`player.js` 为合并后的 JavaScript（`player.js` 已压缩），不是 TypeScript 重构产物；AI 模块与界面文件为未压缩源码。
- `tools/build-xuyuan.mjs` 将源码与已校验资源组装到 `.build/app`；`tools/package-xuyuan-win.mjs` 生成 Windows 包。

## 验证

交付前在 Windows x64、Node.js 24.21.0、npm 11.17.0、Electron 45.7.0 的干净目录中执行：

- [x] `npm install --ignore-scripts --no-audit --no-fund`、`npm install`（并单独安装 Electron 运行时）
- [x] `npm test`：资源/165 条语音摘要、类型检查、上游行走与交互测试、AI 运行时检查全部通过
- [x] `npm run build`：生成 `.build/app` 的 385 个文件，核心运行时文件与发布包一致
- [x] `npm run build:upstream`、`npm run build:web` 通过
- [x] `npm run pack:win` 在本地生成 Windows 包并完成校验（生成物不提交）
- [ ] Windows 真实桌面 GUI 全量回归：未完成。隐藏自测 `npm run test:desktop` 在邀请回应段落失败，同一 Electron 下官方 v0.2.9 基线也在同一步失败，详见 `README.md` 的「验证边界」
- [ ] 提交前检查 `git status`：无 `.build/`、`dist/`、`node_modules/`、真实 API Key、用户数据与本机路径

## 需要评审者注意

- 0.4.9-xuyuan 的 AI 运行时仍是合并后的 JS 源，不是纯 TypeScript；本次目标是先交付可复现的完整源码，后续可再做 TS 回迁。
- 未移植官方自动更新检查；AI 版为 Windows x64 入口，上游 Android / iOS / Linux 源码仍保留。
- `assets/voices/` 是官方 0.2.9 发行包中的语音素材，按 Breeze Blue 条款仅限个人、非商业使用；如目标仓库不接受该素材，请与维护者确认后再合入或改为从发行包恢复。
- 默认构建不联网、不读取用户文件；网络只发生在用户主动配置 AI 接口或启用 API 时。所有 AI 配置存放于用户目录，不进入仓库。

## 许可

- 程序代码：GPL-3.0-only（`LICENSE`）。
- 版权、角色、动画与语音限制：`COPYRIGHT.md`。
- 修改日期：2026-12-27；基线：`ZXC668293/XiaoFan-Pet` v0.2.9。
```

## 建议 commit message

单提交推荐：

```text
feat(xuyuan): add complete 0.4.9 AI companion source on upstream v0.2.9

- preserve the full upstream TypeScript project and platform sources
- import the released AI runtime: chat, profile, proactive speech, real
  interaction, local HTTP API and custom menu
- include verified action clips and the optional v3 voice pack
- add xuyuan build, runtime checks and Windows packaging entry points
- document GPL-3.0-only provenance, configuration examples and privacy limits
```

如需拆成多个提交，可按以下顺序：

```text
chore: import upstream v0.2.9 source baseline
feat(xuyuan): add 0.4.9 AI runtime and menu source
build(xuyuan): assemble the AI app from verified runtime sources and assets
test(xuyuan): cover API, settings, proactive speech and credential hygiene
docs(xuyuan): document provenance, configuration, licensing and PR notes
```

## 分支与目标建议

- 若目标是上游官方仓库：从 `windows-dev` 拉出 `feat/0.4.9-xuyuan-source`，先在 PR 描述中明确 AI 运行时的 JS 边界与语音素材授权，由维护者决定是否合入；不要改上游发布标签或下载附件。
- 若目标是个人 fork：可直接用 `main` 接收本源码包；建议先确认 `COPYRIGHT.md` 中的修改者署名和语音非商业限制描述符合实际发布方式。
- 提交前不要包含 `XiaoFan-0.4.9-xuyuan-Win64.zip`、安装后的 `node_modules/`、`.build/`、`dist/`、用户目录导出或任何真实凭据。
