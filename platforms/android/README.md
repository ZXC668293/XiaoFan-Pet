# Android 首个里程碑

目标是让用户在手机应用内看到透明的小梵，点击她的酒杯，在正确时机点中杯沿，并看到星光和中文回应。首轮先验证这一条完整交互。当前目录仅提供接入说明，尚未实现 Android 工程。

## 开始位置

1. 在 `android-dev` 执行 `npm test` 和 `npm run build:web`。`.build/web/` 包含可用的 `index.html`、`player.js`、图标和动作资源。这是网页预览，不包含 Electron 原生进程。
2. 建议先在此目录新建 Kotlin 应用，测试 Android WebView 播放和 Canvas 2D 动画。可参考 Android 的 [WebViewAssetLoader 文档](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content)。让构建任务从网页输出目录取文件，保持相对路径，不要把生成文件再提交一次。
3. 在应用内验证透明视频、触摸落点、点击和拖动区分、屏幕旋转、前台与后台切换。先确认设备支持的透明解码。若黑底或丢透明，比较 WebP 图集等替代方案，汇报包体和内存差异后再选。
4. 说明系统版本、WebView 版本、机型范围、实测帧率、包体、峰值内存和已知问题。不要提交可识别个人的日志、系统通知、设备编号或签名信息。

## 权限和退出

首个里程碑不要求悬浮窗、联网、无障碍、通知读取、开机启动或常驻后台。默认只加载内置资源，禁止随意导航和通用原生桥。

后续如需跨应用显示，先提交权限清单、用途、用户拒绝后的应用内模式及一键退出方式，取得负责人确认后再实施。单独核对 [应用叠加窗口](https://developer.android.com/reference/android/view/WindowManager.LayoutParams#TYPE_APPLICATION_OVERLAY)、[悬浮窗授权](https://developer.android.com/reference/android/provider/Settings#canDrawOverlays(android.content.Context)) 和 [前台服务后台启动限制](https://developer.android.com/develop/background-work/services/fgs/restrictions-bg-start)。实测撤销权限、锁屏、旋转、系统回收、耗电及不遮挡用户操作。

## 阶段验收

- [ ] 无网络冷启动，角色正常显示且透明。
- [ ] 点杯子后举杯，点中和错过有不同反馈。
- [ ] 拖动不会误触，屏幕旋转后目标位置合理，离开应用暂停。
- [ ] 有明确退出入口，不需要额外敏感权限。
- [ ] 写清从新克隆到启动的步骤，交付提交哈希和验证结果。
