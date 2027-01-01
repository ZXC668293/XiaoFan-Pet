import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import gestures from '../../desktop/roam/gestures.json' with { type: 'json' }
import { displacement, hz, lastFrame, peak } from '../../desktop/roam/take.mjs'
import { cues } from '../../desktop/roam/perform.mjs'
import { lines } from '../../desktop/roam/dialogue.mjs'
import captions from '../../desktop/roam/captions.json' with { type: 'json' }
import { voiceSet } from '../../tools/verify.mjs'
const out = '.build/ios',
  src = 'platforms/ios/'
mkdirSync(out, { recursive: true })
// Downsample each clip independently. No remote resources, storage or network permissions.
// Same two albums, order and labels as the desktop and Android menus.
// Keep eight interactions on each page. The home widget does not decode any frames.
const presets = {
  peek: [1.0, 4.85],
  pointerHug: [0.9, 4.93],
  stretch: [0.2, 4.75],
  powerHug: [2, 4.8],
  pawPrint: [1, 5.2],
  magicKey: [1.1, 5.1],
  glassTrick: [0.5, 5.5],
  joystick: [0.6, 5.6],
  catEars: [0, 3.85],
  rabbit: [0.35, 5.05],
  popcorn: [0, 3.1],
  diary: [1.4, 5.3],
  popUp: [0, 5.1],
  starPick: [1.15, 5.45],
  cheerJump: [0, 3.75],
  snowWish: [0.9, 4.92],
}
// Exact 8x6 ActionGallery.webp cell order (41 actions)
const galleryOrder = [
  'peek', 'pointerHug', 'stretch', 'powerHug', 'pawPrint', 'magicKey', 'glassTrick', 'joystick',
  'hopGreet', 'nuzzleDash', 'catEars', 'rabbit', 'popcorn', 'diary', 'popUp', 'starPick',
  'cheerJump', 'snowWish', 'teaseStep', 'offer', 'savor', 'startle', 'balance', 'sober',
  'piano', 'greet', 'paint', 'glare', 'wink', 'snuggle', 'dash', 'catch',
  'singVocal', 'singKeys', 'singDrums', 'singGuitar', 'musicSway', 'cheersPose', 'singAlong', 'openArms',
  'toastCheer',
]
const actions = [
  ...Object.entries(presets).map(([key, range]) => {
    const { stem, label } = gestures[key]
    return [key, stem, ...range, label, lines[key][0], key]
  }),
  ['turn', '15-Turn', 0, (lastFrame + 1) / hz, '转身漫步', lines.turn[1], 'say_turn_2'],
  ...['balance', 'piano', 'paint', 'glare', 'wink', 'snuggle', 'dash'].map((key) => {
    const { stem, label, out } = gestures[key]
    const index = ['piano', 'glare'].includes(key) ? 2 : 1
    return [key, stem, 0, (out + 1) / hz, label, lines[key][index - 1], cues[key][index]]
  }),
  ...['singVocal', 'singKeys', 'singDrums', 'singGuitar', 'musicSway', 'cheersPose', 'singAlong', 'toastCheer'].map((key) => {
    const { stem, label, out } = gestures[key]
    return [key, stem, 0, Math.min((out + 1) / hz, 4.8), label, lines[key][0], cues[key][1]]
  }),
  ['jealous', 'jealous', 0.3, 4.3, '吃醋了', '哼，你刚才在看谁呀？', 'jealous_01'],
  ['smile', '36-Smile', 1.7, 4.5, '夸夸她', '嘿嘿，再夸我一次嘛。', 'smile'],
  ['pat', 'pat', 0.2, 4.5, '摸摸头', lines.pat[0], 'touch_01_A'],
  ['call', 'call', 0.15, 4.55, '撒娇招呼', lines.call[0], 'idle_01'],
  ['yawn', '31-Yawn', 0.1, 4.8, '打个哈欠', lines.yawn[0], 'sleep_01'],
  ['sip', '05-Sip-v3', 0.1, 4.8, '喝一口', lines.sip[0], 'sip_01'],
  ['heart', '35-Heart', 2.4, 5.4, '送你一颗心', '这颗心，只给你。', 'praise_01'],
  ['bye', '38-Wave', 0.15, 4.8, '明天见', lines.bye[0], 'bye_01'],
]
const ff = (...args) =>
  execFileSync('ffmpeg', ['-loglevel', 'error', '-nostdin', ...args, 'pipe:1'], { maxBuffer: 6000000 })
