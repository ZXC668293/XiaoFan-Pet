"use strict";

// Storage for LLM API settings and proactive interaction state.

const fs = require("node:fs");
const path = require("node:path");

const MAX_HISTORY = 40;
const DEFAULT_SETTINGS = Object.freeze({
  baseUrl: "",
  apiKey: "",
  model: "",
  temperature: 0.8,
  maxTokens: 300,
  proactiveMinutes: 0,
  proactiveEnabled: false,
  realInteraction: false
});

function cleanString(v, max) {
  if (typeof v !== "string") return "";
  return v.trim().slice(0, max);
}

function cleanTemperature(v, fallback = 0.8) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(Math.max(0, Math.min(2, n)) * 100) / 100;
}

function cleanInt(v, fallback, min, max) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function normalizeSettings(input) {
  const data = input && typeof input === "object" ? input : {};
  return {
    baseUrl: cleanString(data.baseUrl, 500),
    apiKey: cleanString(data.apiKey, 500),
    model: cleanString(data.model, 200),
    temperature: cleanTemperature(data.temperature, DEFAULT_SETTINGS.temperature),
    maxTokens: cleanInt(data.maxTokens, DEFAULT_SETTINGS.maxTokens, 30, 2000),
    proactiveMinutes: cleanInt(data.proactiveMinutes, 0, 0, 30),
    proactiveEnabled: data.proactiveEnabled === true,
    realInteraction: data.realInteraction === true
  };
}

function normalizeHistory(list) {
  const out = [];
  for (const item of Array.isArray(list) ? list : []) {
    if (!item || typeof item !== "object") continue;
    if (item.role !== "user" && item.role !== "assistant" && item.role !== "error") continue;
    const content = typeof item.content === "string" ? item.content.trim().slice(0, 4000) : "";
    if (!content) continue;
    const entry = {
      role: item.role,
      content,
      at: typeof item.at === "string" ? item.at : new Date().toISOString()
    };
    if (item.role === "error") entry.pending = item.pending === true;
    out.push(entry);
  }
  return out.slice(-MAX_HISTORY);
}

function readJson(file, fallback) {
  try {
    const data = JSON.parse(fs.readFileSync(file, "utf8"));
    return data && typeof data === "object" && !Array.isArray(data) ? data : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + ".tmp", JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(file + ".tmp", file);
}

function createStore(userDataDir) {
  const dir = path.resolve(userDataDir);
  const settingsFile = path.join(dir, "llm.json");
  const historyFile = path.join(dir, "chat-history.json");
  let settings = normalizeSettings(readJson(settingsFile, DEFAULT_SETTINGS));
  let history = normalizeHistory(readJson(historyFile, {}).history);
  let lastProactiveAt = "";
  function loadSettings() {
    settings = normalizeSettings(readJson(settingsFile, DEFAULT_SETTINGS));
    return settings;
  }
  function saveSettings(patch) {
    settings = normalizeSettings({ ...settings, ...(patch && typeof patch === "object" ? patch : {}) });
    writeJson(settingsFile, settings);
    return settings;
  }
  function getHistory() {
    return history.slice();
  }
  function saveHistory(list) {
    history = normalizeHistory(list);
    writeJson(historyFile, { history });
    return history;
  }
  function appendHistory(items) {
    const incoming = normalizeHistory(items);
    if (!incoming.length) return history.slice();
    history = normalizeHistory([...history, ...incoming]);
    writeJson(historyFile, { history });
    return history.slice();
  }
  function clearHistory() {
    history = [];
    writeJson(historyFile, { history });
  }
  function getProactiveLines() {
    const data = readJson(historyFile, {});
    return Array.isArray(data.proactiveLines) ? data.proactiveLines.slice(-30) : [];
  }
  function saveProactiveLines(lines) {
    const data = readJson(historyFile, {});
    data.history = history;
    data.proactiveLines = Array.isArray(lines) ? lines.slice(-30) : [];
    writeJson(historyFile, data);
  }
  return {
    dir,
    settingsFile,
    historyFile,
    loadSettings,
    saveSettings,
    getSettings: () => ({ ...settings }),
    getHistory,
    saveHistory,
    appendHistory,
    clearHistory,
    getProactiveLines,
    saveProactiveLines
  };
}

module.exports = {
  MAX_HISTORY,
  DEFAULT_SETTINGS,
  normalizeSettings,
  normalizeHistory,
  createStore
};
