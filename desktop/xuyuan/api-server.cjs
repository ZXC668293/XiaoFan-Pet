"use strict";

// Local HTTP API for XiaoFan desktop pet.
// Only Node.js built-ins are used so this module can also be tested without Electron.

const http = require("node:http");
const fs = require("node:fs");
const crypto = require("node:crypto");

const APP_NAME = "小梵桌宠 · 碰杯";
const API_VERSION = "v1";
const DEFAULT_CONFIG = Object.freeze({
  enabled: true,
  host: "127.0.0.1",
  port: 17827,
  token: "",
  allowInsecure: false
});
const MAX_BODY_BYTES = 16 * 1024;
const MAX_TEXT_CODE_POINTS = 200;
const MIN_DURATION_MS = 1000;
const MAX_DURATION_MS = 60000;
const MOODS = new Set(["normal", "pout", "dream"]);

function isLoopbackHost(host) {
  const h = String(host || "").trim().toLowerCase();
  return (
    h === "localhost" ||
    h === "::1" ||
    h === "[::1]" ||
    h === "::ffff:127.0.0.1" ||
    /^127(?:\.\d{1,3}){3}$/.test(h)
  );
}

function parsePort(value) {
  if (typeof value === "number") {
    return Number.isInteger(value) && value >= 1 && value <= 65535 ? value : null;
  }
  if (typeof value === "string") {
    const s = value.trim();
    if (!/^\d+$/.test(s)) return null;
    const n = Number(s);
    return Number.isInteger(n) && n >= 1 && n <= 65535 ? n : null;
  }
  return null;
}

function parseBoolean(value) {
  if (typeof value === "boolean") return value;
  if (value === 1 || value === 0) return !!value;
  if (typeof value === "string") {
    const s = value.trim().toLowerCase();
    if (["1", "true", "on", "yes"].includes(s)) return true;
    if (["0", "false", "off", "no"].includes(s)) return false;
  }
  return null;
}

function loadConfig({ file, env = process.env } = {}) {
  const warnings = [];
  const config = { ...DEFAULT_CONFIG };

  if (file) {
    let raw = null;
    try {
      raw = fs.readFileSync(file, "utf8");
    } catch (err) {
      if (err.code !== "ENOENT") warnings.push("读取 api-config.json 失败：" + err.message);
    }
    if (raw !== null) {
      let data = null;
      try {
        data = JSON.parse(raw);
      } catch {
        warnings.push("api-config.json 不是有效的 JSON，已使用默认配置。");
      }
      if (data !== null && (typeof data !== "object" || Array.isArray(data))) {
        warnings.push("api-config.json 的根节点必须是 JSON 对象。");
        data = null;
      }
      if (data) {
        if (data.enabled !== undefined) {
          const v = parseBoolean(data.enabled);
          if (v === null) warnings.push("api-config.json 的 enabled 必须是 true 或 false，已忽略。");
          else config.enabled = v;
        }
        if (data.host !== undefined) {
          if (typeof data.host === "string" && data.host.trim()) config.host = data.host.trim();
          else warnings.push("api-config.json 的 host 必须是非空字符串，已忽略。");
        }
        if (data.port !== undefined) {
          const p = parsePort(data.port);
          if (p === null) warnings.push("api-config.json 的 port 必须是 1-65535 的整数，已忽略。");
          else config.port = p;
        }
        if (data.token !== undefined) {
          if (typeof data.token === "string") config.token = data.token.trim();
          else warnings.push("api-config.json 的 token 必须是字符串，已忽略。");
        }
        if (data.allowInsecure !== undefined) {
          const v = parseBoolean(data.allowInsecure);
          if (v === null) warnings.push("api-config.json 的 allowInsecure 必须是 true 或 false，已忽略。");
          else config.allowInsecure = v;
        }
      }
    }
  }

  if (env.XIAOFAN_API_ENABLED !== undefined) {
    const v = parseBoolean(env.XIAOFAN_API_ENABLED);
    if (v === null) warnings.push("环境变量 XIAOFAN_API_ENABLED 无效，已忽略。");
    else config.enabled = v;
  }
  if (env.XIAOFAN_API_HOST !== undefined) {
    const v = String(env.XIAOFAN_API_HOST).trim();
    if (v) config.host = v;
    else warnings.push("环境变量 XIAOFAN_API_HOST 为空，已忽略。");
  }
  if (env.XIAOFAN_API_PORT !== undefined) {
    const p = parsePort(env.XIAOFAN_API_PORT);
    if (p === null) warnings.push("环境变量 XIAOFAN_API_PORT 必须是 1-65535 的整数，已忽略。");
    else config.port = p;
  }
  if (env.XIAOFAN_API_TOKEN !== undefined) config.token = String(env.XIAOFAN_API_TOKEN).trim();
  if (env.XIAOFAN_API_ALLOW_INSECURE !== undefined) {
    const v = parseBoolean(env.XIAOFAN_API_ALLOW_INSECURE);
    if (v === null) warnings.push("环境变量 XIAOFAN_API_ALLOW_INSECURE 无效，已忽略。");
    else config.allowInsecure = v;
  }

  return { config, warnings };
}

