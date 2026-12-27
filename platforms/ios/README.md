# 小梵桌宠 · iPhone 口袋剧场

这是 Scriptable 脚本。主屏显示一张随时段换问候语的小组件卡片，点卡片进入口袋剧场。动作用手点选，离开剧场后不会盖在其他 App 上。脚本自带素材，不用安装 IPA，不需要每周重签。首次下载 Scriptable 需要联网。此版已做电脑端模拟与浏览器预览，尚待 iPhone 实测。电脑上模拟运行脚本，Chromium 和 Windows WebKit 均能播放 32 个动作和对应配音。后者使用脚本提供的本机临时音频文件，退出时清理本次创建的文件。「电脑直接预览.html」请用 Edge 或 Chrome 打开，它无法调用 Scriptable 的备用播放功能。

## 第一次使用

1. 在 iPhone 打开 App Store，搜索 Scriptable，认准开发者 Simon B. Støvring。安装后打开一次。商店地址 https://apps.apple.com/cn/app/scriptable/id1405459188
2. 收到压缩包时，请先保存到「文件」App，再点压缩包解压。如果直接收到「小梵桌宠.scriptable」，跳过解压。不要在聊天软件的预览窗口里直接运行。
3. 在「文件」中点「小梵桌宠.scriptable」。如果只出现预览，点分享图标，选择「Scriptable」，必要时点「更多」。在 Scriptable 内确认导入或添加脚本。只导入你信任的文件。小梵不需要通讯录、照片、麦克风、无障碍、设备管理或证书。
4. 在 Scriptable 的脚本列表点「小梵桌宠」运行。若看到编辑器，点播放三角形。出现「小梵的口袋剧场」就成功了。点小梵轮换动作，也可以选「桌面把戏」「奇遇时刻」「小梵剧场」或「日常」。每组 8 个动作，共 32 个。想看她走路，点「小梵剧场 → 转身漫步」。抱紧关机键是动画，不会操作手机电源。右上角「语音 · 关」点一次就能听到日语，点第二次关闭。32 个动作各有一句日语，和气泡对应。切换动作会停掉上一句。每次重新进入都默认静音。关闭页面就能退出。
5. 如果 .scriptable 无法导入，可以用备用「小梵桌宠.js」。打开 iCloud 云盘中的 Scriptable 文件夹，把 .js 文件拷进去，等同步完成后重新打开 Scriptable。未启用 iCloud 云盘时优先使用上面的导入方式。两个文件内容相同，只选一种方法。不要把 .scriptable 改名为 .js。

## 把小梵放在主屏

1. 先运行一次脚本，回到主屏幕，长按空白处直到图标晃动。点「编辑 → 添加小组件」，旧系统可能直接显示「＋」。
2. 搜索 Scriptable，选小号方形样式，点「添加小组件」和「完成」。
3. 长按刚放好的组件，选择「编辑小组件」。点 Script（脚本），选「小梵桌宠」。如果有 When Interacting（点击时）选项，选 Run Script（运行脚本）。Parameter（参数）留空。
4. 点空白处保存，再点卡片测试。卡片本身是静态的，问候更新时机由 iOS 决定。在剧场中才会播放动画。

## 常见问题

- 找不到脚本时，检查文件名最后有没有多出 .txt，确认文件已下载完成，且已在 Scriptable 里运行过。不要把整份 JSON 当作 JavaScript 粘贴。
- 看见空白卡片时，先确认组件选对脚本，再在 Scriptable 内直接运行。仍无效时移除该组件后重新添加。如果直接运行正常，但主屏仍显示空白，再导入「小梵主屏（备用）.scriptable」。保留完整脚本名「小梵桌宠」，把小组件的 Script 改为「小梵主屏」。备用组件只存头像和文字，点击后打开完整脚本。它不能独立播放动画。
- 听不到声音时，先确认右上角为「语音 · 开」，检查静音模式、媒体音量和蓝牙耳机，回到 Scriptable 再点一次动作。主屏小组件本身不会放音。若无语音按钮，请确认使用的是含配音版本。
- 收到新版后，先保留旧脚本并改名，再导入新文件，运行成功后将组件重新指向新版。iOS 脚本不会自行下载执行新代码。
- 删除时，长按组件选择移除，在 Scriptable 里删除相应脚本即可。不需要安装描述文件。

## 构建与许可

维护者在仓库根目录安装锁定依赖与 FFmpeg（含 libvpx-vp9、libwebp_anim 和 libmp3lame）后运行 npm run build:ios。输出位于 .build/ios，包括可导入文件、独立 .js、备用轻量小组件和浏览器预览。脚本模板不能单独运行。

程序源代码 GPL-3.0-only。角色及同人动画另计，详见 COPYRIGHT.md。《酒鬼女神的酒诡》非官方同人。含语音的版本使用 Breeze Blue 生成的原创声音，仅供非商用体验。详见 https://breezeblue.ai/pricing 。

接口参考 https://scriptable.app/docs/reference/listwidget/ 、https://scriptable.app/docs/reference/urlscheme/ 和 https://scriptable.app/docs/reference/webview/ 。苹果主屏操作见 https://support.apple.com/zh-cn/118610 。
