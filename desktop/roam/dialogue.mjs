import { cues } from './perform.mjs'
import gestures from './gestures.json' with { type: 'json' }
import { ground, size } from '../../tools/fan/directions.mjs'

// Reserve equal room above and below. The canvas and hit masks keep their original size.
export const margin = 78
export const lines = {
  entry: ['亲爱的，我落地啦！', '这格任务栏归我啦。', '接住我了呀，亲爱的。'],
  pat: ['嗯……就摸这里。', '角旁边，很痒啦。', '手心暖呼呼的。'],
  more: ['再摸一下。就一下！', '不许停，换这边。', '这边也要嘛。'],
  lift: ['哇！杯子要洒啦！', '慢点呀，亲爱的！', '谁准你拎我的？'],
  sip: ['嘘，只抿一小口。', '碰个杯？你喝茶。', '就剩一点点了……'],
  tipsy: ['我才没醉，是桌面在晃。', '怎么有两个亲爱的？', '任务栏，别晃了嘛。'],
  look: ['嗯？叫我吗？', '偷偷看我干嘛呀？', '尾巴不许碰哦。'],
  call: ['亲爱的，看这边。', '猜猜我在等谁？', '忙完了陪陪我嘛。'],
  heart: ['这颗心，点一下嘛。', '送你的，快接住呀。', '点点它，有惊喜哦。'],
  jealous: ['哼，还说不需要我？', '你刚才在看谁呀？', '那我可要吃醋了。'],
  hesitate: ['刚刚犹豫了吧？', '我都看见了哦。'],
  ignored: ['又不理我……哼。', '看了两次，还不摸摸我？'],
  yawn: ['哈啊……眼皮好重。', '借你的桌面眯一会儿。'],
  wake: ['唔……你回来啦。', '再给我五分钟嘛。'],
  bye: ['明天也要见我哦。', '晚安，亲爱的。'],
  point: ['点点我的指尖，带我去吧。', '想去哪儿？点我的手指。'],
  pointPreview: ['看那边，亲爱的。', '嘘，快看那边！'],
  smile: ['嗯哼，再夸一句？', '听见啦。再说一遍嘛。', '哪有……好吧，是有点可爱。'],
  shush: ['嘘，这是我们的秘密。', '嘘……我偷偷陪着你。', '放心，我一个字都不说。'],
  toast: ['来，点一下我的杯子！', '碰个杯？点点杯沿。', '亲爱的，点杯子陪我嘛。'],
  cheers: ['叮！这杯敬今天的你。', '碰到啦！许个愿吧。', '约好啦，明天也见。'],
  missed: ['哎，手都举酸啦。', '下次你先举杯哦。', '杯子在这儿呀……'],
  poke: ['喂，脸都戳扁了！', '不许捏……哼！', '换我戳你一下，敢吗？'],
  offer: ['这一杯，留给你啦。', '今天也辛苦啦，亲爱的。'],
  savor: ['等一下……还有点甜。', '嘘，让我再回味一下。'],
  startle: ['咦？刚才谁动了杯子？', '哇！差点洒出来！'],
  balance: ['一只脚也能站稳……哎呀！', '说好不许笑的！'],
  sober: ['等等，我刚说到哪儿了？', '啊！忘了给你留一口。'],
  piano: ['第一排只留给你。', '猜猜我在弹哪首？'],
  greet: ['嘿，接到我的心了吗？', '亲爱的，这边这边！'],
  paint: ['给你画一片小夜空。', '别动，最后一笔啦！'],
  glare: ['哼，我转过去了。', '等你哄我，我才回头。'],
  wink: ['收到暗号就眨眨眼。', '只给你看一眼哦。'],
  snuggle: ['嘿嘿，再蹭一下。', '喜欢你摸摸我的头。'],
  dash: ['让一让，我刹不住啦！', '看我一跳……哎呀！'],
  catch: ['抓到你啦！', '借你的小箭头挠挠痒。'],
  go: ['好嘛，走给你看。', '那儿吗？等我一下。'],
  reverse: ['又改主意啦？', '好好好，往回走。'],
  home: ['回我的老位置喽。', '任务栏，我回来啦。'],
}
export function linePicker(random = Math.random) {
  const previous = new Map()
  return (key) => {
    const pool = lines[key].filter((t) => t !== previous.get(key))
    const text = pool[Math.floor(random() * pool.length)]
    previous.set(key, text)
    return text
  }
}

