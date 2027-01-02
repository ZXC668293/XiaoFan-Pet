// Security helpers for optional BYOK / local-Ollama AI chat configuration.
// Pure module — zero network calls, unit-tested independently in tools/skin-check.mjs.

export function isLoopbackHost(hostname) {
  const h = String(hostname || '').toLowerCase()
  return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]'
}

export function normalizeBaseUrl(raw) {
  const text = String(raw || '').trim()
  if (!text) return { ok: true, url: '', isLoopback: false }
  let parsed
  try {
    parsed = new URL(text)
  } catch {
    return { ok: false, error: '接口地址格式无效，请填写完整 URL（例如 http://127.0.0.1:11434/v1）' }
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: '仅支持 https://（远程）或 http://（本机回环）接口地址' }
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: '请勿在接口地址中内嵌账号或密码，请使用下方的密钥输入框' }
  }
  const loopback = isLoopbackHost(parsed.hostname)
  if (parsed.protocol === 'http:' && !loopback) {
    return { ok: false, error: '非本机 AI 服务必须使用 https:// 加密连接（仅 localhost / 127.0.0.1 允许 http://）' }
  }
  const cleanPath = parsed.pathname.replace(/\/+$/, '')
  return { ok: true, url: parsed.origin + cleanPath, isLoopback: loopback }
}

export function describeTargetHost(raw) {
  const text = String(raw || '').trim()
  if (!text) return { ok: true, empty: true, url: '', host: '', isLoopback: false, label: '未配置（默认离线）' }
  const norm = normalizeBaseUrl(text)
  if (!norm.ok) return { ok: false, empty: false, url: '', host: '', isLoopback: false, label: '地址格式无效', error: norm.error }
  const parsed = new URL(norm.url)
  const host = parsed.host
  return {
    ok: true,
    empty: false,
    url: norm.url,
    host,
    isLoopback: norm.isLoopback,
    label: norm.isLoopback ? `本机回环（${host}）` : `远程 HTTPS（${host}）`,
  }
}

export function canSendExtraLore(cfg) {
  return !!(
    cfg &&
    cfg.sendExtraLore === true &&
    typeof cfg.baseUrl === 'string' &&
    cfg.baseUrl.length > 0 &&
    typeof cfg.loreAuthorizedUrl === 'string' &&
    cfg.loreAuthorizedUrl === cfg.baseUrl
  )
}

export function resolveKeyOnSave({ prevUrl = '', nextUrl = '', prevKey = '', inputKey = '', keepKey = false, clearKey = false } = {}) {
  const urlChanged = prevUrl !== nextUrl
  const typed = String(inputKey || '').trim()
  if (clearKey) return { apiKey: '', urlChanged }
  // Strict isolation: switching endpoint URL NEVER inherits the previous provider's API key.
  if (urlChanged) return { apiKey: typed, urlChanged: true }
  if (typed) return { apiKey: typed, urlChanged: false }
  return { apiKey: keepKey ? String(prevKey || '') : '', urlChanged: false }
}

export function resolveConfigOnSave({
  prevUrl = '',
  nextUrl = '',
  prevKey = '',
  inputKey = '',
  keepKey = false,
  clearKey = false,
  prevSendExtraLore = false,
  prevLoreAuthorizedUrl = '',
  nextSendExtraLore = false,
  loreAuthorizedForUrl = '',
} = {}) {
  const { apiKey, urlChanged } = resolveKeyOnSave({ prevUrl, nextUrl, prevKey, inputKey, keepKey, clearKey })
  const wantLore = nextSendExtraLore === true && !!nextUrl
  let sendExtraLore = false
  let loreAuthorizedUrl = ''
  if (wantLore) {
    if (urlChanged) {
      // Strict privacy boundary: switching service URL requires explicit re-authorization for the new URL.
      if (loreAuthorizedForUrl === nextUrl) {
        sendExtraLore = true
        loreAuthorizedUrl = nextUrl
      }
    } else {
      const stillAuthorized = loreAuthorizedForUrl === nextUrl || (prevSendExtraLore === true && prevLoreAuthorizedUrl === nextUrl)
      if (stillAuthorized) {
        sendExtraLore = true
        loreAuthorizedUrl = nextUrl
      }
    }
  }
  return {
    apiKey,
    urlChanged,
    sendExtraLore,
    loreAuthorizedUrl,
    loreRevoked: prevSendExtraLore === true && !sendExtraLore,
  }
}

export function shouldAcceptChatResponse({ reqGen, currentGen, reqUrl = '', currentUrl = '' } = {}) {
  return reqGen === currentGen && !!reqUrl && reqUrl === currentUrl
}

export async function readLimitedResponseText(res, maxBytes = 131072) {
  if (!res.body || typeof res.body.getReader !== 'function') {
    const t = await res.text()
    if (Buffer.byteLength(t, 'utf8') > maxBytes) throw Error('响应体积超出限制（> 128 KiB）')
    return t
  }
  const reader = res.body.getReader()
  const chunks = []
  let total = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > maxBytes) {
      await reader.cancel().catch(() => {})
      throw Error('响应体积超出限制（> 128 KiB）')
    }
    chunks.push(Buffer.from(value))
  }
  return Buffer.concat(chunks).toString('utf8')
}