const base64 = (buf) => buf.toString('base64')
const portrait = base64(
  ff(
    '-c:v',
    'libvpx-vp9',
    '-i',
    'assets/clips/60-PowerHug.webm',
    '-ss',
    '0.5',
    '-frames:v',
    '1',
    '-vf',
    'scale=216:216:flags=lanczos',
    '-c:v',
    'png',
    '-f',
    'image2pipe',
  ),
)
const frames = actions.map(([key, stem, start, duration, title, text, wav]) => {
  if (!cues[key].slice(1).includes(wav) || !captions[wav]) throw Error('Missing caption ' + key)
  const img = ff(
    '-c:v',
    'libvpx-vp9',
    '-i',
    'assets/clips/' + stem + '.webm',
    '-ss',
    String(start),
    '-t',
    String(duration),
    '-vf',
    'fps=8,scale=192:192:flags=lanczos,format=yuva420p',
    '-c:v',
    'libwebp_anim',
    '-quality',
    '56',
    '-loop',
    '1',
    '-f',
    'webp',
  )
  if (!img.includes('ANMF')) throw Error('Missing animation ' + key)
  const audio = Object.fromEntries(
    Object.entries(voiceSet)
      .filter(([, clips]) => clips.includes(wav))
      .map(([tag]) => [
        tag,
        base64(ff('-i', 'assets/voices/' + tag + '_' + wav + '.wav',
          '-map_metadata', '-1', '-ar', '48000', '-ac', '1', '-c:a', 'libmp3lame',
          '-b:a', '160k', '-write_xing', '0', '-f', 'mp3')),
      ]),
  )
  if (Object.keys(voiceSet).length !== Object.keys(audio).length) throw Error('Missing audio ' + key)
  // Use the Windows shoe contact path for the turn. The whole tap target, shadow and
  // actor stay together. Coordinates are relative to the width of the sprite.
  const walk = key === 'turn' ? Array.from({ length: lastFrame + 1 }, (_, frame) =>
    +(((displacement(frame).x - peak / 2) * 100) / 1440).toFixed(3)) : undefined
  return {
    key,
    thumb: galleryOrder.indexOf(key),
    walk,
    title,
    text: Object.keys(audio).length ? captions[wav] : text,
    img: base64(img),
    audio: Object.keys(audio).length ? audio : null,
  }
})
const touchIcon = base64(
  ff(
    '-i',
    'assets/icon.png',
    '-vf',
    'scale=180:180:flags=lanczos',
    '-c:v',
    'png',
    '-f',
    'image2pipe',
  ),
)
// Embed up to 2 compact built-in original songs (64k mono MP3) if present in assets/songs/
const iosSongs = []
const songsMetaPath = 'assets/songs/songs.json'
if (existsSync(songsMetaPath)) {
  try {
    const list = JSON.parse(readFileSync(songsMetaPath, 'utf8'))
    for (const s of (Array.isArray(list) ? list : []).slice(0, 2)) {
      const fpath = 'assets/songs/' + s.file
      if (s?.file && existsSync(fpath)) {
        const mp3 = ff('-i', fpath, '-map_metadata', '-1', '-ar', '32000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '64k', '-write_xing', '0', '-f', 'mp3')
        iosSongs.push({ title: s.title || s.file.replace(/\.[^.]+$/, ''), mp3: base64(mp3) })
      }
    }
  } catch {}
}
if (frames.length !== 40 || new Set(frames.map((a) => a.key)).size !== 40) throw Error('Invalid iOS albums')
const page = readFileSync(src + 'room.html', 'utf8')
  .replaceAll('/*ICON*/', () => touchIcon)
  .replace('/*GALLERY*/', () => base64(readFileSync('assets/clips/frames/ActionGallery.webp')))
  .replace('/*ACTIONS*/[]', () => JSON.stringify(frames))
  .replace('/*SONGS*/[]', () => JSON.stringify(iosSongs))
const shell = readFileSync(src + 'pet.js', 'utf8')
  .replace('/*POSTER*/""', () => JSON.stringify(portrait))
const script = shell.replace('/*PAGE*/""', () => JSON.stringify(page))
// Optional small widget for devices where the embedded animations exceed widget memory.
// The target is the full script in the same app. No URL or script comes from the network.
const widget = shell.slice(0, shell.indexOf('} else {'))
  .replace('URLScheme.forRunningScript()', "'scriptable:///run/' + encodeURIComponent('小梵桌宠')") +
  '} else {\n  Safari.open(\'scriptable:///run/\' + encodeURIComponent(\'小梵桌宠\'))\n}\nScript.complete()\n'
if (widget.includes('/*PAGE*/') || widget.length >= 130000) throw Error('Unexpected widget payload')
const archive = (name, content) => JSON.stringify({
  name,
  icon: { color: 'pink', glyph: 'heart' },
  always_run_in_app: false,
  script: content,
})
const guideHtml = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>小梵桌宠 · iPhone 傻瓜安装指南</title>
<style>
*{box-sizing:border-box}body{margin:0;padding:22px 16px 40px;background:#fff5ec;color:#4f293e;font:15px/1.65 -apple-system,BlinkMacSystemFont,"Microsoft YaHei",sans-serif}
.wrap{max-width:620px;margin:0 auto}h1{margin:0 0 6px;font-size:24px;color:#8c244b}.sub{margin:0 0 18px;color:#8b576c;font-size:13.5px}
.card{background:#fffdf9;border:1.5px solid #f0cfd6;border-radius:20px;padding:18px;margin-bottom:16px;box-shadow:0 6px 20px #a64a6012}
.badge{display:inline-block;padding:3px 10px;border-radius:99px;background:#9c3c59;color:#fff;font-size:12px;font-weight:700;margin-bottom:8px}
.badge.alt{background:#e8cfd6;color:#6c3248}
h2{margin:0 0 10px;font-size:18px;color:#5a223c}
.step{display:flex;gap:12px;align-items:flex-start;margin:10px 0;padding:10px 12px;border-radius:14px;background:#fff6f1}
.num{flex:none;width:28px;height:28px;border-radius:50%;background:#ff8fb1;color:#fff;font-weight:800;display:grid;place-items:center;font-size:14px}
.btn{display:inline-block;margin-top:10px;padding:10px 18px;border-radius:14px;background:linear-gradient(135deg,#ff85ab,#c43f6b);color:#fff;font-weight:700;text-decoration:none}
.note{font-size:12.5px;color:#885468;margin-top:10px}
</style></head><body><div class="wrap">
<h1>小梵桌宠 · iPhone 傻瓜安装指南</h1>
<p class="sub">完全离线、零广告、零后台权限。下面两种方法任选一种，推荐第一种「2步免安装版」！</p>
<section class="card">
  <span class="badge">⭐ 方式一：iPhone Safari 2 步免安装版（推荐）</span>
  <h2>免安装网页版（含 180×180 图标、发光粉色小酒杯与内置原创曲）</h2>
  <div class="step"><div class="num">1</div><div><b>iPhone 用 Safari 打开在线入口</b>：访问 <a href="https://zxc668293.github.io/XiaoFan-Pet/">https://zxc668293.github.io/XiaoFan-Pet/</a>（电脑或安卓浏览器也可直接打开旁边的 <b>小梵桌宠-iPhone免安装版.html</b> 本地试玩）。</div></div>
  <div class="step"><div class="num">2</div><div><b>2 步添到主屏幕</b>：在 iPhone <b>Safari</b> 点底部 <b>📤 分享</b> → <b>「添加到主屏幕」</b>，无需安装任何第三方 App，桌面立刻出现 180×180 小梵图标，点开全屏体验 40 个动作、日语配音与内置原创曲！</div></div>
  <a class="btn" href="https://zxc668293.github.io/XiaoFan-Pet/">▶ 打开在线版（Safari 2 步添主屏）</a>
  <p class="note">提示：iOS 微信内置浏览或「文件」App 直接预览本地 HTML 可能限制脚本执行，请通过 Safari 访问在线入口；想在 iPhone 完全离线直玩请使用下方方式二。已完成浏览器模拟验证，尚待 iPhone 真机实测。</p>
</section>
<section class="card">
  <span class="badge alt">⭐ 方式二：iPhone 本机离线直玩（无需联网部署）</span>
  <h2>单文件 Scriptable 版（免解压，含主屏小组件）</h2>
  <div class="step"><div class="num">1</div><div>去 App Store 免费下载 <b>Scriptable</b>（不用注册登录）。</div></div>
  <div class="step"><div class="num">2</div><div>把单文件 <b>小梵桌宠.scriptable</b>（<b>无需解压 ZIP</b>）发到 iPhone → 点 <b>共享</b> → 选 <b>Scriptable</b>，点一下自动导入即可离线运行！</div></div>
  <div class="step"><div class="num">3</div><div>想放桌面卡片时：长按主屏空白处 → 左上角「＋」→ 搜 Scriptable → 选小组件，点一下选「小梵桌宠」，「交互时」选「运行脚本」。</div></div>
  <p class="note">若老机型主屏小组件显示白屏，改导入旁边的 <b>小梵主屏（备用）.scriptable</b> 即可秒开。尚待 iPhone 真机实测。</p>
</section>
</div></body></html>`
for (const [file, data] of Object.entries({
  '小梵桌宠-iPhone免安装版.html': page,
  'iPhone傻瓜安装指南.html': guideHtml,
  '小梵桌宠.js': script,
  '小梵桌宠.scriptable': archive('小梵桌宠', script),
  '小梵主屏（备用）.scriptable': archive('小梵主屏', widget),
  'preview.html': page,
})) {
  writeFileSync(join(out, file), data)
  console.log(file, Buffer.byteLength(data))
}
