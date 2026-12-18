// All of the small windows live inside a single dialog. Only its three real
// buttons accept input. The positions of both choices stay fixed.
const styles = `
#invitation {border:0; padding:0; margin:auto; width:100%; height:100%; max-width:none; max-height:none;
 background: transparent; overflow:hidden; font-family:"Microsoft YaHei UI","Segoe UI",sans-serif; color:#361529;
 display:grid; place-items:center; user-select:none; cursor:default}
#invitation::backdrop{background:transparent}
#invitation .frame{width:min(97vw,138vh,1160px); aspect-ratio:1.48; display:grid; place-items:center;position:relative; container-type:inline-size}
#invitation .garland {position:absolute; inset:0; pointer-events:none;filter:drop-shadow(0 4px 9px #26073f4a)}
#invitation .pane {position:absolute;width:10.5%;height:11.3%; display:grid;place-items:end center;
 border:1px solid #ffe6ec;box-shadow:0 .22cqw .54cqw #6a112652; border-radius:.58cqw;overflow:hidden;
 background:linear-gradient(#f46094 0%,#c5165c 25%,#fff6f7 26%,#ffa2bf 100%);
 animation:assemble .39s both cubic-bezier(.23,1.3,.5,1) var(--wait)}
#invitation .pane:before{content:"♥  梵"; color:white; position:absolute; top:1%; left:5%;font:bold 1cqw "Microsoft YaHei UI"}
#invitation .pane:after{content:"×";color:white;position:absolute;top:-1%;right:7%; font:1.6cqw/1 Arial}
#invitation .pane i {width:3.3cqw; height:3.3cqw; margin-bottom:1.1cqw; transform:rotate(-45deg) scale(.7);
 border-radius:.45cqw; background:#ea0051; box-shadow:-.3cqw .25cqw .3cqw #ba064466}
#invitation .pane i:before,#invitation .pane i:after {content:"";width:100%;height:100%;position:absolute;left:0;top:-50%;
 border-radius:50%; background:#ea0051}
#invitation .pane i:after {left:50%;top:0;background:radial-gradient(ellipse at 47% 20%,white 4%,#ff6391 11%,#ea0051 40%)}
#invitation .pane b{display:none;width:3.45cqw;height:2.4cqw;position:absolute;bottom:26%;left:10%;
 background:#ec9cae; border-radius: 92% 12% 92% 12%; transform:rotate(19deg);border:.22cqw solid #160413; box-shadow:0 -.35cqw #3c0d25}
#invitation .pane b+b{left:53%; transform:rotate(28deg)}
#invitation .pane b:after{content:"";position:absolute;left:calc(21% + var(--gaze,0px));top:6%; width:1.86cqw; height:1.86cqw;border-radius:50%;background:radial-gradient(circle at 35% 29%,white 7%,transparent 12%),radial-gradient(circle,#07000a 31%,#c70134 45%,#0e050e 65%)}
#invitation .letter {z-index:1;display:grid;grid-template-columns:1fr 1fr;gap:2.65cqw; width:56cqw; max-width:none;
 padding:0 4.6cqw 3.1cqw; border:1px solid #ffcdde; border-radius:1.5cqw; overflow:hidden;
 background:linear-gradient(180deg,#fff4f7,#fffafa 66%,#fff4ed);box-shadow:0 1.5cqw 4cqw #37082199;
 animation:present .38s cubic-bezier(.2,1.26,.6,1) both .42s}
#invitation .titlebar {display:flex; align-items:center; margin:0 -4.6cqw; height:4.5cqw; padding-left:1.35cqw; font-size:1.95cqw; gap:.78cqw;
 background:linear-gradient(100deg,#f9c2d6,#ffe0eb);color:#612042}
#invitation img{height:3cqw;width:3cqw;object-fit:contain; border-radius:.5cqw}
#invitation .titlebar,#invitation h2 {grid-column:span 2}
#invitation h2 {white-space:nowrap; font:bold 3.65cqw/1.2 "Microsoft YaHei UI",sans-serif; text-align:center; margin:0;letter-spacing:.04cqw}
#invitation button {font:bold 2.78cqw/1 "Microsoft YaHei UI";padding:0;height:6.15cqw; color:white;cursor:pointer;
 border:.28cqw solid #ffffff33;border-radius:.85cqw; background:linear-gradient(#f64a8a,#d50052); box-shadow:0 .35cqw 1cqw #c317502e}
#invitation button:hover{filter:brightness(1.15)}
#invitation button:focus-visible {outline:.33cqw solid #ffbe7a;outline-offset:.18cqw}
#invitation .cancel {margin-left:auto; width:5.3cqw;height:100%; color:inherit; font:3cqw Arial;box-shadow:none;border:0;background:transparent;}
#invitation .cancel:hover{background:#b80a45;color:white}
#invitation button.decline {background:linear-gradient(155deg,#490f2f,#170511 75%); color:#ff6096;border-color:#b80043}
#invitation button span {margin-right:1.2cqw;font:3cqw "Segoe UI Symbol"}
#invitation.dark {background:radial-gradient(ellipse,#a5003122,transparent 70%)}
#invitation.dark .garland {filter:drop-shadow(0 0 2cqw #730327) saturate(1.4) brightness(.66)}
#invitation.dark .pane {background:linear-gradient(#60192c,#300719 25%,#d58a9d 26%,#6d304f); border-color:#a7133b}
#invitation.dark .pane i{display:none} #invitation.dark .pane b {display:block}
#invitation.dark .letter{background:linear-gradient(#2e071c,#0b020e 76%);color:#fff2f3; text-shadow:0 0 1cqw #ff0040; border-color:#c30b3c}
#invitation.dark .titlebar{background:#45061f;color:#ffadc3}
#invitation.dark .decline{color:white; border-color:#fb0038;box-shadow:0 0 1cqw #ff1431bb, inset 0 0 2cqw #a6082b}
#invitation.dark .decline span{color:#ff1646}
#invitation.dark .accept {filter:brightness(.8)}
#invitation.leaving .letter,#invitation.leaving .garland{transition:transform .29s ease-in,opacity .25s ease-in;transform:scale(.7);opacity:0}
@keyframes assemble{from{opacity:0; translate:0 2.8cqw;scale:.32}to{opacity:1;translate:0;scale:1}}
@keyframes present{from{opacity:0;scale:.78}to{opacity:1;scale:1}}
@media(max-width:570px){
#invitation .letter{width:83cqw;gap:4.5cqw;padding-bottom:5cqw}
#invitation .titlebar{height:9cqw;font-size:3.7cqw} #invitation img{width:6cqw;height:6cqw}
#invitation h2{font-size:5.4cqw} #invitation button{font-size:4.5cqw;height:10cqw}
#invitation .cancel{font-size:6cqw;width:10cqw}
}
@media(prefers-reduced-motion:reduce){
#invitation .pane,#invitation .letter{animation:none}
}
`
export function showInvitation(done, portrait) {
  const dialog = document.createElement('dialog')
  dialog.id = 'invitation'
  dialog.setAttribute('aria-labelledby', 'question')
  dialog.innerHTML = `<style>${styles}</style><div class="frame">
 <div aria-hidden="true" class="garland"></div>
 <div class="letter"><div class="titlebar"><img alt="">酒鬼女神的酒诡<button class="cancel" aria-label="关闭邀请" title="关闭邀请（Esc）">×</button></div>
 <h2 id="question">亲爱的，想要我陪你吗？</h2>
 <button class="accept" autofocus><span aria-hidden="true">♥</span>需要</button>
 <button class="decline"><span aria-hidden="true">⚠</span>不需要</button></div></div>`
  const find = (s) => dialog.querySelector(s)
  find('img').src = portrait
  const grid = find('.garland')
  // Row counts and the two notches follow the heart visible in the original film.
  const rows = [
    '  ###   ###  ',
    ' ##### ##### ',
    '#############',
    '#############',
    '#############',
    '#############',
    ' ########### ',
    ' ########### ',
    '  #########  ',
    '   #######   ',
    '    #####    ',
    '     ###     ',
    '      #      ',
  ]
  rows.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (c !== '#') return
      const tile = document.createElement('div')
      tile.className = 'pane'
      tile.style.left = 2.15 + x * 7.1 + '%'
      tile.style.top = 1.15 + y * 7.18 + (y === 0 && x % 6 === 3 ? -0.88 : 0) + '%'
      tile.style.setProperty('--wait', (12 - y) * 28 + Math.abs(x - 6) * 17 + 'ms')
      tile.innerHTML = '<i></i><b></b><b></b>'
      grid.append(tile)
    }),
  )
  let hesitated = false,
    timer,
    closing = false
  const mark = (on) => {
    if (closing) return
    dialog.classList.toggle('dark', on)
    clearTimeout(timer)
    if (on)
      timer = setTimeout(() => {
        hesitated = true
      }, 500)
  }
  function finish(choice) {
    if (closing) return
    closing = true
    clearTimeout(timer)
    dialog.classList.add('leaving')
    setTimeout(
      () => {
        dialog.close()
        dialog.remove()
        done(choice)
      },
      choice === 'cancel' || matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 300,
    )
  }
  const no = find('.decline')
  no.onpointerenter = () => mark(true)
  no.onpointerleave = no.onblur = () => mark(false)
  no.onfocus = () => mark(true)
  dialog.onpointermove = (e) => {
    if (dialog.classList.contains('dark'))
      grid.style.setProperty('--gaze', (e.clientX / innerWidth - 0.5) * 0.96 + 'cqw')
  }
  no.onclick = () => finish('no')
  find('.accept').onclick = () => finish(hesitated ? 'hesitated' : 'yes')
  find('.cancel').onclick = () => finish('cancel')
  dialog.onkeydown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      finish('cancel')
    }
  }
  dialog.oncancel = (e) => {
    e.preventDefault()
    finish('cancel')
  }
  dialog.oncontextmenu = (e) => {
    e.preventDefault()
    finish('cancel')
  }
  document.body.append(dialog)
  dialog.showModal()
}