function publicUrl(host, port) {
  let h = String(host);
  if (h === "0.0.0.0") h = "127.0.0.1";
  else if (h === "::") h = "::1";
  if (h.includes(":") && !h.startsWith("[")) h = "[" + h + "]";
  return "http://" + h + ":" + port;
}

function sendJson(res, statusCode, body, extraHeaders = {}) {
  const payload = Buffer.from(JSON.stringify(body));
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": payload.length,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...extraHeaders
  });
  res.end(payload);
}

function sendError(res, statusCode, code, message, extraHeaders = {}) {
  sendJson(res, statusCode, { ok: false, error: code, message }, extraHeaders);
}

function safeTokenEquals(a, b) {
  const left = Buffer.from(String(a), "utf8");
  const right = Buffer.from(String(b), "utf8");
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

function requestToken(req) {
  const auth = req.headers.authorization;
  if (typeof auth === "string") {
    const match = /^Bearer\s+(.+)$/i.exec(auth.trim());
    if (match) return match[1].trim();
  }
  const key = req.headers["x-api-key"];
  if (typeof key === "string") return key.trim();
  return "";
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    const type = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
    if (type !== "application/json") {
      req.resume();
      resolve({
        error: {
          statusCode: 415,
          code: "unsupported_media_type",
          message: "Content-Type 必须是 application/json。"
        }
      });
      return;
    }

    const declared = req.headers["content-length"];
    if (declared !== undefined) {
      const n = Number(declared);
      if (!Number.isFinite(n) || n < 0) {
        req.resume();
        resolve({ error: { statusCode: 400, code: "bad_request", message: "无效的 Content-Length。" } });
        return;
      }
      if (n > MAX_BODY_BYTES) {
        req.resume();
        resolve({
          error: {
            statusCode: 413,
            code: "payload_too_large",
            message: `请求体不能超过 ${MAX_BODY_BYTES} 字节。`
          }
        });
        return;
      }
    }

    let size = 0;
    let tooLarge = false;
    let settled = false;
    const chunks = [];
    const finish = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    req.on("data", (chunk) => {
      if (tooLarge) return;
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        tooLarge = true;
        chunks.length = 0;
      } else {
        chunks.push(chunk);
      }
    });
    req.on("end", () => {
      if (tooLarge) {
        finish({
          error: {
            statusCode: 413,
            code: "payload_too_large",
            message: `请求体不能超过 ${MAX_BODY_BYTES} 字节。`
          }
        });
        return;
      }
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw.trim()) {
        finish({ error: { statusCode: 400, code: "empty_body", message: "请求体不能为空。" } });
        return;
      }
      try {
        finish({ value: JSON.parse(raw) });
      } catch {
        finish({ error: { statusCode: 400, code: "invalid_json", message: "请求体不是有效的 JSON。" } });
      }
    });
    req.on("error", () => {
      finish({ error: { statusCode: 400, code: "bad_request", message: "读取请求体失败。" } });
    });
  });
}

