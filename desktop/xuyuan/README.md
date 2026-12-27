# desktop/xuyuan

本目录是 `XiaoFan-0.4.9-xuyuan-Win64.zip` 发布包中 `resources/app` 的桌面运行时代码，**不是文档快照**。

## 文件职责

| 文件 | 作用 |
| --- | --- |
| `main.cjs` | Electron 主进程：桌宠窗口、AI 对话/设置/菜单/邀请窗口、主动搭话、本地 API、真实互动感、点击判定与托盘 |
| `player.js` | 渲染进程：动作/语音播放、中文气泡、API 气泡队列、触摸与自动气泡上报；0.4.9 发布的合并/压缩播放器，上游 TypeScript 版本在 `../roam/player.mjs` |
| `preload.cjs` | 隔离预加载桥，暴露 `roam`，并传递 `touch` / `ambient` 事件 |
| `api-server.cjs` | 仅用 Node 内置模块的本地 HTTP API 服务 |
| `llm-client.cjs` | OpenAI 兼容接口客户端（模型列表、聊天、错误处理） |
| `settings.cjs` | 用户目录中的 AI 设置、聊天历史和主动台词持久化 |
| `dialogue-profile.cjs` | 人物设定、提示词构造、角色保护与主动搭话消息 |
| `proactive.cjs` | 主动搭话定时器、去重、重试与状态 |
| `chat.*` / `edit.*` / `menu.*` | AI 聊天、接口/人物设定设置与圆角右键面板及其预加载桥 |
| `choose.*` / `invite.*` / `pet.html` / `preview.html` | 落脚点选择、爱心邀请、主屏与预览的共享静态文件 |

## 构建

根目录的 `npm run build` 会把本目录的全部运行时文件与 `assets/` 中已校验的图集、动作和语音复制到 `.build/app/`，并生成 Electron 入口 `package.json`。本目录本身不包含用户配置。

## 已知边界

- `main.cjs` 与 `player.js` 是从发布包回收的合并后 JavaScript；AI 模块、HTML、预加载脚本与界面代码未压缩。
- 0.4.9-xuyuan 没有使用官方 0.2.9 的自动更新模块；Linux/Wayland 后备界面也未移植到此入口。
- 默认无语音、无网络请求；配音需手动开启，AI 调用需用户自行配置接口。

许可与署名见仓库根目录的 [LICENSE](../../LICENSE)、[COPYRIGHT.md](../../COPYRIGHT.md) 和 [README.md](../../README.md)。
