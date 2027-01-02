// Renderer logic for the optional BYOK / local-Ollama XiaoFan AI Chat window.
const api = window.chatApi

const FALLBACK_RABBIT_SVG =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="36" r="18" fill="#2b242f" stroke="#ff8fb1" stroke-width="2"/><ellipse cx="16" cy="24" rx="6" ry="15" transform="rotate(-24 16 24)" fill="#2b242f" stroke="#ff8fb1" stroke-width="1.5"/><ellipse cx="48" cy="24" rx="6" ry="15" transform="rotate(24 48 24)" fill="#2b242f" stroke="#ff8fb1" stroke-width="1.5"/><circle cx="25" cy="34" r="3.5" fill="#e6285a"/><circle cx="39" cy="34" r="3.5" fill="#e6285a"/></svg>',
  )
for (const img of document.querySelectorAll('.rabbit-img')) {
  img.addEventListener('error', () => {
    if (img.src !== FALLBACK_RABBIT_SVG) img.src = FALLBACK_RABBIT_SVG
  })
}

const cfgBtn = document.getElementById('cfgBtn')
const closeBtn = document.getElementById('closeBtn')
const cfgBox = document.getElementById('cfgBox')
const baseUrl = document.getElementById('baseUrl')
const modelName = document.getElementById('modelName')
const apiKey = document.getElementById('apiKey')
const sendLore = document.getElementById('sendLore')
const recipientNote = document.getElementById('recipientNote')
const saveCfg = document.getElementById('saveCfg')
const forgetKeyBtn = document.getElementById('forgetKeyBtn')
const loreBtn = document.getElementById('loreBtn')
const clearBtn = document.getElementById('clearBtn')
const messages = document.getElementById('messages')
const input = document.getElementById('input')
const sendBtn = document.getElementById('sendBtn')
const chatSub = document.getElementById('chatSub')

const PRESETS = {
  ollama: { url: 'http://127.0.0.1:11434/v1', model: 'qwen2.5:7b' },
  deepseek: { url: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  openai: { url: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
}

let busy = false
let savedUrl = ''
let draftUrlKey = ''
let loreAuthorizedForUrl = ''
let hasSavedKey = false

function normUrlKey(raw) {
  const text = String(raw || '').trim()
  if (!text) return ''
  try {
    const parsed = new URL(text)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin + parsed.pathname.replace(/\/+$/, '')
    }
  } catch {}
  return text
}

function describeRecipient(raw) {
  const text = String(raw || '').trim()
  if (!text) return { ok: true, empty: true, host: '', label: '未配置（默认离线）' }
  try {
    const parsed = new URL(text)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false, empty: false, host: '', label: '仅支持 https:// 或本机回环 http://' }
    }
    if (parsed.username || parsed.password) {
      return { ok: false, empty: false, host: '', label: '请勿在地址中内嵌账号密码' }
    }
    const h = parsed.hostname.toLowerCase()
    const loopback = h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]'
    if (parsed.protocol === 'http:' && !loopback) {
      return { ok: false, empty: false, host: '', label: '非本机地址必须使用 https://' }
    }
    return {
      ok: true,
      empty: false,
      host: parsed.host,
      label: loopback ? `本机回环（${parsed.host}）` : `远程 HTTPS（${parsed.host}）`,
    }
  } catch {
    return { ok: false, empty: false, host: '', label: '地址格式无效' }
  }
}

function refreshRecipientNote(switchedBanner = false) {
  if (!recipientNote) return
  const info = describeRecipient(baseUrl.value)
  const isSwitch = !!savedUrl && draftUrlKey !== savedUrl
  const loreState =
    sendLore.checked && info.ok && !info.empty && loreAuthorizedForUrl === draftUrlKey
      ? ' · 已单独授权扩展资料'
      : ' · 扩展资料未共享'
  if (switchedBanner || isSwitch) {
    recipientNote.className = 'recipient-note warn'
    recipientNote.textContent = `新接收方：${info.label}${loreState}（换址已清空输入密钥并取消资料共享，确认后请重新勾选并保存）`
  } else if (!info.ok) {
    recipientNote.className = 'recipient-note warn'
    recipientNote.textContent = `接收方校验：${info.label}`
  } else {
    recipientNote.className = 'recipient-note'
    recipientNote.textContent = `当前接收方：${info.label}${info.empty ? '' : loreState}`
  }
}

