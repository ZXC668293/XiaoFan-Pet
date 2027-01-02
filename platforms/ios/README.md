# 小梵桌宠 0.3.0 · iPhone 口袋剧场（极简两步免安装版）

0.3.0 起提供 **无需装任何第三方 App、无需解压的「2 步免安装一键版」**，同时也保留可选的单文件 Scriptable 桌面小组件版本。完全离线、零广告、零后台权限、不用 IPA、不用每周重签。

## ⭐ 方案一：免安装网页版（Safari 2 步添主屏，推荐）

1. **iPhone 2 步添主屏**：用 iPhone **Safari** 直接打开官方在线入口 **[https://zxc668293.github.io/XiaoFan-Pet/](https://zxc668293.github.io/XiaoFan-Pet/)** → 点底部 **📤 分享** → **「添加到主屏幕」**，免装任何第三方 App 即可在桌面生成带 180×180 小梵图标的独立全屏应用。
2. **本地预览**：电脑或安卓浏览器也可以直接打开下载包里的 **`小梵桌宠-iPhone免安装版.html`** 完整体验 40 个动作、日语配音、发光粉色小酒杯与 2 首内置原创曲。
   - 提示：iOS 微信内置浏览或「文件」App 直接预览本地 HTML 可能限制脚本执行，请使用 Safari 访问上方在线入口，或使用下方单文件 Scriptable 离线版。本版已完成浏览器模拟测试，尚待 iPhone 真机实测。

> 完整图文步骤见旁边的 **`iPhone傻瓜安装指南.html`**。

## ⭐ 方案二：iPhone 本机离线直玩（单文件 Scriptable，无需解压）

无需联网托管网页，也无需解压 ZIP：

1. 在 App Store 免费下载 **Scriptable**（开发者 Simon B. Støvring，无需登录）。
2. 直接把单文件 **`小梵桌宠.scriptable`** 发到 iPhone → 点共享 → 选 **Scriptable** 导入即可离线运行全部 40 个动作与内置原创曲。
3. 如需主屏卡片：长按主屏空白处 → 点「＋」→ 搜索 Scriptable → 添加小号小组件 → 长按编辑，Script 选「小梵桌宠」，When Interacting 选「Run Script」。
4. 若老机型主屏小组件出现白屏，再导入旁边的 **`小梵主屏（备用）.scriptable`**，把小组件的 Script 改为「小梵主屏」即可秒开。本版已完成 Edge 浏览器模拟测试，尚待 iPhone 真机实测。

## 构建与许可

在仓库根目录执行 `npm run build:ios`，产物位于 `.build/ios/`（含 `小梵桌宠-iPhone免安装版.html`、`iPhone傻瓜安装指南.html`、`小梵桌宠.scriptable`、`小梵主屏（备用）.scriptable` 与 `小梵桌宠.js`）。

程序源代码 GPL-3.0-only，角色与同人动画及音频许可详见 [COPYRIGHT.md](../../COPYRIGHT.md)。《酒鬼女神的酒诡》非官方同人，饮酒为角色设定，未成年人请勿饮酒。