function normalizeSpeechText(input) {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function createApiServer(options) {
  const {
    speak,
    status,
    version = "0.0.0",
    logger = console,
    enabled = DEFAULT_CONFIG.enabled,
    host = DEFAULT_CONFIG.host,
    port = DEFAULT_CONFIG.port,
    token = DEFAULT_CONFIG.token,
    allowInsecure = DEFAULT_CONFIG.allowInsecure,
    warnings = []
  } = options || {};

  if (typeof speak !== "function") throw new TypeError("createApiServer requires a speak(payload) callback");
  if (status !== undefined && typeof status !== "function") throw new TypeError("status must be a function");

  const info = {
    enabled: !!enabled,
    listening: false,
    host: String(host || DEFAULT_CONFIG.host),
    port: Number.isInteger(port) && port >= 0 && port <= 65535 ? port : DEFAULT_CONFIG.port,
    url: "",
    tokenRequired: typeof token === "string" && token.length > 0,
    insecure: false,
    error: null,
    warnings: Array.isArray(warnings) ? warnings.slice() : [],
    startedAt: null
  };
  let authToken = typeof token === "string" ? token : "";
  let server = null;
  let startPromise = null;

  function snapshotInfo() {
    return {
      ...info,
      warnings: info.warnings.slice(),
      url: info.url || publicUrl(info.host, info.port)
    };
  }

  function authorized(req) {
    if (!authToken) return true;
    return safeTokenEquals(requestToken(req), authToken);
  }

  async function handleStatus(req, res) {
    let pet = {};
    if (status) {
      try {
        pet = (await Promise.resolve(status())) || {};
      } catch (err) {
        logger?.error?.("[xiaofan-api] status callback failed:", err);
        sendError(res, 500, "status_failed", "读取桌宠状态失败。");
        return;
      }
    }
    sendJson(res, 200, {
      ok: true,
      data: {
        app: APP_NAME,
        version,
        ready: pet.ready === true,
        dialogues: pet.dialogues !== false,
        overlay_open: pet.overlayOpen === true,
        pet_state: typeof pet.petState === "string" ? pet.petState : "",
        last_speech: pet.lastSpeech || null,
        proactive: pet.proactive || null,
        api: {
          host: info.host,
          port: info.port,
          url: info.url || publicUrl(info.host, info.port),
          token_required: info.tokenRequired,
          insecure: info.insecure,
          max_text_code_points: MAX_TEXT_CODE_POINTS,
          min_duration_ms: MIN_DURATION_MS,
          max_duration_ms: MAX_DURATION_MS,
          moods: Array.from(MOODS)
        }
      }
    });
  }

  async function handleSay(req, res) {
    const parsed = await readJsonBody(req);
    if (parsed.error) {
      sendError(res, parsed.error.statusCode, parsed.error.code, parsed.error.message);
      return;
    }
    const body = parsed.value;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      sendError(res, 400, "invalid_body", "请求体必须是一个 JSON 对象。");
      return;
    }
    if (typeof body.text !== "string") {
      sendError(res, 400, "invalid_text", "text 字段必须是字符串。");
      return;
    }
    const text = normalizeSpeechText(body.text);
    if (!text) {
      sendError(res, 400, "invalid_text", "text 不能为空。");
      return;
    }
    const codePoints = Array.from(text).length;
    if (codePoints > MAX_TEXT_CODE_POINTS) {
      sendError(
        res,
        400,
        "text_too_long",
        `text 最多 ${MAX_TEXT_CODE_POINTS} 个字符（当前 ${codePoints} 个）。`
      );
      return;
    }

    let mood = "normal";
    if (body.mood !== undefined && body.mood !== null) {
      if (typeof body.mood !== "string" || !MOODS.has(body.mood)) {
        sendError(res, 400, "invalid_mood", "mood 只能是 normal、pout 或 dream。");
        return;
      }
      mood = body.mood;
    }

    let durationMs = null;
    if (body.duration_ms !== undefined && body.duration_ms !== null) {
      if (
        typeof body.duration_ms !== "number" ||
        !Number.isFinite(body.duration_ms) ||
        body.duration_ms < MIN_DURATION_MS ||
        body.duration_ms > MAX_DURATION_MS
      ) {
        sendError(
          res,
          400,
          "invalid_duration",
          `duration_ms 必须是 ${MIN_DURATION_MS}-${MAX_DURATION_MS} 之间的数字。`
        );
        return;
      }
      durationMs = Math.round(body.duration_ms);
    }

    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    let result;
    try {
      result = await Promise.resolve(speak({ id, text, mood, durationMs, createdAt }));
    } catch (err) {
      logger?.error?.("[xiaofan-api] speak callback failed:", err);
      sendError(res, 500, "speech_failed", "显示对话气泡时出错。");
      return;
    }
    if (!result || result.ok !== true) {
      const statusCode =
        result && Number.isInteger(result.statusCode) && result.statusCode >= 400 && result.statusCode <= 599
          ? result.statusCode
          : 503;
      sendError(
        res,
        statusCode,
        (result && result.code) || "speech_failed",
        (result && result.message) || "桌宠当前无法显示对话气泡。"
      );
      return;
    }

    sendJson(res, 200, {
      ok: true,
      id,
      accepted: true,
      text,
      mood,
      duration_ms: durationMs,
      created_at: createdAt
    });
  }

  async function route(req, res) {
    let url;
    try {
      url = new URL(req.url || "/", "http://127.0.0.1");
    } catch {
      sendError(res, 400, "bad_request", "无效的请求地址。");
      return;
    }
    let pathname = url.pathname;
    while (pathname.length > 1 && pathname.endsWith("/")) pathname = pathname.slice(0, -1);

    if (pathname === "/") {
      if (req.method !== "GET") {
        sendError(res, 405, "method_not_allowed", "仅支持 GET。", { Allow: "GET" });
        return;
      }
      sendJson(res, 200, {
        ok: true,
        service: "xiaofan-api",
        name: APP_NAME,
        version,
        api_version: API_VERSION,
        endpoints: {
          health: "GET /health",
          status: "GET /api/v1/status",
          say: "POST /api/v1/say"
        }
      });
      return;
    }

    if (pathname === "/health") {
      if (req.method !== "GET") {
        sendError(res, 405, "method_not_allowed", "仅支持 GET。", { Allow: "GET" });
        return;
      }
      sendJson(res, 200, { ok: true, service: "xiaofan-api", version, time: new Date().toISOString() });
      return;
    }

    if (pathname.startsWith("/api/") && !authorized(req)) {
      sendError(res, 401, "unauthorized", "需要访问令牌。请使用 Authorization: Bearer <token> 或 X-API-Key。", {
        "WWW-Authenticate": "Bearer"
      });
      return;
    }

    if (pathname === "/api/v1/status") {
      if (req.method !== "GET") {
        sendError(res, 405, "method_not_allowed", "仅支持 GET。", { Allow: "GET" });
        return;
      }
      await handleStatus(req, res);
      return;
    }

    if (pathname === "/api/v1/say" || pathname === "/api/v1/speak") {
      if (req.method !== "POST") {
        sendError(res, 405, "method_not_allowed", "仅支持 POST。", { Allow: "POST" });
        return;
      }
      await handleSay(req, res);
      return;
    }

    sendError(res, 404, "not_found", "接口不存在。可用接口：GET /health、GET /api/v1/status、POST /api/v1/say。");
  }

  function start() {
    if (startPromise) return startPromise;
    info.insecure = !isLoopbackHost(info.host) && !info.tokenRequired;
    if (!info.enabled) {
      info.error = "已在 api-config.json 中关闭";
      startPromise = Promise.resolve(snapshotInfo());
      return startPromise;
    }
    if (!isLoopbackHost(info.host) && !info.tokenRequired && !allowInsecure) {
      info.error = "非本机监听必须在 api-config.json 中设置 token（或设置 XIAOFAN_API_ALLOW_INSECURE=1）";
      startPromise = Promise.resolve(snapshotInfo());
      return startPromise;
    }
    if (!Number.isInteger(info.port) || info.port < 0 || info.port > 65535) {
      info.error = "端口无效";
      startPromise = Promise.resolve(snapshotInfo());
      return startPromise;
    }

    startPromise = new Promise((resolveStart) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        resolveStart(snapshotInfo());
      };
      const next = http.createServer((req, res) => {
        route(req, res).catch((err) => {
          logger?.error?.("[xiaofan-api] unhandled request error:", err);
          if (!res.headersSent) sendError(res, 500, "internal_error", "服务器内部错误。");
          else res.destroy();
        });
      });
      server = next;
      next.requestTimeout = 15000;
      next.headersTimeout = 10000;
      next.keepAliveTimeout = 5000;
      next.on("error", (err) => {
        info.listening = false;
        info.error =
          err && err.code === "EADDRINUSE"
            ? `端口 ${info.port} 已被占用`
            : "API 启动失败：" + (err && err.message ? err.message : String(err));
        logger?.error?.("[xiaofan-api]", err);
        finish();
      });
      next.listen(info.port, info.host, () => {
        const address = next.address();
        if (address && typeof address === "object") info.port = address.port;
        info.listening = true;
        info.error = null;
        info.startedAt = new Date().toISOString();
        info.url = publicUrl(info.host, info.port);
        logger?.log?.("[xiaofan-api] listening on " + info.url);
        finish();
      });
    });
    return startPromise;
  }

  function stop() {
    const current = server;
    server = null;
    info.listening = false;
    if (!current) return Promise.resolve();
    return new Promise((resolve) => {
      try {
        current.close(() => resolve());
      } catch {
        resolve();
      }
    });
  }

  return {
    start,
    stop,
    getInfo: snapshotInfo
  };
}

module.exports = {
  APP_NAME,
  API_VERSION,
  DEFAULT_CONFIG,
  MAX_BODY_BYTES,
  MAX_TEXT_CODE_POINTS,
  MIN_DURATION_MS,
  MAX_DURATION_MS,
  MOODS,
  createApiServer,
  loadConfig,
  isLoopbackHost,
  normalizeSpeechText
};
