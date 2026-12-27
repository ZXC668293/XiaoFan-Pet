"use strict";

// OpenAI-compatible chat client for XiaoFan. Node.js built-ins only.

function cleanBaseUrl(value) {
  let url = String(value || "").trim();
  if (!url) return "";
  url = url.replace(/\/+$/, "");
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) url = "https://" + url;
  return url;
}

function validateBaseUrl(value) {
  const cleaned = cleanBaseUrl(value);
  if (!cleaned) return { ok: false, error: "还没有填写 API 地址。" };
  let parsed;
  try {
    parsed = new URL(cleaned);
  } catch {
    return { ok: false, error: "API 地址格式不正确，例如 https://api.openai.com/v1 。" };
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, error: "API 地址必须以 http:// 或 https:// 开头。" };
  }
  if (!parsed.host) return { ok: false, error: "API 地址缺少主机名。" };
  return { ok: true, url: cleaned };
}

function chatCompletionsUrl(baseUrl) {
  const base = cleanBaseUrl(baseUrl);
  if (!base) return "";
  if (/\/chat\/completions$/i.test(base)) return base;
  if (/\/v\d+$/i.test(base)) return base + "/chat/completions";
  return base + "/v1/chat/completions";
}

function modelsUrl(baseUrl) {
  const base = cleanBaseUrl(baseUrl);
  if (!base) return "";
  if (/\/chat\/completions$/i.test(base)) return base.replace(/\/chat\/completions$/i, "/models");
  if (/\/v\d+$/i.test(base)) return base + "/models";
  return base + "/v1/models";
}

function cleanHeaders(headers) {
  const result = {};
  if (!headers || typeof headers !== "object") return result;
  for (const [key, value] of Object.entries(headers)) {
    if (!key || value === undefined || value === null) continue;
    const v = String(value).trim();
    if (!v) continue;
    result[key] = v;
  }
  return result;
}

function authHeaders(apiKey, customHeaders) {
  const headers = { "Content-Type": "application/json", Accept: "application/json", ...cleanHeaders(customHeaders) };
  const hasAuth = Object.keys(headers).some((key) => key.toLowerCase() === "authorization");
  if (!hasAuth && apiKey) headers.Authorization = "Bearer " + apiKey;
  return headers;
}

function extractErrorMessage(text, status) {
  const raw = String(text || "").trim();
  if (!raw) return status ? "HTTP " + status : "服务没有返回错误信息。";
  try {
    const json = JSON.parse(raw);
    const message =
      json?.error?.message ||
      (typeof json?.error === "string" ? json.error : "") ||
      json?.message ||
      json?.detail ||
      json?.msg;
    if (message) return String(message).slice(0, 500);
  } catch {
  }
  return raw.replace(/\s+/g, " ").slice(0, 500);
}

async function requestJson(url, options, fetchImpl) {
  const f = typeof fetchImpl === "function" ? fetchImpl : globalThis.fetch;
  if (typeof f !== "function") throw new Error("当前运行环境不支持网络请求。");
  let response;
  try {
    response = await f(url, options);
  } catch (err) {
    const cause = err?.cause;
    const code = cause?.code || err?.code || "";
    const detail = cause?.message || err?.message || String(err);
    const timeout = err?.name === "AbortError" || code === "ABORT_ERR" || /aborted|timeout/i.test(detail);
    throw new Error(
      timeout
        ? "请求超时。请检查 API 地址是否能访问，或稍后再试。"
        : "无法连接到 API 地址" + (code ? "（" + code + "）" : "") + "：" + detail
    );
  }
  const text = await response.text();
  if (!response.ok) {
    const message = extractErrorMessage(text, response.status);
    const err = new Error("HTTP " + response.status + "：" + message);
    err.status = response.status;
    throw err;
  }
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw new Error("API 返回的内容不是有效的 JSON。");
  }
}

function contentToText(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === "string" ? part : typeof part?.text === "string" ? part.text : ""))
      .join("");
  }
  return "";
}

async function listModels({ baseUrl, apiKey, headers, timeoutMs = 15000, fetchImpl } = {}) {
  const checked = validateBaseUrl(baseUrl);
  if (!checked.ok) throw new Error(checked.error);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const data = await requestJson(
      modelsUrl(checked.url),
      { method: "GET", headers: authHeaders(apiKey, headers), signal: controller.signal },
      fetchImpl
    );
    const raw = Array.isArray(data?.data) ? data.data : Array.isArray(data?.models) ? data.models : Array.isArray(data) ? data : [];
    const models = [];
    for (const item of raw) {
      const id = typeof item === "string" ? item : item?.id || item?.name || item?.model;
      if (typeof id === "string" && id.trim() && !models.includes(id.trim())) models.push(id.trim());
    }
    return models.sort((a, b) => a.localeCompare(b));
  } finally {
    clearTimeout(timer);
  }
}

async function chatCompletion({
  baseUrl,
  apiKey,
  model,
  messages,
  temperature,
  maxTokens,
  headers,
  timeoutMs = 60000,
  fetchImpl
} = {}) {
  const checked = validateBaseUrl(baseUrl);
  if (!checked.ok) throw new Error(checked.error);
  if (!apiKey) throw new Error("还没有填写 API Key。");
  if (!model || typeof model !== "string") throw new Error("还没有选择模型。");
  const url = chatCompletionsUrl(checked.url);
  const body = {
    model,
    messages: Array.isArray(messages) ? messages : [],
    stream: false
  };
  if (Number.isFinite(Number(temperature))) body.temperature = Math.max(0, Math.min(2, Number(temperature)));
  if (Number.isFinite(Number(maxTokens)) && Number(maxTokens) > 0) body.max_tokens = Math.round(Number(maxTokens));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const data = await requestJson(
      url,
      { method: "POST", headers: authHeaders(apiKey, headers), body: JSON.stringify(body), signal: controller.signal },
      fetchImpl
    );
    const choice = data?.choices?.[0];
    const text = contentToText(choice?.message?.content ?? choice?.text ?? "").trim();
    if (!text) throw new Error("模型没有返回文本内容。");
    return { text, model: data?.model || model, usage: data?.usage || null };
  } finally {
    clearTimeout(timer);
  }
}

function makeAbortError() {
  const err = new Error("已取消。");
  err.name = "AbortError";
  return err;
}

function friendlyError(err) {
  const message = String(err?.message || err || "未知错误");
  return message.length > 800 ? message.slice(0, 800) + "…" : message;
}

module.exports = {
  cleanBaseUrl,
  validateBaseUrl,
  chatCompletionsUrl,
  modelsUrl,
  authHeaders,
  extractErrorMessage,
  contentToText,
  listModels,
  chatCompletion,
  makeAbortError,
  friendlyError
};
