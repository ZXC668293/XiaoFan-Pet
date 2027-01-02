import assert from 'node:assert/strict'
import { voicePlayer } from '../desktop/roam/speech.mjs'
import { cues, voiceFiles, makePicker } from '../desktop/roam/perform.mjs'
import captions from '../desktop/roam/captions.json' with { type: 'json' }
assert.deepEqual(Object.keys(captions).sort(), [...voiceFiles].sort())
const errors = [],
  instances = []
globalThis.Audio = class {
  constructor(url) {
    this.url = url
    this.paused = true
    instances.push(this)
  }
  play() {
    this.paused = false
    return Promise.resolve()
  }
  pause() {
    this.paused = true
  }
}
const test = (banks) => voicePlayer('./voices/', banks, (e) => errors.push(e))
const silent = test({})
silent.level(100)
silent.start('smile')
silent.show(110)
assert.equal(instances.length, 0)
const s = test({ v3: voiceFiles, v2: voiceFiles })
s.start('smile')
s.show(110)
assert.equal(instances.length, 0)
s.level(65)
for (const bank of ['v3', 'v2']) {
  s.select(bank)
  for (const [key, [cue, ...choices]] of Object.entries(cues)) {
    const seen = new Set()
    for (const expected of choices) {
      const count = instances.length
      s.start(key)
      assert.equal(s.caption(), '')
      s.show(cue - 1)
      assert.equal(instances.length, count)
      s.show(cue)
      s.show(cue + 100)
      assert.equal(instances.length, count + 1)
      const item = instances.at(-1),
        last = s.info().last
      assert(choices.includes(last) && captions[last])
      assert.equal(item.url, './voices/' + bank + '_' + last + '.wav')
      assert.equal(item.volume, 0.65)
      assert(!item.paused)
      assert.equal(s.caption(), captions[last])
      s.pause(true)
      assert(item.paused)
      s.pause(false)
      assert(!item.paused)
      seen.add(last)
    }
    assert.equal(seen.size, choices.length)
  }
}
s.select('unknown')
assert.equal(s.info().bank, 'v2')
s.select('v3')
assert(instances.at(-1).paused)
s.start('powerHug')
s.show(65)
assert(!instances.at(-1).paused)
s.level(0)
assert(instances.at(-1).paused)
const subset = test({ v3: ['smile'] })
subset.level(65)
subset.start('peek')
subset.show(74)
assert.equal(subset.info().playing, false)
assert.equal(subset.caption(), '')
assert.deepEqual(errors, [])
console.log(
  'Voice controls PASS · ' + voiceFiles.length + ' captions, two banks, silent mode, pause, interruption & missing tracks',
)

// Verify the real dialogue controller, including immediate, movement, and fallback replies.
// Test with both controls independently so hidden text never mutes an opted-in voice.
const { dialogue, lines, linePicker } = await import('../desktop/roam/dialogue.mjs')
let shift = 0
const rng = () => (++shift % 2 ? 0 : 0.999)
for (const pick of [makePicker(rng), linePicker(rng)]) {
  for (const [key, options] of Object.entries(lines)) {
    let previous
    for (let i = 0; i < options.length * 4; i++) {
      const value = pick(key)
      assert(value, key)
      if (options.length > 1) assert.notEqual(value, previous, key)
      previous = value
    }
  }
}
const gestures = JSON.parse((await import('node:fs')).readFileSync('desktop/roam/gestures.json', 'utf8'))
globalThis.window = {}
let captionNode
globalThis.document = {
  createElement: () => ({
    style: { setProperty() {} }, setAttribute() {}, classList: { toggle() {} },
    dataset: {}, offsetWidth: 0, offsetHeight: 0, hidden: true, textContent: '',
  }),
  head: { append() {} },
}
const voice = test({ v3: voiceFiles })
const box = dialogue({ append(n) { captionNode = n } }, true, voice)
box.place({ x: 100, y: 450 }, 254, { x: 0, y: 0, width: 800, height: 500 })
voice.level(65)
const decoded = new Set()
for (const [action, [frame, ...ids]] of Object.entries(cues)) {
  assert.deepEqual(lines[action], ids.map((id) => captions[id]))
  if (gestures[action]) assert.equal(frame, gestures[action].cue, action)
  for (let i = 0; i < ids.length; i++) {
    const start = instances.length
    box.start(action)
    box.show(frame - 1)
    assert(captionNode.hidden)
    box.show(frame)
    box.show(frame + 1)
    assert.equal(instances.length, start + 1)
    assert.equal(instances.filter((x) => !x.paused).length, 1)
    const id = voice.info().last
    assert(ids.includes(id), action)
    assert.equal(captionNode.textContent, captions[id])
    assert(!captionNode.hidden && captionNode.dataset.action === action)
    decoded.add(id)
    box.start('idle')
    assert(!instances.at(-1).paused && !captionNode.hidden)
  }
}
assert.deepEqual([...decoded].sort(), [...voiceFiles].sort())
for (const action of ['go', 'home', 'reverse', 'cheers', 'missed', 'tour', 'demo', 'turn', 'wander']) {
  box.say(action)
  assert.equal(captionNode.textContent, captions[voice.info().last])
  assert.equal(voice.info().key, action)
}
box.enable(false)
box.say('go')
assert(captionNode.hidden && voice.info().playing)
box.enable(true)
voice.level(0)
const before = instances.length
box.say('reverse')
assert(!captionNode.hidden && lines.reverse.includes(captionNode.textContent))
assert.equal(instances.length, before)
box.hide()
console.log('All paired bubble and audio events PASS', decoded.size)