function handleEndpointChanged(nextRaw) {
  const nextKey = normUrlKey(nextRaw)
  if (nextKey !== draftUrlKey) {
    draftUrlKey = nextKey
    // Strict anti-leakage on BOTH preset click and manual URL edit:
    // immediately wipe unsaved key input, revoke extra-lore checkbox & UI authorization.
    apiKey.value = ''
    sendLore.checked = false
    loreAuthorizedForUrl = ''
    if (nextKey && nextKey === savedUrl && hasSavedKey) {
      apiKey.placeholder = '当前地址已保存密钥（留空保持不变；换地址会自动清空）'
    } else {
      apiKey.placeholder = '切换地址后需重新输入新服务密钥（本地 Ollama 可留空）'
    }
    refreshRecipientNote(true)
    return
  }
  refreshRecipientNote(false)
}

function appendMsg(role, text, actionLabel = '') {
  const div = document.createElement('div')
  div.className = 'msg ' + role
  if (actionLabel) {
    const tag = document.createElement('div')
    tag.className = 'act-tag'
    tag.textContent = '✨ ' + actionLabel
    div.appendChild(tag)
    div.appendChild(document.createElement('br'))
  }
  const span = document.createElement('span')
  span.textContent = text
  div.appendChild(span)
  messages.appendChild(div)
  messages.scrollTop = messages.scrollHeight
  return div
}

function subText(cfg) {
  if (!cfg.baseUrl || !cfg.model) return '请点左上角 ⚙ 配置本地 Ollama 或自有 AI 接口'
  const host = cfg.targetHost || describeRecipient(cfg.baseUrl).host || ''
  const loreNote = cfg.sendExtraLore && cfg.loreCount > 0 ? `已授权 ${cfg.loreCount} 份扩展资料` : '仅内置角色档案'
  return `已接入 ${cfg.model}${host ? ' @ ' + host : ''} · ${loreNote}`
}

async function init() {
  if (!api) return
  const cfg = await api.getConfig()
  savedUrl = cfg.baseUrl || ''
  draftUrlKey = normUrlKey(savedUrl)
  hasSavedKey = !!cfg.hasKey
  baseUrl.value = savedUrl
  modelName.value = cfg.model || ''
  sendLore.checked = !!cfg.sendExtraLore
  loreAuthorizedForUrl = cfg.sendExtraLore ? cfg.loreAuthorizedUrl || savedUrl : ''
  apiKey.value = ''
  apiKey.placeholder = hasSavedKey ? '当前地址已保存密钥（留空保持不变；换地址会自动清空）' : '本地 Ollama 可留空；云端填自己的 Key'
  refreshRecipientNote(false)
  const ready = !!(cfg.baseUrl && cfg.model)
  chatSub.textContent = subText(cfg)
  if (!ready) cfgBox.hidden = false
  messages.innerHTML = ''
  if (cfg.history?.length) {
    for (const h of cfg.history) appendMsg(h.role === 'user' ? 'user' : 'fan', h.content, h.actionLabel || '')
  } else {
    appendMsg(
      'sys',
      ready
        ? '小梵已读完角色设定，随时可以聊天！发送时会把对话提交给你配置的 AI 服务，回复也会同步冒泡联动桌面动作。'
        : 'AI 陪聊默认离线关闭。配置本地 Ollama 或你自己的 HTTPS OpenAI 兼容 API 后，小梵就会按角色设定陪你聊天。',
    )
  }
}

for (const chip of document.querySelectorAll('[data-preset]')) {
  chip.onclick = () => {
    const p = PRESETS[chip.dataset.preset]
    if (!p) return
    baseUrl.value = p.url
    modelName.value = p.model
    handleEndpointChanged(p.url)
  }
}

baseUrl.addEventListener('input', () => handleEndpointChanged(baseUrl.value))
baseUrl.addEventListener('change', () => handleEndpointChanged(baseUrl.value))

sendLore.addEventListener('change', () => {
  const curKey = normUrlKey(baseUrl.value)
  if (sendLore.checked) {
    const info = describeRecipient(baseUrl.value)
    if (!info.ok || info.empty) {
      sendLore.checked = false
      loreAuthorizedForUrl = ''
      appendMsg('sys', '请先填写有效的接口地址，再决定是否向该接收方共享扩展 lore/ 资料。')
    } else {
      loreAuthorizedForUrl = curKey
    }
  } else {
    loreAuthorizedForUrl = ''
  }
  refreshRecipientNote(false)
})

