# 从空目录构建

## 准备

使用 Git、Node.js 24 LTS、npm 11。项目最低 Node.js 22.12。已验证的 Windows x64 环境为 Node.js 24.19.0、npm 11.17.0 及 Electron 45.7.0。先[克隆仓库并切换分支](../CONTRIBUTING.md)。所需运行资源随源码提供，无须获取旧发行包。桌面与网页构建不需要 Python、FFmpeg、原片工程或本机配音。构建 iPhone 脚本另需 FFmpeg。

仅在新的克隆目录中操作。`npm ci` 会重新创建该目录的 `node_modules`。在安装陌生提交前，先核对依赖、安装钩子和脚本变动。

```sh
node --version
npm --version
git remote -v
git status -sb
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run build:web
```

锁文件使用 npm 官方源。上面的安装禁用依赖生命周期脚本。esbuild 使用 npm 拉取的本平台可选二进制包，请勿省略可选依赖。首次安装依赖、首次获取 Electron 需要网络或完整缓存。应用运行可以离线。

## Windows x64

```sh
node node_modules/electron/install.js
npm run build
npm run test:desktop
npm start
```

只有桌面运行和 Windows 打包需要 Electron 二进制文件。安装脚本按依赖固定的版本下载并校验。`npm start` 会在桌面显示测试版，右键托盘退出。该程序使用 `xiaofan-pet-dev` 用户目录，自测使用 `xiaofan-pet-dev-check`，与正式版分开。

## 可选配音

从仓库直接构建得到静音版，中文气泡可正常使用。获授权的本地有声构建另备 `assets/voices/manifest.json` 和 237 个 `v3_*.wav` 文件。切换构建类型时使用干净目录，无需把配音提交到仓库。运行 `npm test` 检查 101 种情境的配音与气泡对应关系，另在实包测试第一次启动静音、打开配音、改道中断、行走和回原位。早期版本见 [0.2.9 验收记录](0.2.9.md)。

## 常用命令

| 命令 | 预期结果 |
| --- | --- |
| `npm run verify` | 校验 SHA-256、文件名单、48 个视频、145 张动作图集、菜单缩略图和 59 组点击区域。防止夹带多余文件 |
| `npm test` | 执行资源、类型、八方向行走、中途改道、斜向连续转弯、提起、回应数据、语音触发和版本检查验证 |
| `npm run build:ios` | 使用 FFmpeg 构建 Scriptable 脚本和本地预览，见 [iPhone 指南](../platforms/ios/README.md) |
| `npm run build:web` | 生成 `.build/web/index.html`，可在本地查看互动预览。网页中的夜景仅作演示 |
| `npm run build` | 生成 `.build/app/`，本版静音构建含 206 项文件，完整配音构建含 371 项文件。这里只编译桌面应用，不开窗 |
| `npm run test:desktop` | 在本机运行隐藏的 Electron 测试窗口，最后应出现 `ROAM PASS`。需要可用的桌面环境 |
| `npm run pack:win` | 在 Windows x64 生成 `dist/XiaoFan-Dev-0.3.1-Win64-时间戳.zip` 和 SHA-256 文件。包含本项目许可和第三方声明，使用独立配置 |
| `npm run start:linux` | 在 Linux X11/XWayland 启动 Electron 开发版（附加 `--ozone-platform=x11`） |
| `npm run test:desktop:linux` | 在 Linux X11/XWayland 运行隐藏的 Electron 桌面测试，成功输出 `ROAM PASS` |
| `npm run pack:linux` | 在 Linux x64 生成开发版 AppImage 和 deb，输出到 `dist/` |
| `npm run pack:linux:plasmoid` | 在 Linux 生成开发版 `.plasmoid`，包含播放器资源与输入蒙版/Layer Shell 插件 |
| `npm run roam:test` | 串行执行基础测试和桌面测试 |

