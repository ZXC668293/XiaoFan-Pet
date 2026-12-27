"use strict";

// Proactive speech scheduler. Generates a fresh, in-character line via the LLM and displays it in the bubble.

const VALID_MINUTES = [0, ...Array.from({ length: 30 }, (_, i) => i + 1)];
const MAX_RECENT = 30;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function timeText(date) {
  const h = date.getHours();
  return String(h).padStart(2, "0") + ":" + String(date.getMinutes()).padStart(2, "0");
}

function greetingForHour(hour) {
  if (hour >= 5 && hour < 11) return "早上";
  if (hour >= 11 && hour < 14) return "中午";
  if (hour >= 14 && hour < 18) return "下午";
  if (hour >= 18 && hour < 23) return "晚上";
  return "深夜";
}

function normalizeLine(text) {
  return String(text || "")
    .replace(/[\s，。！？、,.!?；;：:"“”'‘’（）()【】\[\]…~～]/g, "")
    .toLowerCase();
}

function similarity(a, b) {
  const x = normalizeLine(a);
  const y = normalizeLine(b);
  if (!x || !y) return 0;
  let common = 0;
  for (const ch of new Set(x)) if (y.includes(ch)) common++;
  const union = new Set([...x, ...y]).size;
  return union ? common / union : 0;
}

function isTooSimilar(candidate, recent, threshold = 0.55) {
  return recent.some((line) => line === candidate || similarity(line, candidate) >= threshold);
}

function createProactiveScheduler(options) {
  const {
    getProfile,
    generateLine,
    speak,
    persistLines,
    logger = console,
    now = () => new Date()
  } = options || {};
  if (typeof generateLine !== "function") throw new TypeError("createProactiveScheduler requires generateLine");
  if (typeof speak !== "function") throw new TypeError("createProactiveScheduler requires speak");

  let intervalMinutes = 0;
  let timer = null;
  let running = false;
  let nextAt = null;
  let lastAt = null;
  let lastLine = "";
  let recent = [];
  let lastError = null;
  let triggerCount = 0;

  function currentProfile() {
    try {
      return (typeof getProfile === "function" ? getProfile() : getProfile) || {};
    } catch {
      return {};
    }
  }

  function saveRecent() {
    if (recent.length > MAX_RECENT) recent = recent.slice(-MAX_RECENT);
    try {
      if (typeof persistLines === "function") persistLines(recent.slice());
    } catch (err) {
      logger?.warn?.("[xiaofan-proactive] persist failed:", err);
    }
  }

  function seedRecent(lines) {
    recent = (Array.isArray(lines) ? lines : [])
      .map((line) => String(line || "").trim())
      .filter(Boolean)
      .slice(-MAX_RECENT);
  }

  function clearTimer() {
    if (timer) clearTimeout(timer);
    timer = null;
  }

  function schedule() {
    clearTimer();
    if (!intervalMinutes || running) {
      nextAt = null;
      return;
    }
    const ms = intervalMinutes * 60000;
    nextAt = new Date(now().getTime() + ms).toISOString();
    timer = setTimeout(() => {
      timer = null;
      fire().catch((err) => logger?.error?.("[xiaofan-proactive] fire failed:", err));
    }, ms);
    if (typeof timer.unref === "function") timer.unref();
  }

  async function fire(options) {
    const force = !!(options && options.force);
    if (running || (!intervalMinutes && !force)) return { ok: false, skipped: true };
    running = true;
    clearTimer();
    nextAt = null;
    triggerCount++;
    const at = now();
    try {
      const exclude = lastLine ? [...recent, lastLine] : recent.slice();
      let text = "";
      let lastErr = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        let line;
        try {
          line = await generateLine({
            recentLines: exclude,
            trigger: { timeText: timeText(at), greeting: greetingForHour(at.getHours()) },
            attempt
          });
        } catch (err) {
          lastErr = err;
          if (attempt < 2) await sleep(600);
          continue;
        }
        const candidate = String(line || "").trim();
        if (!candidate) continue;
        if (isTooSimilar(candidate, exclude) && attempt < 2) {
          exclude.push(candidate);
          continue;
        }
        text = candidate;
        break;
      }
      if (!text) throw lastErr || new Error("模型没有生成可用的台词。");
      const said = await speak({
        kind: "proactive",
        text,
        durationMs: Math.min(20000, Math.max(3600, 2200 + Array.from(text).length * 95))
      });
      if (said && said.ok === false) {
        lastError = said.message || "无法显示气泡。";
        return { ok: false, error: lastError };
      }
      recent.push(text);
      lastLine = text;
      lastAt = new Date().toISOString();
      lastError = null;
      saveRecent();
      return { ok: true, text };
    } catch (err) {
      lastError = String(err?.message || err);
      return { ok: false, error: lastError };
    } finally {
      running = false;
      schedule();
    }
  }

  function setIntervalMinutes(minutes) {
    const n = Number(minutes);
    const v = VALID_MINUTES.includes(n) ? n : 0;
    intervalMinutes = v;
    if (!v) {
      clearTimer();
      nextAt = null;
    } else {
      schedule();
    }
    return intervalMinutes;
  }

  function stop() {
    intervalMinutes = 0;
    clearTimer();
    nextAt = null;
  }

  function status() {
    return {
      interval_minutes: intervalMinutes,
      enabled: intervalMinutes > 0,
      running,
      next_at: nextAt,
      last_at: lastAt,
      last_line: lastLine,
      last_error: lastError,
      triggers: triggerCount,
      recent: recent.slice()
    };
  }

  return {
    setIntervalMinutes,
    stop,
    fire,
    triggerNow: () => fire({ force: true }),
    status,
    seedRecent,
    isRunning: () => running,
    getInterval: () => intervalMinutes,
    _force: () => {
      if (timer) clearTimeout(timer);
      timer = null;
    }
  };
}

module.exports = {
  VALID_MINUTES,
  timeText,
  greetingForHour,
  normalizeLine,
  similarity,
  isTooSimilar,
  createProactiveScheduler
};
