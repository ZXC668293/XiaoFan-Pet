import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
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
if (frames.length !== 40 || new Set(frames.map((a) => a.key)).size !== 40) throw Error('Invalid iOS albums')
const page = readFileSync(src + 'room.html', 'utf8')
  .replace('/*GALLERY*/', () => base64(readFileSync('assets/clips/frames/ActionGallery.webp')))
  .replace('/*ACTIONS*/[]', () => JSON.stringify(frames))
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
for (const [file, data] of Object.entries({
  '小梵桌宠.js': script,
  '小梵桌宠.scriptable': archive('小梵桌宠', script),
  '小梵主屏（备用）.scriptable': archive('小梵主屏', widget),
  'preview.html': page,
})) {
  writeFileSync(join(out, file), data)
  console.log(file, Buffer.byteLength(data))
}
