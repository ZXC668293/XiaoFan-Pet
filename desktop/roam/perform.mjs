// Source frame numbers, zero-based. Audio follows the frame actually painted,
// so a late decoder, a pause or an interrupted action cannot leave a stale line.
export const cues = {
  entry: [40, 'say_entry_hello', 'say_entry_1', 'say_entry_2', 'say_entry_3', 'greet_01_B'],
  pat: [22, 'say_pat_1', 'say_pat_2', 'touch_01_B', 'touch_01_A'],
  more: [20, 'touch_02', 'say_more_2', 'say_more_3'],
  lift: [5, 'say_lift_1', 'drag_01_A', 'say_lift_3', 'drag_01_B'],
  sip: [76, 'say_sip_1', 'say_sip_2', 'say_sip_3', 'sip_01'],
  tipsy: [62, 'say_tipsy_1', 'tipsy_01_B', 'say_tipsy_3', 'tipsy_01_A', 'tipsy_01_C'],
  look: [13, 'look_01', 'say_look_2', 'say_look_3'],
  call: [17, 'say_call_1', 'say_call_2', 'say_call_3', 'idle_01'],
  heart: [72, 'say_heart_1', 'say_heart_2', 'say_heart_3', 'praise_01'],
  jealous: [30, 'say_jealous_1', 'jealous_01', 'say_jealous_3'],
  hesitate: [22, 'jealous_02', 'say_hesitate_2'],
  ignored: [22, 'say_ignored_1', 'say_ignored_2', 'ignored'],
  yawn: [11, 'say_yawn_1', 'say_yawn_2', 'sleep_01'],
  wake: [5, 'say_wake_1', 'say_wake_2', 'call_01'],
  bye: [15, 'bye_01', 'say_bye_2'],
  point: [41, 'say_point_1', 'say_point_2', 'point'],
  pointPreview: [41, 'say_pointPreview_1', 'say_pointPreview_2'],
  smile: [66, 'say_smile_1', 'say_smile_2', 'say_smile_3', 'smile'],
  shush: [37, 'shush', 'say_shush_2', 'say_shush_3'],
  toast: [28, 'toast', 'say_toast_2', 'say_toast_3'],
  cheers: [0, 'say_cheers_1', 'say_cheers_2', 'say_cheers_3', 'cheers'],
  missed: [0, 'say_missed_1', 'say_missed_2', 'say_missed_3'],
  poke: [12, 'say_poke_1', 'say_poke_2', 'say_poke_3', 'poke'],
  offer: [49, 'say_offer_1', 'say_offer_2'],
  savor: [32, 'say_savor_1', 'say_savor_2'],
  startle: [58, 'say_startle_1', 'say_startle_2'],
  balance: [17, 'say_balance_1', 'say_balance_2'],
  sober: [63, 'say_sober_1', 'say_sober_2'],
  piano: [19, 'say_piano_1', 'say_piano_2'],
  greet: [8, 'say_greet_1', 'say_greet_2'],
  paint: [18, 'say_paint_1', 'say_paint_2'],
  glare: [33, 'say_glare_1', 'say_glare_2'],
  wink: [16, 'say_wink_1', 'say_wink_2'],
  snuggle: [8, 'say_snuggle_1', 'say_snuggle_2'],
  dash: [33, 'say_dash_1', 'say_dash_2'],
  peek: [40, 'say_peek_1', 'say_peek_2', 'peek'],
  pointerHug: [32, 'say_pointerHug_1', 'say_pointerHug_2', 'pointerHug'],
  stretch: [36, 'say_stretch_1', 'say_stretch_2', 'stretch'],
  powerHug: [15, 'say_powerHug_1', 'say_powerHug_2', 'powerHug'],
  pawPrint: [32, 'say_pawPrint_1', 'say_pawPrint_2', 'pawPrint'],
  magicKey: [40, 'say_magicKey_1', 'say_magicKey_2', 'magicKey'],
  glassTrick: [41, 'say_glassTrick_1', 'say_glassTrick_2', 'glassTrick'],
  joystick: [40, 'say_joystick_1', 'say_joystick_2', 'joystick'],
  catEars: [14, 'say_catEars_1', 'say_catEars_2', 'catEars'],
  rabbit: [34, 'rabbit', 'say_rabbit_2'],
  popcorn: [4, 'say_popcorn_1', 'say_popcorn_2', 'popcorn'],
  diary: [42, 'say_diary_1', 'say_diary_2', 'diary'],
  popUp: [27, 'say_popUp_1', 'say_popUp_2', 'popUp'],
  starPick: [38, 'say_starPick_1', 'say_starPick_2', 'starPick'],
  cheerJump: [23, 'say_cheerJump_1', 'say_cheerJump_2', 'cheerJump'],
  snowWish: [39, 'snowWish', 'say_snowWish_2'],
  singVocal: [16, 'say_singVocal_1', 'say_singVocal_2'],
  singKeys: [16, 'say_singKeys_1', 'say_singKeys_2'],
  singDrums: [16, 'say_singDrums_1', 'say_singDrums_2'],
  singGuitar: [16, 'say_singGuitar_1', 'say_singGuitar_2'],
  musicSway: [12, 'say_musicSway_1', 'say_musicSway_2'],
  cheersPose: [36, 'say_cheersPose_1', 'say_cheersPose_2'],
  singAlong: [24, 'say_singAlong_1', 'say_singAlong_2'],
  teaseStep: [22, 'say_teaseStep_1', 'say_teaseStep_2'],
  openArms: [34, 'say_openArms_1', 'say_openArms_2'],
  toastCheer: [48, 'say_toastCheer_1', 'say_toastCheer_2'],
  hopGreet: [52, 'say_hopGreet_1', 'say_hopGreet_2'],
  nuzzleDash: [40, 'say_nuzzleDash_1', 'say_nuzzleDash_2'],
  catch: [14, 'say_catch_1', 'say_catch_2'],
  go: [0, 'say_go_1', 'say_go_2'],
  reverse: [0, 'say_reverse_1', 'say_reverse_2'],
  home: [0, 'say_home_1', 'say_home_2'],
  turn: [6, 'say_turn_1', 'say_turn_2'],
  wander: [0, 'say_wander_1', 'say_wander_2', 'say_wander_3'],
  demo: [0, 'say_demo_1', 'say_demo_2'],
  tour: [0, 'say_tour_1', 'say_tour_2'],
  invitation: [0, 'say_invitation_1'],
  morning: [40, 'say_morning_1', 'say_morning_2'],
  lateNight: [40, 'say_lateNight_1', 'say_lateNight_2'],
  farewell: [8, 'say_farewell_1', 'say_farewell_2'],
  drinkAsk: [0, 'say_drinkAsk_1', 'say_drinkAsk_2'],
  drinkStage1: [0, 'say_drinkStage1_1', 'say_drinkStage1_2'],
  drinkStage2: [0, 'say_drinkStage2_1', 'say_drinkStage2_2'],
  drinkStage3: [0, 'say_drinkStage3_1', 'say_drinkStage3_2'],
  drinkTimeout: [0, 'say_drinkTimeout_1', 'say_drinkTimeout_2'],
  dizzy: [0, 'say_dizzy_1', 'say_dizzy_2'],
  jukeboxStart: [0, 'say_jukeboxStart_1', 'say_jukeboxStart_2'],
  jukeboxStop: [0, 'say_jukeboxStop_1', 'say_jukeboxStop_2'],
  skinSwitch: [0, 'say_skinSwitch_1', 'say_skinSwitch_2'],
  goddessWish: [0, 'say_goddessWish_1', 'say_goddessWish_2'],
  ruleTrick: [0, 'say_ruleTrick_1', 'say_ruleTrick_2'],
  luckyCupLucifer: [0, 'say_luckyCup_lucifer'],
  luckyCupAsmodeus: [0, 'say_luckyCup_asmodeus'],
  luckyCupBelphegor: [0, 'say_luckyCup_belphegor'],
  luckyCupMammon: [0, 'say_luckyCup_mammon'],
  luckyCupBeelzebub: [0, 'say_luckyCup_beelzebub'],
  luckyCupSatan: [0, 'say_luckyCup_satan'],
  luckyCupSpiritus: [0, 'say_luckyCup_spiritus'],
  luckyCupWater: [0, 'say_luckyCup_water'],
  soberIce: [0, 'say_soberIce_1'],
  soberIceGoddess: [0, 'say_soberIce_goddess'],
  dropAudio: [0, 'say_dropAudio_1', 'say_dropAudio_2'],
  goddessLyre: [0, 'say_goddessLyre_1', 'say_goddessLyre_2'],
  goddessHymn: [0, 'say_goddessHymn_1'],
  goddessBless: [0, 'say_goddessBless_1', 'say_goddessBless_2'],
  goddessPray: [0, 'say_goddessPray_1', 'say_goddessPray_2'],
}
export const voiceFiles = Object.values(cues).flatMap((v) => v.slice(1))
export function makePicker(random = Math.random) {
  const bags = new Map()
  const last = new Map()
  return (key) => {
    let bag = bags.get(key)
    if (!bag?.length) {
      bag = cues[key].slice(1)
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1))
        ;[bag[i], bag[j]] = [bag[j], bag[i]]
      }
      if (bag.length > 1 && bag.at(-1) === last.get(key)) bag.unshift(bag.pop())
      bags.set(key, bag)
    }
    const name = bag.pop()
    last.set(key, name)
    return name
  }
}
export const newLift = () => ({ i: 0, step: 1, held: true, phase: 'raise', loops: 0 })
// Only swing back inside the alternating kicking interval. The surprised
// intake and the recovery are one-shot events. The whole pose stays intact.
export function liftNext(p) {
  let { i, step, held, loops } = p
  if (held) {
    if (i === 76) {
      step = -1
      loops++
    }
    if (i === 36 && step < 0) step = 1
    return { i: i + step, held, step, loops, phase: i >= 29 ? 'kick' : 'raise' }
  }
  // Quick taps finish the intake first. Link at paired leg and skirt poses.
  if (i >= 119) return null
  if (i < 15) return { ...p, i: i + 1, phase: 'release' }
  if (i < 28) i = 92
  else if (i <= 39) i = 65 + (i - 28)
  else if (i <= 57) i = 67 + Math.round((i - 40) * 0.56)
  else if (i < 65) i = 73 + Math.floor((i - 58) * 0.5)
  else i++
  return { ...p, i, step: 1, phase: i >= 91 ? 'land' : 'release' }
}
export function liftRate({ held, i }) {
  return held ? (i < 28 ? 1.45 : 1) : i < 94 ? 1.7 : 1.3
}
export function liftOffset({ i }) {
  // Add a small compression and settle on the final contact, in 1440px units.
  if (i < 90) return 0
  const y = [0, 6, 15, 29, 39, 38, 31, 21, 9, 1, -6, -7, -2, 4, 7, 8, 7, 5, 4, 3, 2, 1, 0]
  return y[i - 90] || 0
}
export function dropY(i, top, floor, w) {
  const t = Math.min(1, i / 20)
  return top - w * 0.08 + (floor - top + w * 0.08) * t * (0.24 + 0.76 * t)
}