cfgBtn.onclick = () => {
  cfgBox.hidden = !cfgBox.hidden
}
closeBtn.onclick = () => api?.hide()

saveCfg.onclick = async () => {
  const curUrl = baseUrl.value.trim()
  const curKey = normUrlKey(curUrl)
  const res = await api.saveConfig({
    baseUrl: curUrl,
    model: modelName.value.trim(),
    apiKey: apiKey.value.trim(),
    keepKey: !apiKey.value.trim() && curKey === savedUrl,
    sendExtraLore: sendLore.checked,
    loreAuthorizedForUrl: sendLore.checked && loreAuthorizedForUrl === curKey ? curKey : '',
  })
  if (res?.ok) {
    savedUrl = res.baseUrl || ''
    draftUrlKey = normUrlKey(savedUrl)
    hasSavedKey = !!res.hasKey
    baseUrl.value = savedUrl
    sendLore.checked = !!res.sendExtraLore
    loreAuthorizedForUrl = res.sendExtraLore ? res.loreAuthorizedUrl || savedUrl : ''
    apiKey.value = ''
    apiKey.placeholder = hasSavedKey ? '当前地址已保存密钥（留空保持不变；换地址会自动清空）' : '本地 Ollama 可留空；云端填自己的 Key'
    refreshRecipientNote(false)
    chatSub.textContent = subText(res)
    if (res.urlChanged) {
      messages.innerHTML = ''
      appendMsg('sys', '检测到服务地址已更换：已自动清空旧密钥、取消旧资料共享授权、清空聊天上下文并中止未完成请求。')
    }
    if (res.keyVolatile) {
      appendMsg('sys', '提示：当前系统加密不可用，密钥仅驻留本次内存、未明文写入磁盘。')
    }
    cfgBox.hidden = !!(res.baseUrl && res.model)
    appendMsg('sys', `配置已保存（接收方：${res.targetHost || '未配置'}）！发送消息时将提交给你指定的 AI 服务。`)
  } else {
    appendMsg('sys', '配置失败：' + (res?.error || '地址格式无效'))
  }
}

forgetKeyBtn.onclick = async () => {
  const curUrl = baseUrl.value.trim()
  const curKey = normUrlKey(curUrl)
  const res = await api.saveConfig({
    baseUrl: curUrl,
    model: modelName.value.trim(),
    apiKey: '',
    clearKey: true,
    sendExtraLore: sendLore.checked,
    loreAuthorizedForUrl: sendLore.checked && loreAuthorizedForUrl === curKey ? curKey : '',
  })
  if (res?.ok) {
    hasSavedKey = false
    apiKey.value = ''
    apiKey.placeholder = '本地 Ollama 可留空；云端填自己的 Key'
    appendMsg('sys', '已清除保存的 API 密钥。')
  }
}

loreBtn.onclick = () => api?.openLoreDir()
clearBtn.onclick = async () => {
  await api?.clearHistory()
  messages.innerHTML = ''
  appendMsg('sys', '已清空当前聊天上下文。')
}

async function doSend() {
  if (busy) return
  const text = input.value.trim()
  if (!text) return
  input.value = ''
  appendMsg('user', text)
  busy = true
  sendBtn.disabled = true
  const waitEl = appendMsg('sys', '小梵正在思考…')
  try {
    const res = await api.sendMessage(text)
    waitEl.remove()
    if (res?.ok) {
      appendMsg('fan', res.reply, res.actionLabel || '')
    } else {
      appendMsg('sys', res?.error || '未能获取回复，请检查接口配置。')
      if (res?.needConfig) cfgBox.hidden = false
    }
  } catch (err) {
    waitEl.remove()
    appendMsg('sys', '请求出错：' + (err?.message || String(err)))
  } finally {
    busy = false
    sendBtn.disabled = false
    input.focus()
  }
}

sendBtn.onclick = doSend
input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    doSend()
  }
})
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') api?.hide()
})

api?.onUpdate((p) => {
  if (p?.sub) chatSub.textContent = p.sub
})

init()
