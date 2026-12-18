# 应用结构与运行数据

## 一次点击怎样产生回应

1. [主进程](../desktop/roam/main.mjs)创建主屏上的透明无边框窗口，管理托盘、单实例、设置、空闲计时和位置。Windows 默认禁用硬件加速，可用 `--fan-gpu` 做独立对照。
2. [预加载层](../desktop/roam/preload.cjs)在隔离环境中提供 `window.roam`。桌面进程和渲染页只交换特定消息。选择位置和爱心邀请分别有独立窗口及预加载脚本。
3. [播放器](../desktop/roam/player.mjs)使用一个视频元素解码透明 VP9，按帧绘入 Canvas 2D。行走与提起使用 WebP 图集。画面中透明空白通过点击区域数据过滤。
4. 碰杯依据 [动作时序](../desktop/roam/gestures.json) 和 [杯沿坐标](../desktop/roam/cup-track.json) 判断命中，成功时叠加星光。响应由 [中文气泡](../desktop/roam/dialogue.mjs) 选择。小梵正面动作的白十字眼在画面左边，不应通过整帧镜像反转特征。

## 代码归属

| 位置 | 内容 | 跨平台约束 |
| --- | --- | --- |
| `desktop/roam/main.mjs`、三个 `.cjs` | 主屏边界、窗口、托盘、鼠标轮询、原生事件与设置 | Windows 负责人维护，安卓不加载这些接口 |
| `desktop/roam/player.mjs` | 播放、手势、命中、缓存和动作切换 | 共享高冲突文件，改动先协调 |
| `stride.mjs`、`corners.mjs`、`contacts.json`、`take.mjs`、`perform.mjs` | 八向路径、转向、落地和提起状态 | 优先复用算法和测试，避免复制后各自演变 |
| `tools/fan/directions.mjs` | 方向、角色逻辑尺寸和落点边界 | 修改时复测三种角色大小 |
| `preview/scenery.ts`、`character/paint.ts` | 预览使用的 Canvas 绘图函数 | 不依赖 Windows 本机目录 |
| `assets/` | 应用运行所需的已发布素材和校验表 | 不得混入原片、未公开配音、签名和设备数据 |
| `tools/build.mjs` | esbuild 编译桌面或网页入口，注入点击区域和静音开关 | 对应命令见[开发指南](development.md) |
| `tools/package-win.mjs` | 收集运行时，写入 Windows 图标与版本资源，生成 Windows 开发 ZIP | 使用 pe-library、resedit、yazl 和 Canvas，不能直接用来打包其他平台 |

## 数据约定

- 以 1440 逻辑尺寸和每秒 24 帧为基准。脚底位置和气泡留白需要单独计算。请以实际绘制的帧索引判定互动，暂停和改道时取消过期回调。
- 19 段 768 × 768 WebM 含透明通道和单视频流。145 张图集使用 640 × 640 的单帧，常规每页 4 列、最多 8 帧，最后一页未必填满。行走仅保留当前页和预取页。
- `hit-masks.json` 按动作存储 Base64 位图。每帧 64 × 64 个点，每点 1 位，每帧占 512 字节。命中测试先扣除显示偏移，再转换到角色局部坐标。圆形或矩形触摸按钮可单独做适配。
- 公开包只含运行素材。点击区域从已校验的 v0.2.7 播放数据取得，无需旧的动画母片重算。`assets/manifest.json` 保存运行素材的文件校验值和原始发行包摘要。任何新动作都要同时检查图像、帧数、点击区域、时序和来源。
- 核心依赖锁定在 `package-lock.json`。TypeScript 用于检查类型，esbuild 负责编译。Playwright 和 Prettier 为开发辅助工具，不随应用交付。

## 安全边界

主窗口保持沙箱、上下文隔离和禁用 Node 集成，阻止随意导航和打开新窗口。主进程部分消息仍可加强发送窗口、来源和参数检查。新增桥接需验证来源、参数类型和数值范围。开发者不能把网页传入的内容交给命令行、任意文件读写或网络请求。应用不得收集鼠标轨迹、设备标识和桌面内容。