维护者发布 Windows 时，在已核对的提交上执行 `npm run pack:win -- --release`。正式产物使用独立的 `.build/release` 目录和固定文件名 `dist/XiaoFan-0.3.1-Win64.zip`，保留 v0.2.7 的 `xiaofan-nocturne` 设置。已有同名文件时打包会停止。解压后用 `小梵桌宠.exe --roam-check` 复核实包，再核对清单。构建本身不会上传文件或创建标签。

开发包由本地 Electron 运行时、重新编译的源码和经过校验的资源生成。应用图标、版本标识、输出时间戳和设置路径与公开发布包存在差异，请勿将自行编译的包标成项目维护者发布的正式版。参见[代码许可及素材说明](../COPYRIGHT.md)。

## 失败时先查什么

- **找不到资源**　确认克隆完整，检查 assets 目录，保留目录层级，先运行 `npm run verify`。不要临时复制未审核素材或更新哈希掩盖差异。
- **系统无法加载二进制依赖**　确认是对应平台的 Node.js，避免在不同系统间复制 `node_modules`。核实代理与官方源可用性，保留安装脚本的校验。
- **测试没有窗口**　这是桌面自测的预期行为。以测试退出码和 `ROAM PASS` 为准，运行中不要再开第二个测试实例。
- **Android 预览异常**　先看本地文件是否齐全、WebView 版本、透明视频能否解码和页面资源是否同源。禁止为了绕过加载失败而放宽任意本地文件或远程脚本权限。
- **Linux**　先运行基础测试和网页编译；桌面自测使用 `npm run test:desktop:linux`（需要 X11/XWayland 显示服务，纯 Wayland 用普通窗口降级）。三种格式的构建、打包依赖和手动回归项见 [Linux 版说明](../platforms/linux/README.md)。`pack:linux:plasmoid` 需要 Qt6 开发文件（`qt6-base-dev`、`qt6-declarative-dev`）编译输入蒙版插件；缺少 Layer Shell QML 插件时会退回桌面组件模式。

## Windows 回归清单

测试正式合入前的候选提交，记录测试提交哈希。覆盖 100%、125%、150% 缩放以及三种角色大小。至少检查落地、透明区穿透、提起与松手、八向移动和连续转向、碰杯成功和错过、点击指尖和取消、爱心邀请退出、关气泡后重启、睡眠唤醒、托盘找回和退出。自动化通过仅覆盖其中部分场景，未做的手工测试请明确写出。

## 从同版本的发行包恢复配音

源码不含合成音频。没有配音时所有桌面与移动构建均可使用，气泡照常显示。要在个人非商业用途下复验有声构建，先核对发行页的 SHA256SUMS.txt，将同版本的 Windows ZIP 解压到独立目录。使用与当前标签对应的干净源码和锁定的依赖。

在仓库根目录运行以下命令，将引号中的示例目录换成解压后的实际目录。也可将同版 APK 作为 ZIP 解开，使用其中的 assets/voices 目录。

~~~sh
node tools/import-release-voices.mjs "小梵桌宠/resources/app/voices"
npm test
npm run build:web
npm run build:ios
~~~

导入工具只读取 237 条指定的 WAV，逐个对照版本库内的 SHA-256，匹配后才写入 assets/voices 并还原 manifest.json。已有目标目录时会停止。无需账号、语音服务或签名密钥。Windows x64 在全新的输出目录运行 npm run pack:win -- --release 可生成标准文件名的 ZIP。安卓请按[平台构建说明](../platforms/android/README.md)生成未签名包。不要将签名文件或个人配置加入源码。

### 小梵透明度回归

执行 `npm run build:web`，再执行 `node tools/transparency-check.mjs "<本机 Chrome 或 Edge 的可执行文件路径>"`。也可以在最后传入解压 APK 的 assets 目录。脚本检查应用内和悬浮两种布局、比例、恢复默认及非法值回退。发布前还应在 Windows 及安卓真机上检查换装、走动、前后台和重启。
