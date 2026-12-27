# 应用结构与运行数据

> 本页主要描述官方 v0.2.9 的 TypeScript 工程（`desktop/roam/`）。0.4.9-xuyuan 默认入口是 `desktop/xuyuan/`：它在同一播放器/窗口结构上增加了 AI 对话、人物设定、主动搭话、真实互动感、本地 HTTP API 和自定义右键面板。AI 模块及构建边界见 [xuyuan-changes.md](xuyuan-changes.md)。

## 一次点击怎样产生回应

1. [主进程](../desktop/roam/main.mjs)创建主屏上的透明无边框窗口，管理托盘、单实例、设置、空闲计时和位置。Windows 默认禁用硬件加速，可用 `--fan-gpu` 做独立对照。
2. [预加载层](../desktop/roam/preload.cjs)在隔离环境中提供 `window.roam`。桌面进程和渲染页只交换特定消息。选择位置和爱心邀请分别有独立窗口及预加载脚本。
3. [播放器](../desktop/roam/player.mjs)使用一个视频元素解码透明 VP9，按帧绘入 Canvas 2D。行走与提起使用 WebP 图集。画面中透明空白通过点击区域数据过滤。
4. 碰杯依据 [动作时序](../desktop/roam/gestures.json) 和 [杯沿坐标](../desktop/roam/cup-track.json) 判断命中，成功时叠加星光。响应由 [中文气泡](../desktop/roam/dialogue.mjs) 选择。小梵正面动作的白十字眼在画面左边，不应通过整帧镜像反转特征。
5. [动作时序](../desktop/roam/perform.mjs)为 60 种情境给出触发帧和 165 个台词编号。[可选语音](../desktop/roam/speech.mjs)和[中文气泡](../desktop/roam/captions.json)共用一次选句结果。步行在实际绘出第一步时触发，自动散步的台词间隔至少 60 秒。关闭声音仍可显示气泡。安卓将配音开关存入本地偏好，应用内和悬浮窗口共用。
6. 桌面主进程处理[版本检查和下载](../desktop/roam/update.mjs)，安卓由原生活动处理更新提醒。渲染页面不接收任意下载地址。详情见 [0.2.9 更新设计](0.2.9.md)。iPhone 脚本通过 [Scriptable](../platforms/ios/README.md) 展示主屏问候，打开剧场后在 WebView 中播放4 组共 32 个动作，有声版每个动作配一句日语。备用主屏脚本只加载头像和问候，点按后跳转到完整剧场。

## 代码归属

| 位置 | 内容 | 跨平台约束 |
| --- | --- | --- |
| `desktop/roam/main.mjs`、三个 `.cjs` | 主屏边界、窗口、托盘、鼠标轮询、原生事件与设置 | Windows 负责人维护，安卓不加载这些接口 |
| `desktop/roam/player.mjs` | 播放、手势、命中、缓存和动作切换 | 共享高冲突文件，改动先协调 |
| `stride.mjs`、`corners.mjs`、`contacts.json`、`take.mjs`、`perform.mjs` | 八向路径、转向、落地和提起状态 | 优先复用算法和测试，避免复制后各自演变 |
| `tools/fan/directions.mjs` | 方向、角色逻辑尺寸和落点边界 | 修改时复测三种角色大小 |
| `preview/scenery.ts`、`character/paint.ts` | 预览使用的 Canvas 绘图函数 | 不依赖 Windows 本机目录 |
| `assets/` | 应用运行所需的素材和校验表 | 不得混入原片、未公开配音、签名和设备数据 |
| `tools/build.mjs` | esbuild 编译桌面或网页入口，注入点击区域和静音开关 | 对应命令见[开发指南](development.md) |
| `tools/package-win.mjs` | 收集运行时，写入 Windows 图标与版本资源，生成 Windows 开发 ZIP | 使用 pe-library、resedit、yazl 和 Canvas，不能直接用来打包其他平台 |

## 数据约定

- 以 1440 逻辑尺寸和每秒 24 帧为基准。脚底位置和气泡留白需要单独计算。请以实际绘制的帧索引判定互动，暂停和改道时取消过期回调。
- 48 段 768 × 768 WebM 含透明通道和单视频流。145 张图集使用 640 × 640 的单帧，常规每页 4 列、最多 8 帧，最后一页未必填满。行走仅保留当前页和预取页。菜单缩略图另存为 `ActionGallery.webp`，不计入 145 张行走与提起图集。
- `hit-masks.json` 按动作存储 Base64 位图。每帧 64 × 64 个点，每点 1 位，每帧占 512 字节。命中测试先扣除显示偏移，再转换到角色局部坐标。圆形或矩形触摸按钮可单独做适配。
- 共 59 组点击区域，保留 v0.2.7 的 30 组。剧场的 13 组与新版的 16 组数据从成品 WebM 逐帧解码透明度，按 12 × 12 像素取均值，达到 52 即可点击，按行低位在前。`assets/manifest.json` 保存运行素材的文件校验值和原始发行包摘要。任何新动作都要同时检查图像、帧数、点击区域、时序和来源。
- 核心依赖锁定在 `package-lock.json`。TypeScript 用于检查类型，esbuild 负责编译。Playwright 和 Prettier 为开发辅助工具，不随应用交付。

## 安全边界

主窗口保持沙箱、上下文隔离和禁用 Node 集成，阻止随意导航和打开新窗口。主进程部分消息仍可加强发送窗口、来源和参数检查。新增桥接需验证来源、参数类型和数值范围。开发者不能把网页传入的内容交给命令行、任意文件读写或网络请求。应用不得收集鼠标轨迹、设备标识和桌面内容。