export function dialogue(parent, native) {
  const node = document.createElement('div')
  node.id = 'fan-dialogue'
  node.setAttribute('role', 'status')
  node.setAttribute('aria-live', 'polite')
  node.hidden = true
  parent.append(node)
  const style = document.createElement('style')
  style.textContent = `
    #fan-dialogue {
      position:absolute;overflow:visible;pointer-events:none;user-select:none;box-sizing:border-box;z-index:2;
      color:#45273e;background:linear-gradient(175deg,#fffcf8 30%,#ffe8ee);
      border:1.5px solid #e490a9;border-radius:17px;padding:7px 12px;
      text-align:center;font:600 var(--fan-font)/1.42 "Microsoft YaHei UI","Microsoft YaHei",sans-serif;
      width:max-content;white-space:normal;text-wrap:balance;line-break:strict;
      box-shadow:0 3px 8px #34162f32,inset 0 0 0 2px #fff9f8;
      transform:translateX(-50%);transform-origin:50% 100%;
    }
    #fan-dialogue::before {content:"♥";color:#c84471;margin-right:5px}
    #fan-dialogue::after {
      content:"";position:absolute;left:calc(50% - 5px);bottom:-6px;width:9px;height:9px;
      background:#ffe8ee;border:solid #e490a9;border-width:0 1.5px 1.5px 0;transform:rotate(45deg)
    }
    #fan-dialogue.below::after{top:-6px;bottom:auto;transform:rotate(225deg);background:#fffcf8}
    #fan-dialogue.below{transform-origin:50% 0}
    #fan-dialogue[data-mood="pout"]{color:#fff5fa;background:#52233f;box-shadow:0 3px 9px #4a12394a}
    #fan-dialogue[data-mood="pout"]::after{background:#52233f}
    #fan-dialogue[data-mood="pout"]::before{color:#ff96b4}
    #fan-dialogue[data-mood="dream"]::before{content:"☾";color:#754b93}
    @keyframes fan-say {0%{opacity:0;scale:.92} 7%,89%{opacity:1;scale:1} 100%{opacity:0}}
    @media(prefers-reduced-motion:no-preference){#fan-dialogue:not([hidden]){animation:fan-say var(--fan-time) both}}
  `
  document.head.append(style)
  const pick = linePicker()
  let enabled = true,
    timer,
    key = '',
    fired = false,
    loc
  function hide() {
    clearTimeout(timer)
    node.hidden = true
    node.textContent = ''
  }
  function place(at, w, area) {
    loc = { at, w, area }
    if (node.hidden) return
    const top = at.y - (w * ground) / size
    const below = top - area.y < margin && at.y + margin <= area.y + area.height
    node.classList.toggle('below', below)
    const x = native ? w / 2 : at.x
    const y = native ? margin : top
    node.style.left = x + 'px'
    node.style.top = (below ? y + (w * ground) / size + 10 : y - node.offsetHeight - 5) + 'px'
  }
  function say(action) {
    if (!enabled || !loc || !lines[action]) return
    hide()
    const text = pick(action),
      ms = 2100 + text.length * 75
    node.dataset.mood = ['ignored', 'jealous', 'hesitate', 'poke', 'missed'].includes(action)
      ? 'pout'
      : ['yawn', 'wake', 'bye'].includes(action)
        ? 'dream'
        : 'normal'
    node.dataset.action = action
    node.style.setProperty('--fan-time', ms + 'ms')
    node.style.setProperty('--fan-font', Math.min(17, Math.max(14, loc.w * 0.061)) + 'px')
    node.style.maxWidth = Math.min(loc.w - 18, 280) + 'px'
    node.textContent = text
    void node.offsetWidth
    node.hidden = false
    place(loc.at, loc.w, loc.area)
    timer = setTimeout(hide, ms)
  }
  return {
    place,
    hide,
    say,
    enable(v) {
      enabled = !!v
      if (!enabled) hide()
    },
    start(action) {
      key = action
      fired = false
      if (action !== 'idle') hide()
    },
    show(i) {
      if (fired || !lines[key]) return
      const cue = key === 'ignored' ? 'hesitate' : key
      const first = gestures[cue]?.cue ?? cues[cue]?.[0]
      if (first === undefined || i < first) return
      fired = true
      say(!native && key === 'point' ? 'pointPreview' : key)
    },
    pause(v) {
      node.style.animationPlayState = v ? 'paused' : 'running'
    },
  }
}
