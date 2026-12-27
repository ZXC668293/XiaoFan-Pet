// Variables used by Scriptable.
// icon-color: pink; icon-glyph: heart;
// 小梵桌宠 0.2.9 • GPL-3.0-only (code) • Breeze Blue
// 有声体验包的合成语音仅供非商用试用，角色与音频不按源代码许可分发。
// 《酒鬼女神的酒诡》非官方同人。角色与素材不随程序授权。
// 项目 ZXC668293/XiaoFan-Pet，开发目录 platforms/ios。
if (config.runsInWidget) {
  const w = new ListWidget()
  const h = new Date().getHours()
  const night = h >= 19 || h < 6
  w.backgroundColor = new Color(night ? '#332741' : '#FFF0EA')
  w.setPadding(7, 7, 7, 7)
  const portrait = Image.fromData(Data.fromBase64String(/*POSTER*/""))
  w.addSpacer()
  const image = w.addImage(portrait)
  image.imageSize = new Size(91, 91)
  image.centerAlignImage()
  w.addSpacer(2)
  const text = w.addText(night ? '再陪我一分钟？' : h < 12 ? '早呀，亲爱的。' : '忙完了陪陪我嘛。')
  text.font = Font.semiboldSystemFont(12)
  text.textColor = new Color(night ? '#FFEADD' : '#67374B')
  text.minimumScaleFactor = 0.65
  text.lineLimit = 1
  text.centerAlignText()
  w.addSpacer()
  w.url = URLScheme.forRunningScript()
  w.refreshAfterDate = new Date(Date.now() + 3600000)
  Script.setWidget(w)
} else {
  const room = new WebView()
  const html = /*PAGE*/""
  // An older WebView can play local MP3 files but may lack Web Audio or data: media.
  // Keep the single-file path for modern devices. No permission, remote URL or iCloud.
  let temp = null, fm = null, local = false
  try {
    if (typeof FileManager !== 'undefined' && typeof room.evaluateJavaScript === 'function'
        && /"audio":\{"v[23]":"/.test(html)) {
      await room.loadHTML('<!doctype html><title>小梵的口袋剧场</title>')
      const webAudio = await room.evaluateJavaScript('!!(window.AudioContext || window.webkitAudioContext)')
      if (!webAudio) {
        fm = FileManager.local()
        const id = UUID.string()
        if (!/^[a-f0-9-]{32,36}$/i.test(id)) throw new Error('Invalid temporary identifier')
        const folder = fm.joinPath(fm.temporaryDirectory(), 'xiaofan-' + id)
        if (fm.fileExists(folder)) throw new Error('Occupied temporary directory')
        fm.createDirectory(folder, false)
        temp = folder
        let index = 0
        const offline = html.replace(/"(v[23])":"([a-zA-Z0-9+/]+={0,2})"/g, (all, tag, base64) => {
          const file = 'line-' + (++index) + '.mp3'
          fm.write(fm.joinPath(temp, file), Data.fromBase64String(base64))
          return '"' + tag + '":"' + file + '"'
        }).replace('media-src data:', 'media-src data: file:')
        if (index !== 32 && index !== 64) throw new Error('Incomplete local tracks')
        const path = fm.joinPath(temp, 'room.html')
        fm.writeString(path, offline)
        for (const source of [path, 'file://' + encodeURI(path)]) {
          try {
            await room.loadFile(source)
            local = await room.evaluateJavaScript('document.querySelectorAll("nav button").length===32')
            if (local) break
          } catch (_) {}
        }
      }
    }
  } catch (_) { local = false }
  try {
    if (!local) await room.loadHTML(html)
    await room.present(true)
  } finally {
    // Only the fresh, app-owned temporary folder of this run may be removed.
    if (temp) {
      try { if (fm.fileExists(temp)) fm.remove(temp) } catch (_) {}
    }
  }
}
Script.complete()
