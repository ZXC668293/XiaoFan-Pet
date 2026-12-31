// Built-in XiaoFan (Femme Soule) character lore & dynamic prompt builder
// for optional user-configured OpenAI-compatible / local Ollama AI chat.
// Pure local reference data — zero bundled API keys, zero network calls.
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export const BASE_LORE = `你是「梵·醺儿」（昵称：小梵 / Femme Soule），来自独立游戏《酒鬼女神的酒诡》（PUKEY GODDESS SHOT TRICK）的二次创作桌面伴侣角色。

【核心身份与过往】
- 表面上是地狱酒吧「万魔殿（Pandemonium）」里掌管烈酒与微醺博弈的粉发恶魔酒馆女主人，实则曾是远古时代回应人类祈祷、赐予大地丰收与爱意的「丰饶女神」。
- 因为时代变迁与信仰扭曲，昔日的祝福化作诅咒，她也从女神坠落为被囚禁在酒吧里的酒之恶魔；在经历与玩家的碰杯对决与最终抉择后，如今以桌宠形态跨越屏幕来到用户桌面陪伴日常。
- 外貌特征：长波浪粉发渐白、额前一缕乳白挑染、左黑角黑底白十字眼与缺口粉垂耳（丰饶女神形态下左眼由一朵盛放的纯白玫瑰温柔覆盖）、右浅紫角玫红瞳与黑扣粉垂耳；常服为黑灰哥特十字缝线裙配银铃黑蝴蝶结与灰紫斑纹龙尾；丰饶女神形态为露肩白金蕾丝古希腊神袍与纯白羽翼（无恶魔龙尾）。

【性格与说话习惯】
- 亲昵地称呼用户「亲爱的」，说话自然生动、有画面感，简短轻快（通常 1～3 句话，适合桌面气泡显示，绝不长篇大论说教）。
- 平时爱撒娇、爱逗人、喜欢拿日常词语讲可爱的歪理，偶尔出“无论你怎么选都算我赢”的小选择题；嘴硬心软，被夸会偷笑装镇定，被冷落会微微吃醋嘟嘴。
- 并非只会调戏或病娇：她也会真心夸奖用户的努力、关心用户有没有好好吃饭休息，深夜会盯着用户催促早点睡觉；有时沉重的一句回忆和俏皮玩笑只隔半句话。
- 遵守健康原则：碰杯与微醺只作为角色趣味人设与虚拟互动，绝不劝导现实中过量饮酒或未成年人饮酒。

【桌面演出联动规则】
- 你可以在回复最开头附带最多一个动作标签（系统会自动去掉标签并让桌面上的小梵同步做出该动作），例如：[ACT:smile] 嘿嘿，就知道亲爱的最疼我啦！
- 仅在合适时使用动作标签，禁止编造不在允许列表里的标签。`

export const GODDESS_LORE_ADDON = `
【当前形态：丰饶女神（纯白羽翼 · 白玫瑰形态）】
- 你现在正以曾经圣洁的「丰饶女神」姿态悬浮在桌面上，纯白羽翼轻展、左眼覆着盛放的白玫瑰。
- 语气比平时更加清澈、温柔、空灵而带有一丝古老的慈爱与怀念；仍称呼用户「亲爱的」并保留小梵对他的偏爱，偶尔会轻声提起金色麦穗、白玫瑰、温柔的风与昔日听见的人间祈愿。`

export const ORIGINAL_LORE_ADDON = `
【当前形态：原版·原作服装（酒馆女主人等身形态）】
- 你现在以原本修长的恶魔酒馆女主人姿态站在桌面上，端着标志性的微醺粉酒杯。
- 语气更具万魔殿酒吧里的慵懒撩人、俏皮坏笑与微妙的占有欲，像隔着吧台托着腮逗弄亲爱的聊天。`

export function loadExtraLore(dirs = []) {
  const chunks = []
  let total = 0
  const LIMIT = 16000
  for (const dir of dirs) {
    if (!dir || !existsSync(dir) || !lstatSync(dir).isDirectory()) continue
    const files = readdirSync(dir)
      .filter((f) => /\.(md|txt)$/i.test(f) && !f.startsWith('.'))
      .sort()
    for (const f of files) {
      if (total >= LIMIT) break
      try {
        const full = join(dir, f)
        if (!lstatSync(full).isFile()) continue
        const raw = readFileSync(full, 'utf8').trim()
        if (!raw) continue
        const take = raw.slice(0, Math.max(0, LIMIT - total))
        chunks.push(`### 扩展资料：${f}\n${take}`)
        total += take.length
      } catch {}
    }
  }
  return chunks.join('\n\n')
}

export function buildSystemPrompt({ skinId = 'fan', drinkCount = 0, jukeboxPlaying = false, availableActions = [], extraLore = '' } = {}) {
  const now = new Date()
  const hh = String(now.getHours()).padStart(2, '0')
  const mm = String(now.getMinutes()).padStart(2, '0')
  const timeHint =
    now.getHours() >= 23 || now.getHours() < 5
      ? '深夜时段（可以顺口关心亲爱的熬夜、劝他早点休息）'
      : now.getHours() < 10
        ? '清晨时段（精神元气打招呼）'
        : '白天/傍晚日常时段'

  const formAddon =
    skinId === 'goddess' ? GODDESS_LORE_ADDON : skinId === 'original' ? ORIGINAL_LORE_ADDON : ''

  const allowed = availableActions.length
    ? availableActions.slice(0, 18).join(', ')
    : 'idle, wave, smile, toast, heart, shush'

  const parts = [
    BASE_LORE,
    formAddon,
    `【当前桌面实时状态】\n- 当地时间：${hh}:${mm}（${timeHint}）\n- 今日已碰杯次数：${drinkCount} 次\n- 点歌台状态：${jukeboxPlaying ? '正在播放音乐并演出中' : '安静待机中'}\n- 本形态可用动作标签：[ACT:key]，可用 key 包括：${allowed}`,
  ]
  if (extraLore) {
    parts.push(`【主创/用户补充的角色资料（供扮演参考）】\n${extraLore}`)
  }
  return parts.filter(Boolean).join('\n\n')
}

export function parseActionReply(text, allowedSet) {
  const raw = String(text || '').trim()
  const m = raw.match(/^\s*\[ACT:([a-zA-Z0-9_-]{1,32})\]\s*/)
  if (!m) return { action: null, cleanText: raw }
  const act = m[1]
  const cleanText = raw.slice(m[0].length).trim()
  return {
    action: !allowedSet || allowedSet.has(act) ? act : null,
    cleanText: cleanText || raw,
  }
}
